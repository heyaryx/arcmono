import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const mode = process.argv[2] === "dev" ? "dev" : "prod";
const VENV_PYTHON =
  process.platform === "win32"
    ? path.join(ROOT, "engine", ".venv", "Scripts", "python.exe")
    : path.join(ROOT, "engine", ".venv", "bin", "python");

const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  indigo: "\x1b[38;5;63m",
  cyan: "\x1b[36m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
};

function prefixStream(
  stream: NodeJS.ReadableStream | null,
  tag: string,
  target: NodeJS.WriteStream,
) {
  if (!stream) return;
  let buffer = "";
  stream.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim().length > 0) {
        target.write(`${tag} ${line}\n`);
      }
    }
  });
  stream.on("end", () => {
    if (buffer.trim().length > 0) {
      target.write(`${tag} ${buffer}\n`);
    }
  });
}

function main() {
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
    `${c.dim}  • mono1 engine → http://127.0.0.1:8001\n  • web studio   → http://localhost:3001${c.reset}\n`,
  );

  const children: ChildProcess[] = [];
  let shuttingDown = false;

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (!child.killed) {
        child.kill("SIGTERM");
      }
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
