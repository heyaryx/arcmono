import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ROOT = process.cwd();
const ENV_LOCAL = path.join(ROOT, ".env.local");
const VENV_DIR = path.join(ROOT, "engine", ".venv");
const VENV_PYTHON =
  process.platform === "win32"
    ? path.join(VENV_DIR, "Scripts", "python.exe")
    : path.join(VENV_DIR, "bin", "python");

const YES_ALL = process.argv.includes("--yes") || process.argv.includes("-y");
const CHECK_ONLY = process.argv.includes("--check");

const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  indigo: "\x1b[38;5;63m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
};

interface ToggleOption {
  id: string;
  label: string;
  hint: string;
  enabled: boolean;
}

function detectEnvironment() {
  const platform = process.platform;
  const arch = process.arch;
  let osLabel = `${platform} (${arch})`;
  if (platform === "darwin") osLabel = `macOS (${arch === "arm64" ? "Apple Silicon" : "Intel"})`;
  else if (platform === "win32") osLabel = `Windows (${arch})`;
  else if (platform === "linux") osLabel = `Linux (${arch})`;

  let gpuLabel = "CPU";
  if (platform === "darwin" && arch === "arm64") {
    gpuLabel = "Apple Silicon MPS (float16)";
  } else if (commandExists("nvidia-smi")) {
    gpuLabel = "NVIDIA CUDA";
  }

  return { platform, arch, osLabel, gpuLabel };
}

function commandExists(cmd: string): boolean {
  const probe =
    process.platform === "win32"
      ? spawnSync("where", [cmd], { stdio: "ignore" })
      : spawnSync("which", [cmd], { stdio: "ignore" });
  return probe.status === 0;
}

function run(cmd: string, args: string[], label?: string): boolean {
  if (label) console.log(`  ${c.dim}$ ${cmd} ${args.join(" ")}${c.reset}`);
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  return res.status === 0;
}

function ok(msg: string) {
  console.log(`  ${c.green}✓${c.reset} ${msg}`);
}

function warn(msg: string) {
  console.log(`  ${c.yellow}!${c.reset} ${msg}`);
}

function fail(msg: string) {
  console.log(`  ${c.red}✗${c.reset} ${msg}`);
}

function stepHeader(num: number, total: number, title: string) {
  console.log(
    `\n${c.indigo}${c.bold}[${num}/${total}]${c.reset} ${c.bold}${title}${c.reset}`,
  );
  console.log(`${c.dim}${"─".repeat(56)}${c.reset}`);
}

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

async function selectTogglesTui(
  options: ToggleOption[],
): Promise<ToggleOption[]> {
  if (YES_ALL || !input.isTTY) {
    return options;
  }

  return new Promise((resolve) => {
    let cursor = 0;
    const render = (first = false) => {
      if (!first) {
        output.write(`\x1b[${options.length + 2}A`);
      }
      output.write(
        `  ${c.dim}Use ↑/↓ to move, Space to toggle, Enter to continue:${c.reset}\n`,
      );
      for (let i = 0; i < options.length; i++) {
        const opt = options[i]!;
        const pointer = i === cursor ? `${c.indigo}❯${c.reset}` : " ";
        const box = opt.enabled
          ? `${c.green}[✓]${c.reset}`
          : `${c.dim}[ ]${c.reset}`;
        const label =
          i === cursor ? `${c.bold}${opt.label}${c.reset}` : opt.label;
        output.write(
          `\x1b[2K  ${pointer} ${box} ${label} ${c.dim}— ${opt.hint}${c.reset}\n`,
        );
      }
      output.write(`\x1b[2K\n`);
    };

    render(true);

    const onKey = (buf: Buffer) => {
      const s = buf.toString("utf8");
      if (s === "\u0003") {
        cleanup();
        process.exit(1);
      }
      if (s === "\r" || s === "\n") {
        cleanup();
        resolve(options);
        return;
      }
      if (s === " ") {
        options[cursor]!.enabled = !options[cursor]!.enabled;
        render(false);
        return;
      }
      if (s === "\u001b[A" || s === "k") {
        cursor = (cursor - 1 + options.length) % options.length;
        render(false);
        return;
      }
      if (s === "\u001b[B" || s === "j") {
        cursor = (cursor + 1) % options.length;
        render(false);
      }
    };

    const cleanup = () => {
      input.off("data", onKey);
      if (input.isTTY) input.setRawMode(false);
      input.pause();
    };

    if (input.isTTY) input.setRawMode(true);
    input.resume();
    input.on("data", onKey);
  });
}

function installToolForOs(tool: "ffmpeg" | "uv" | "cloudflared"): boolean {
  const p = process.platform;
  if (p === "darwin" && commandExists("brew")) {
    return run("brew", ["install", tool], `brew install ${tool}`);
  }
  if (p === "win32") {
    const wingetIds: Record<string, string> = {
      ffmpeg: "Gyan.FFmpeg",
      uv: "astral-sh.uv",
      cloudflared: "Cloudflare.cloudflared",
    };
    if (commandExists("winget")) {
      return run(
        "winget",
        ["install", "--id", wingetIds[tool]!, "-e", "--accept-source-agreements", "--accept-package-agreements"],
        `winget install ${wingetIds[tool]}`,
      );
    }
    if (commandExists("choco")) {
      return run("choco", ["install", tool, "-y"], `choco install ${tool} -y`);
    }
  }
  if (p === "linux") {
    if (tool === "uv") {
      return run(
        "sh",
        ["-c", "curl -LsSf https://astral.sh/uv/install.sh | sh"],
        "curl -LsSf https://astral.sh/uv/install.sh | sh",
      );
    }
    if (commandExists("apt-get")) {
      return run("sudo", ["apt-get", "install", "-y", tool], `sudo apt-get install -y ${tool}`);
    }
    if (commandExists("dnf")) {
      return run("sudo", ["dnf", "install", "-y", tool], `sudo dnf install -y ${tool}`);
    }
    if (commandExists("pacman")) {
      return run("sudo", ["pacman", "-S", "--noconfirm", tool], `sudo pacman -S --noconfirm ${tool}`);
    }
  }
  return false;
}

async function main() {
  const envInfo = detectEnvironment();

  console.log("");
  console.log(
    `${c.indigo}${c.bold}  ╭──────────────────────────────────────────────────────╮${c.reset}`,
  );
  console.log(
    `${c.indigo}${c.bold}  │   Arcmono · Universal Studio Setup                   │${c.reset}`,
  );
  console.log(
    `${c.indigo}${c.bold}  ╰──────────────────────────────────────────────────────╯${c.reset}`,
  );
  console.log(
    `  ${c.dim}Detected: ${envInfo.osLabel} · ${envInfo.gpuLabel} · ${Math.round(os.totalmem() / 1024 ** 3)} GB RAM${c.reset}\n`,
  );

  const existing = parseEnvFile(ENV_LOCAL);

  const toggles = await selectTogglesTui([
    {
      id: "standalone",
      label: "Standalone Mode (No Login / Offline-Ready)",
      hint: "Skip Clerk auth; open studio immediately",
      enabled: existing["ARCMONO_AUTH"] !== "clerk",
    },
    {
      id: "nodb",
      label: "Zero-DB JSON Storage",
      hint: "Store voices & clips in ./data/arcmono-store.json (no SQLite needed)",
      enabled: existing["ARCMONO_STORAGE"] !== "sqlite",
    },
    {
      id: "tunnel",
      label: "Mobile QR Tunnel (cloudflared)",
      hint: "Generate a live trycloudflare.com QR code on npm start",
      enabled: existing["ARCMONO_TUNNEL"] === "1",
    },
    {
      id: "engine",
      label: "Install & Cache mono1 Voice Engine",
      hint: "Python 3.11 + OmniVoice weights in engine/.venv",
      enabled: true,
    },
    {
      id: "build",
      label: "Build Production Web App",
      hint: "Run next build so npm start launches instantly",
      enabled: true,
    },
  ]);

  const isEnabled = (id: string) =>
    toggles.find((t) => t.id === id)?.enabled ?? false;

  const rl = readline.createInterface({ input, output });
  const askYesNo = async (question: string, defaultYes = true) => {
    if (YES_ALL || !input.isTTY) return defaultYes;
    const hint = defaultYes ? "Y/n" : "y/N";
    const ans = (await rl.question(`  ${question} ${c.dim}[${hint}]${c.reset}: `))
      .trim()
      .toLowerCase();
    if (!ans) return defaultYes;
    return ans === "y" || ans === "yes";
  };

  const askValue = async (label: string, defaultVal: string, secret = false) => {
    if (YES_ALL || !input.isTTY) return defaultVal;
    const preview = defaultVal
      ? secret && defaultVal.length > 12
        ? `${defaultVal.slice(0, 8)}...${defaultVal.slice(-4)}`
        : defaultVal
      : "empty";
    const ans = (
      await rl.question(`  ${label} ${c.dim}[${preview}]${c.reset}: `)
    ).trim();
    return ans || defaultVal;
  };

  try {
    // ── Step 1: Prerequisites ──
    stepHeader(1, 5, "System Prerequisites (macOS / Windows / Linux)");
    const nodeMajor = Number(process.versions.node.split(".")[0]);
    if (nodeMajor >= 20) ok(`Node.js v${process.versions.node}`);
    else warn(`Node.js v${process.versions.node} (recommended >= 20)`);

    for (const tool of ["ffmpeg", "uv"] as const) {
      if (commandExists(tool)) {
        ok(`${tool} installed`);
      } else {
        warn(`${tool} not found`);
        if (await askYesNo(`Auto-install ${tool}?`, true)) {
          if (installToolForOs(tool)) ok(`${tool} installed`);
          else warn(`Please install ${tool} manually and re-run setup.`);
        }
      }
    }

    if (isEnabled("tunnel")) {
      if (commandExists("cloudflared")) {
        ok("cloudflared installed");
      } else {
        warn("cloudflared not found (needed for Mobile QR Tunnel)");
        if (await askYesNo("Auto-install cloudflared?", true)) {
          if (installToolForOs("cloudflared")) ok("cloudflared installed");
          else warn("Install cloudflared from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/");
        }
      }
    }

    if (CHECK_ONLY) {
      console.log("\n  Check complete (--check).\n");
      return;
    }

    // ── Step 2: Environment (.env.local) ──
    stepHeader(2, 5, "Environment Configuration (.env.local)");
    const useStandalone = isEnabled("standalone");
    const useJsonStorage = isEnabled("nodb");
    const useTunnel = isEnabled("tunnel");

    let clerkPub = existing["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] || "";
    let clerkSec = existing["CLERK_SECRET_KEY"] || "";

    if (!useStandalone) {
      console.log(
        `  ${c.dim}Clerk Auth enabled — get keys at https://dashboard.clerk.com${c.reset}`,
      );
      clerkPub = await askValue("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", clerkPub);
      clerkSec = await askValue("CLERK_SECRET_KEY", clerkSec, true);
    } else {
      ok("Standalone Zero-Auth mode enabled (no login/signup required)");
    }

    const lines = [
      `ARCMONO_AUTH=${useStandalone ? "off" : "clerk"}`,
      `ARCMONO_STORAGE=${useJsonStorage ? "json" : "sqlite"}`,
      `ARCMONO_TUNNEL=${useTunnel ? "1" : "0"}`,
      "",
      `APP_URL=${existing["APP_URL"] || "http://localhost:3001"}`,
      `DATABASE_URL=${existing["DATABASE_URL"] || "file:./data/arcmono.db"}`,
      `AUDIO_STORAGE_DIR=${existing["AUDIO_STORAGE_DIR"] || "./data/audio"}`,
      `MONO_V1_API_URL=${existing["MONO_V1_API_URL"] || "http://127.0.0.1:8001"}`,
      "",
    ];

    if (!useStandalone) {
      lines.push(
        `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${clerkPub}`,
        `CLERK_SECRET_KEY=${clerkSec}`,
        `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`,
        `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`,
        `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/app/speech-synthesis/text-to-speech`,
        `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/app/speech-synthesis/text-to-speech`,
        "",
      );
    }

    fs.writeFileSync(ENV_LOCAL, lines.join("\n"), "utf8");
    ok(`Saved .env.local (auth=${useStandalone ? "off" : "clerk"}, storage=${useJsonStorage ? "json" : "sqlite"})`);

    // ── Step 3: Storage Initialization ──
    stepHeader(3, 5, "Storage & Built-in Voices");
    if (useJsonStorage) {
      ok("Zero-DB JSON storage selected — 20 built-in voices auto-seed on first start");
    } else {
      const genOk = run("npx", ["prisma", "generate"]);
      const pushOk = genOk && run("npx", ["prisma", "db", "push"]);
      const seedOk = pushOk && run("npm", ["run", "db:seed"]);
      if (seedOk) ok("SQLite database ready and 20 voices seeded");
      else warn("SQLite setup encountered an issue — check logs above");
    }

    // ── Step 4: mono1 Engine ──
    stepHeader(4, 5, "mono1 Voice Engine (OmniVoice)");
    if (isEnabled("engine")) {
      if (!commandExists("uv")) {
        fail("uv not found — install uv first and re-run `npm run setup`.");
      } else {
        if (!fs.existsSync(VENV_PYTHON)) {
          run("uv", ["venv", "engine/.venv", "--python", "3.11"]);
        } else {
          ok("engine/.venv already exists");
        }

        const pkgs = ["omnivoice", "fastapi", "uvicorn", "soundfile", "numpy", "torch"];
        const pipArgs = ["pip", "install", "--python", VENV_PYTHON, ...pkgs];
        if (envInfo.gpuLabel === "NVIDIA CUDA" && process.platform !== "darwin") {
          pipArgs.push("--index-url", "https://download.pytorch.org/whl/cu121");
        }

        if (run("uv", pipArgs)) {
          ok("mono1 Python packages installed");
          if (await askYesNo("Pre-download k2-fsa/OmniVoice weights now?", true)) {
            run(VENV_PYTHON, [
              "-c",
              "from omnivoice import OmniVoice; import torch; dtype = torch.float16 if (torch.backends.mps.is_available() or torch.cuda.is_available()) else torch.float32; print('[mono1] Downloading k2-fsa/OmniVoice...'); OmniVoice.from_pretrained('k2-fsa/OmniVoice', dtype=dtype); print('[mono1] Weights cached.')",
            ]);
          }
        } else {
          fail("Failed to install mono1 engine packages");
        }
      }
    } else {
      warn("Skipped mono1 engine installation");
    }

    // ── Step 5: Build ──
    stepHeader(5, 5, "Build Arcmono Studio");
    if (isEnabled("build")) {
      if (run("npm", ["run", "build"])) ok("Production build complete");
      else warn("Build failed — check logs above");
    } else {
      warn("Skipped production build");
    }

    console.log(
      `\n${c.green}${c.bold}  ✓ Arcmono setup complete!${c.reset}\n  Run ${c.cyan}${c.bold}npm start${c.reset} to launch the studio${useTunnel ? " + mobile QR tunnel" : ""}.\n`,
    );
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
