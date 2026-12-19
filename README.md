# Arcmono

AI Voice Studio powered by **`mono1`** (`k2-fsa/OmniVoice`), featuring Text to Speech across **646 languages**, instant **Voice Cloning** from a 3–10s audio sample, and a searchable **Voice Library**.

## Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4, HeroUI v3, Zustand
- **Auth:** Clerk (`@clerk/nextjs`) with custom HeroUI sign-in/sign-up & profile UI
- **Database:** SQLite (`./data/arcmono.db`) via Prisma 7 + `better-sqlite3`
- **Audio Storage:** Local disk (`./data/audio/`) with HTTP `206` range streaming
- **Speech Engine (`mono1`):** FastAPI + `omnivoice` (PyTorch MPS `float16` on Apple Silicon / CPU fallback)

---

## Prerequisites

- **Node.js** `>= 20` and **npm**
- **Python** `3.11` and [`uv`](https://docs.astral.sh/uv/) (for the `mono1` engine)
- **ffmpeg** (used to normalize uploaded/recorded voice samples to 24 kHz mono WAV)

On macOS:
```bash
brew install ffmpeg uv
```

---

## Setup Guide

### 1. Clone & Install Node Dependencies

```bash
git clone <your-private-repo-url>
cd arcmono
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and add your Clerk keys from the [Clerk Dashboard](https://dashboard.clerk.com):

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```dotenv
APP_URL=http://localhost:3001
DATABASE_URL=file:./data/arcmono.db
AUDIO_STORAGE_DIR=./data/audio
MONO_V1_API_URL=http://127.0.0.1:8001

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/app/speech-synthesis/text-to-speech
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/app/speech-synthesis/text-to-speech
```

> **Note:** Never commit `.env.local`, `./data/`, or any private keys to Git.

### 3. Initialize SQLite & Seed Built-in Voices

```bash
npm run db:push
npm run db:seed
```

This creates `./data/arcmono.db` and seeds the 20 built-in Arcmono voices into `./data/audio/voices/system/`.

### 4. Set Up the `mono1` Speech Engine

Create the Python 3.11 virtual environment inside `engine/.venv` and install dependencies:

```bash
uv venv engine/.venv --python 3.11
uv pip install --python engine/.venv/bin/python omnivoice fastapi uvicorn soundfile numpy torch
```

Start the `mono1` engine (listens on `http://127.0.0.1:8001`):

```bash
npm run engine
```

> On first launch, `mono1` downloads `k2-fsa/OmniVoice` weights from Hugging Face and loads them onto Apple Silicon MPS (`float16`) or CPU.

### 5. Run the Web App

In a second terminal:

```bash
# Development
npm run dev

# Or Production
npm run build
npm run start
```

Open **http://localhost:3001**.

---

## Useful Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Next.js dev server on port `3001` |
| `npm run build` | Production build (`next build`) |
| `npm run start` | Start production server on port `3001` |
| `npm run lint` | Run ESLint |
| `npm run db:push` | Push Prisma schema to SQLite |
| `npm run db:seed` | Seed 20 built-in voices |
| `npm run engine` | Start `mono1` FastAPI server on `127.0.0.1:8001` |
| `npm run tunnel` | Optional Cloudflare Tunnel (`~/.cloudflared/arcmono.yml`) |
