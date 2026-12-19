import base64
import gc
import importlib.util
import io
import json
import os
import queue
import re
import threading
import time
from contextlib import asynccontextmanager
from typing import Optional

import numpy as np
import soundfile as sf
import torch
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

_model = None
_prompt_cache: dict[tuple[str, str], object] = {}
_gen_lock = threading.Lock()
MAX_REF_SECONDS = 8.0
_HAS_WETEXT = importlib.util.find_spec("tn") is not None


def _basic_normalize_text(text: str, language: str) -> str:
    """Pure-Python fallback text normalizer when WeTextProcessing/pynini is unavailable on Apple Silicon."""
    out = text.strip()
    if language.startswith("en"):
        out = re.sub(r"\$(\d+(?:\.\d+)?)", r"\1 dollars", out)
        out = re.sub(r"€(\d+(?:\.\d+)?)", r"\1 euros", out)
        out = re.sub(r"£(\d+(?:\.\d+)?)", r"\1 pounds", out)
        out = re.sub(r"(\d+(?:\.\d+)?)%", r"\1 percent", out)
        replacements = {
            r"\bMr\.": "Mister",
            r"\bMrs\.": "Missus",
            r"\bMs\.": "Miss",
            r"\bDr\.": "Doctor",
            r"\bProf\.": "Professor",
            r"\bvs\.": "versus",
            r"\betc\.": "etcetera",
        }
        for pat, rep in replacements.items():
            out = re.sub(pat, rep, out)
    out = re.sub(r"\s+", " ", out)
    return out


def get_device() -> torch.device:
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def load_model():
    global _model
    if _model is None:
        from omnivoice import OmniVoice

        device = get_device()
        dtype = torch.float16 if device.type == "mps" else torch.float32
        print(f"[mono1] Loading k2-fsa/OmniVoice on {device} ({dtype})...")
        _model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", dtype=dtype).to(
            device
        )
        print("[mono1] Model ready.")
    return _model


def load_trimmed_ref_audio(path: str) -> tuple[torch.Tensor, int]:
    data, sr = sf.read(path, dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    max_samples = int(sr * MAX_REF_SECONDS)
    if len(data) > max_samples:
        data = data[:max_samples]
    return torch.from_numpy(data).unsqueeze(0), int(sr)


def get_or_create_prompt(model, voice_audio_path: str, ref_text: Optional[str]):
    normalized_ref = (ref_text or "").strip()
    cache_key = (voice_audio_path, normalized_ref)
    if cache_key in _prompt_cache:
        return _prompt_cache[cache_key]

    ref_audio = load_trimmed_ref_audio(voice_audio_path)
    prompt = model.create_voice_clone_prompt(
        ref_audio=ref_audio,
        ref_text=normalized_ref or None,
        preprocess_prompt=True,
    )
    if len(_prompt_cache) >= 32:
        _prompt_cache.pop(next(iter(_prompt_cache)))
    _prompt_cache[cache_key] = prompt
    return prompt


@asynccontextmanager
async def lifespan(_app: FastAPI):
    load_model()
    yield


app = FastAPI(title="Arcmono mono1 Engine", lifespan=lifespan)


class GenerateRequest(BaseModel):
    model: str = "mono1"
    text: str
    voice_audio_path: str
    ref_text: Optional[str] = None
    language: str = "en"
    num_step: int = Field(default=16, ge=6, le=32)
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    guidance_scale: float = Field(default=2.0, ge=1.0, le=5.0)
    normalize_text: bool = False


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": "mono1",
        "device": str(get_device()),
        "loaded": _model is not None,
        "cached_voices": len(_prompt_cache),
    }


def _run_synthesis(req: GenerateRequest, emit=None) -> dict:
    from omnivoice import OmniVoiceGenerationConfig

    model = load_model()
    t_start = time.time()

    if emit:
        emit(4, "Preparing voice prompt...")

    prompt = get_or_create_prompt(model, req.voice_audio_path, req.ref_text)
    gen_config = OmniVoiceGenerationConfig(
        num_step=req.num_step,
        guidance_scale=req.guidance_scale,
    )

    lang = req.language or "en"
    use_omnivoice_tn = bool(req.normalize_text and _HAS_WETEXT)
    synth_text = (
        _basic_normalize_text(req.text, lang)
        if req.normalize_text and not _HAS_WETEXT
        else req.text
    )

    # Estimate chunk count for accurate 10% -> 90% step progress
    num_chunks = 1
    try:
        full_task = model._preprocess_all(
            text=synth_text,
            language=lang,
            voice_clone_prompt=prompt,
            preprocess_prompt=True,
        )
        _, long_idx = full_task.get_indices(
            gen_config, model.audio_tokenizer.config.frame_rate
        )
        if long_idx and len(full_task.texts[0]) > 0:
            avg_tokens_per_char = full_task.target_lens[0] / len(full_task.texts[0])
            text_chunk_len = max(
                10,
                int(
                    gen_config.audio_chunk_duration
                    * model.audio_tokenizer.config.frame_rate
                    / max(avg_tokens_per_char, 1e-4)
                ),
            )
            from omnivoice.utils.text import chunk_text_punctuation

            chunks = chunk_text_punctuation(
                text=full_task.texts[0],
                chunk_len=text_chunk_len,
                min_chunk_len=3,
            )
            num_chunks = max(1, len(chunks))
    except Exception:
        num_chunks = 1

    total_steps = max(1, num_chunks * req.num_step)
    if emit:
        emit(
            8,
            f"Scheduled {num_chunks} chunk(s) · {total_steps} diffusion steps",
        )

    orig_forward = model.forward
    orig_decode = model.audio_tokenizer.decode
    step_state = {"current": 0, "decode": 0}

    def tracked_forward(*args, **kwargs):
        step_state["current"] += 1
        cur = step_state["current"]
        if emit:
            pct = min(90, 10 + int((cur / total_steps) * 80))
            chunk_idx = ((cur - 1) // req.num_step) + 1
            step_in_chunk = ((cur - 1) % req.num_step) + 1
            emit(
                pct,
                f"Diffusion step {step_in_chunk}/{req.num_step} (chunk {chunk_idx}/{num_chunks})",
            )
        return orig_forward(*args, **kwargs)

    def tracked_decode(*args, **kwargs):
        step_state["decode"] += 1
        if emit:
            pct = min(96, 91 + step_state["decode"] * 2)
            emit(pct, "Decoding neural audio tokens to waveform...")
        return orig_decode(*args, **kwargs)

    model.forward = tracked_forward
    model.audio_tokenizer.decode = tracked_decode

    try:
        outputs = model.generate(
            text=synth_text,
            language=lang,
            voice_clone_prompt=prompt,
            speed=req.speed if req.speed != 1.0 else None,
            generation_config=gen_config,
            normalize_text=use_omnivoice_tn,
        )
    finally:
        model.forward = orig_forward
        model.audio_tokenizer.decode = orig_decode
        if torch.backends.mps.is_available():
            torch.mps.empty_cache()
        gc.collect()

    audio = outputs[0] if isinstance(outputs, list) else outputs
    if hasattr(audio, "detach"):
        audio = audio.detach().cpu().numpy()
    audio = np.asarray(audio, dtype=np.float32).squeeze()

    sample_rate = int(
        getattr(getattr(model, "config", None), "sampling_rate", 24000) or 24000
    )
    duration = float(len(audio) / sample_rate)
    elapsed = float(time.time() - t_start)
    rtf = elapsed / max(0.1, duration)

    buf = io.BytesIO()
    sf.write(buf, audio, sample_rate, format="WAV")
    wav_bytes = buf.getvalue()

    return {
        "wav_bytes": wav_bytes,
        "duration": round(duration, 2),
        "elapsed": round(elapsed, 2),
        "rtf": round(rtf, 2),
        "sample_rate": sample_rate,
    }


@app.post("/generate")
def generate(req: GenerateRequest):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text is required")
    if not os.path.exists(req.voice_audio_path):
        raise HTTPException(
            status_code=404, detail="Reference voice audio not found"
        )

    try:
        with _gen_lock:
            result = _run_synthesis(req)
        return Response(
            content=result["wav_bytes"],
            media_type="audio/wav",
            headers={
                "X-Audio-Duration": str(result["duration"]),
                "X-Elapsed-Sec": str(result["elapsed"]),
                "X-RTF": str(result["rtf"]),
            },
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/generate-stream")
def generate_stream(req: GenerateRequest):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text is required")
    if not os.path.exists(req.voice_audio_path):
        raise HTTPException(
            status_code=404, detail="Reference voice audio not found"
        )

    event_queue: queue.Queue = queue.Queue()

    def emit(progress: int, stage: str):
        event_queue.put(
            {"type": "progress", "progress": progress, "stage": stage}
        )

    def worker():
        try:
            with _gen_lock:
                result = _run_synthesis(req, emit=emit)
            event_queue.put(
                {
                    "type": "complete",
                    "audio_b64": base64.b64encode(result["wav_bytes"]).decode(
                        "ascii"
                    ),
                    "duration": result["duration"],
                    "elapsed": result["elapsed"],
                    "rtf": result["rtf"],
                    "sample_rate": result["sample_rate"],
                }
            )
        except Exception as exc:
            event_queue.put({"type": "error", "error": str(exc)})
        finally:
            event_queue.put(None)

    threading.Thread(target=worker, daemon=True).start()

    def stream_iter():
        while True:
            item = event_queue.get()
            if item is None:
                break
            yield json.dumps(item) + "\n"

    return StreamingResponse(
        stream_iter(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache"},
    )


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8001)
