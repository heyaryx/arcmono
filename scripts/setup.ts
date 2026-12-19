import { spawnSync } from "node:child_process";
import fs from "node:fs";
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

function banner() {
  console.log("");
  console.log(
    `${c.indigo}${c.bold}  ╭─────────────────────────────────────────────╮${c.reset}`,
  );
  console.log(
    `${c.indigo}${c.bold}  │   Arcmono · Interactive Studio Setup        │${c.reset}`,
  );
  console.log(
    `${c.indigo}${c.bold}  ╰─────────────────────────────────────────────╯${c.reset}`,
  );
  console.log(
    `  ${c.dim}Sets up prerequisites, .env.local, SQLite voices, mono1 engine & build.${c.reset}\n`,
  );
}

function stepHeader(num: number, total: number, title: string) {
  console.log(
    `\n${c.indigo}${c.bold}[${num}/${total}]${c.reset} ${c.bold}${title}${c.reset}`,
  );
  console.log(`${c.dim}${"─".repeat(52)}${c.reset}`);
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

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    out[k] = v;
  }
  return out;
}

async function main() {
  banner();

  const rl = readline.createInterface({ input, output });

  const askYesNo = async (question: string, defaultYes = true) => {
    if (YES_ALL) return defaultYes;
    const hint = defaultYes ? "Y/n" : "y/N";
    const ans = (await rl.question(`  ${question} ${c.dim}[${hint}]${c.reset}: `))
      .trim()
      .toLowerCase();
    if (!ans) return defaultYes;
    return ans === "y" || ans === "yes";
  };

  const askValue = async (
    label: string,
    defaultVal: string,
    secret = false,
  ) => {
    if (YES_ALL) return defaultVal;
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
    // ── Step 1: System Prerequisites ──
    stepHeader(1, 5, "System Prerequisites");

    const nodeMajor = Number(process.versions.node.split(".")[0]);
    if (nodeMajor >= 20) {
      ok(`Node.js v${process.versions.node}`);
    } else {
      warn(`Node.js v${process.versions.node} detected (recommended >= 20)`);
    }

    let hasFfmpeg = commandExists("ffmpeg");
    if (hasFfmpeg) {
      ok("ffmpeg installed");
    } else {
      warn("ffmpeg not found (needed for Voice Clone audio normalization)");
      if (process.platform === "darwin" && commandExists("brew")) {
        if (await askYesNo("Install ffmpeg now with Homebrew?", true)) {
          hasFfmpeg = run("brew", ["install", "ffmpeg"], "brew install ffmpeg");
        }
      } else {
        console.log(
          `  ${c.dim}Install ffmpeg manually: brew install ffmpeg (macOS) or apt install ffmpeg (Linux)${c.reset}`,
        );
      }
    }

    let hasUv = commandExists("uv");
    if (hasUv) {
      ok("uv installed");
    } else {
      warn("uv not found (needed to provision Python 3.11 + mono1 engine)");
      if (process.platform === "darwin" && commandExists("brew")) {
        if (await askYesNo("Install uv now with Homebrew?", true)) {
          hasUv = run("brew", ["install", "uv"], "brew install uv");
        }
      } else if (process.platform !== "win32") {
        if (await askYesNo("Install uv via official installer?", true)) {
          hasUv = run(
            "sh",
            ["-c", "curl -LsSf https://astral.sh/uv/install.sh | sh"],
            "curl -LsSf https://astral.sh/uv/install.sh | sh",
          );
        }
      }
    }

    if (CHECK_ONLY) {
      console.log("\n  Check complete (--check).\n");
      return;
    }

    // ── Step 2: Environment Configuration ──
    stepHeader(2, 5, "Environment Configuration (.env.local)");
    const existing = parseEnvFile(ENV_LOCAL);
    const shouldConfigEnv =
      !fs.existsSync(ENV_LOCAL) ||
      (await askYesNo("Configure or update .env.local?", false));

    if (shouldConfigEnv) {
      console.log(
        `  ${c.dim}Get your Clerk keys at https://dashboard.clerk.com${c.reset}`,
      );
      const appUrl = await askValue(
        "APP_URL",
        existing["APP_URL"] || "http://localhost:3001",
      );
      const engineUrl = await askValue(
        "MONO_V1_API_URL",
        existing["MONO_V1_API_URL"] || "http://127.0.0.1:8001",
      );
      const clerkPub = await askValue(
        "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
        existing["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] || "",
      );
      const clerkSecret = await askValue(
        "CLERK_SECRET_KEY",
        existing["CLERK_SECRET_KEY"] || "",
        true,
      );

      const envBody = [
        `APP_URL=${appUrl}`,
        `DATABASE_URL=${existing["DATABASE_URL"] || "file:./data/arcmono.db"}`,
        `AUDIO_STORAGE_DIR=${existing["AUDIO_STORAGE_DIR"] || "./data/audio"}`,
        `MONO_V1_API_URL=${engineUrl}`,
        "",
        `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${clerkPub}`,
        `CLERK_SECRET_KEY=${clerkSecret}`,
        `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`,
        `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`,
        `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/app/speech-synthesis/text-to-speech`,
        `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/app/speech-synthesis/text-to-speech`,
        "",
      ].join("\n");

      fs.writeFileSync(ENV_LOCAL, envBody, "utf8");
      ok("Saved .env.local");
    } else {
      ok("Keeping existing .env.local");
    }

    // ── Step 3: SQLite Database & System Voices ──
    stepHeader(3, 5, "SQLite Database & Built-in Voices");
    if (await askYesNo("Initialize SQLite schema and seed 20 built-in voices?", true)) {
      const genOk = run("npx", ["prisma", "generate"]);
      const pushOk = genOk && run("npx", ["prisma", "db", "push"]);
      const seedOk = pushOk && run("npm", ["run", "db:seed"]);
      if (seedOk) ok("Database ready and 20 voices seeded");
      else warn("Database step encountered an issue — check logs above");
    } else {
      warn("Skipped database initialization");
    }

    // ── Step 4: mono1 Voice Engine ──
    stepHeader(4, 5, "mono1 Voice Engine (Python + OmniVoice)");
    if (!hasUv && !commandExists("uv")) {
      fail("Cannot set up mono1 engine without `uv`. Install uv and re-run `npm run setup`.");
    } else if (
      await askYesNo(
        "Download & install mono1 Python engine dependencies into engine/.venv?",
        true,
      )
    ) {
      if (!fs.existsSync(VENV_PYTHON)) {
        run("uv", ["venv", "engine/.venv", "--python", "3.11"]);
      } else {
        ok("engine/.venv already exists");
      }

      const installed = run("uv", [
        "pip",
        "install",
        "--python",
        VENV_PYTHON,
        "omnivoice",
        "fastapi",
        "uvicorn",
        "soundfile",
        "numpy",
        "torch",
      ]);

      if (installed) {
        ok("mono1 engine packages installed");
        if (
          await askYesNo(
            "Pre-download k2-fsa/OmniVoice model weights now? (recommended)",
            true,
          )
        ) {
          const dlOk = run(VENV_PYTHON, [
            "-c",
            "from omnivoice import OmniVoice; import torch; print('[mono1] Downloading k2-fsa/OmniVoice...'); OmniVoice.from_pretrained('k2-fsa/OmniVoice', dtype=torch.float16); print('[mono1] Weights cached.')",
          ]);
          if (dlOk) ok("OmniVoice model weights downloaded and cached");
          else warn("Model pre-download failed; it will retry automatically on `npm start`");
        }
      } else {
        fail("Failed to install mono1 engine dependencies");
      }
    } else {
      warn("Skipped mono1 engine setup");
    }

    // ── Step 5: Production Build ──
    stepHeader(5, 5, "Build Arcmono App");
    if (await askYesNo("Run production build (`npm run build`) now?", true)) {
      if (run("npm", ["run", "build"])) {
        ok("Production build complete");
      } else {
        warn("Build failed — check your .env.local Clerk keys and re-run `npm run build`");
      }
    } else {
      warn("Skipped build (you can run `npm run dev` or `npm start` later)");
    }

    console.log(
      `\n${c.green}${c.bold}  ✓ Setup complete!${c.reset} Run ${c.cyan}${c.bold}npm start${c.reset} to launch both the mono1 engine and web app together.\n`,
    );
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
