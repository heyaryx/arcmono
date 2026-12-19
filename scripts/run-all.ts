import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";

const ROOT = process.cwd();
const mode = process.argv.includes("dev") ? "dev" : "prod";
const VENV_PYTHON =
  process.platform === "win32"
    ? path.join(ROOT, "engine", ".venv", "Scripts", "python.exe")
    : path.join(ROOT, "engine", ".venv", "bin", "python");

const TUNNEL_FILE = path.join(ROOT, "data", "tunnel-url.json");

const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  indigo: "\x1b[38;5;63m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
};

function readDotEnvLocal(): Record<string, string> {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    out[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
  return out;
}

function prefixStream(
  stream: NodeJS.ReadableStream | null,
  tag: string,
  target: NodeJS.WriteStream,
  onLine?: (line: string) => void,
) {
  if (!stream) return;
  let buffer = "";
  stream.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim().length > 0) {
        if (onLine) onLine(line);
        target.write(`${tag} ${line}\n`);
      }
    }
  });
  stream.on("end", () => {
    if (buffer.trim().length > 0) {
      if (onLine) onLine(buffer);
      target.write(`${tag} ${buffer}\n`);
    }
  });
}

async function printTerminalQr(url: string) {
  try {
    const ascii = await QRCode.toString(url, {
      type: "terminal",
    });
    console.log(
      `\n${c.green}${c.bold}  📱 Scan with your phone to open Arcmono:${c.reset}`,
    );
    console.log(`  ${c.cyan}${c.bold}${url}${c.reset}\n`);
    for (const row of ascii.split("\n")) {
      if (row.trim()) console.log(`  ${row}`);
    }
    console.log("");
  } catch {
    console.log(`  ${c.cyan}Mobile URL: ${url}${c.reset}`);
  }
}

function main() {
  const localEnv = readDotEnvLocal();
  const enableTunnel =
    process.argv.includes("--tunnel") ||
    process.env.ARCMONO_TUNNEL === "1" ||
    localEnv["ARCMONO_TUNNEL"] === "1";

  if (!fs.existsSync(VENV_PYTHON)) {
    console.error(
      `${c.red}${c.bold}mono1 engine is not set up yet.${c.reset} Run ${c.cyan}npm run setup${c.reset} first.`,
    );
    process.exit(1);
  }

  if (mode === "prod" && !fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    console.log(
      `${c.yellow}No production build found (.next). Running \`npm run build\` first...${c.reset}`,
    );
    const build = spawnSync("npm", ["run", "build"], {
      cwd: ROOT,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (build.status !== 0) {
      process.exit(build.status ?? 1);
    }
  }

  console.log(
    `\n${c.bold}Starting Arcmono (${mode === "dev" ? "development" : "production"})${c.reset}`,
  );
  console.log(
    `${c.dim}  • mono1 engine → http://127.0.0.1:8001\n  • web studio   → http://localhost:3001${enableTunnel ? "\n  • mobile QR    → starting cloudflared quick tunnel..." : ""}${c.reset}\n`,
  );

  const children: ChildProcess[] = [];
  let shuttingDown = false;

  const cleanupTunnelFile = () => {
    try {
      if (fs.existsSync(TUNNEL_FILE)) fs.unlinkSync(TUNNEL_FILE);
    } catch {
      // ignore
    }
  };
  cleanupTunnelFile();

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    cleanupTunnelFile();
    for (const child of children) {
      if (!child.killed) child.kill("SIGTERM");
    }
    setTimeout(() => {
      for (const child of children) {
        if (!child.killed) child.kill("SIGKILL");
      }
      process.exit(exitCode);
    }, 1500).unref();
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));

  const engineProc = spawn(
    VENV_PYTHON,
    [path.join(ROOT, "engine", "mono1_server.py")],
    {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  children.push(engineProc);
  prefixStream(engineProc.stdout, `${c.indigo}[mono1]${c.reset}`, process.stdout);
  prefixStream(engineProc.stderr, `${c.indigo}[mono1]${c.reset}`, process.stderr);

  const nextBin = path.join(ROOT, "node_modules", ".bin", "next");
  const nextArgs =
    mode === "dev"
      ? ["dev", "-H", "0.0.0.0", "-p", "3001"]
      : ["start", "-H", "0.0.0.0", "-p", "3001"];

  const webProc = spawn(nextBin, nextArgs, {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  children.push(webProc);
  prefixStream(webProc.stdout, `${c.cyan}[web]${c.reset}  `, process.stdout);
  prefixStream(webProc.stderr, `${c.cyan}[web]${c.reset}  `, process.stderr);

  if (enableTunnel) {
    let qrPrinted = false;
    const tunnelProc = spawn(
      "cloudflared",
      ["tunnel", "--url", "http://localhost:3001"],
      {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"],
        shell: process.platform === "win32",
      },
    );
    children.push(tunnelProc);

    const handleTunnelLine = (line: string) => {
      const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match && !qrPrinted) {
        qrPrinted = true;
        const url = match[0];
        fs.mkdirSync(path.dirname(TUNNEL_FILE), { recursive: true });
        fs.writeFileSync(
          TUNNEL_FILE,
          JSON.stringify({ url, updatedAt: new Date().toISOString() }, null, 2),
          "utf8",
        );
        void printTerminalQr(url);
      }
    };

    prefixStream(
      tunnelProc.stdout,
      `${c.green}[tunnel]${c.reset}`,
      process.stdout,
      handleTunnelLine,
    );
    prefixStream(
      tunnelProc.stderr,
      `${c.green}[tunnel]${c.reset}`,
      process.stderr,
      handleTunnelLine,
    );
  }

  engineProc.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`${c.red}[mono1] exited with code ${code ?? 1}${c.reset}`);
      shutdown(code ?? 1);
    }
  });

  webProc.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`${c.red}[web] exited with code ${code ?? 1}${c.reset}`);
      shutdown(code ?? 1);
    }
  });
}

main();
