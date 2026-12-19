const { app, BrowserWindow } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const isPackaged = app.isPackaged;
const appRoot = isPackaged
  ? path.join(process.resourcesPath, "app")
  : path.resolve(__dirname, "..");

const userDataDir = app.getPath("userData");
const storageDir = isPackaged
  ? path.join(userDataDir, "data", "audio")
  : path.join(appRoot, "data", "audio");

let mainWindow = null;
const children = [];

function waitForUrl(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on("error", () => {
          if (Date.now() - start > timeoutMs) {
            reject(new Error(`Timed out waiting for ${url}`));
          } else {
            setTimeout(check, 300);
          }
        });
    };
    check();
  });
}

function startServices() {
  const env = {
    ...process.env,
    ARCMONO_AUTH: "off",
    ARCMONO_STORAGE: "json",
    AUDIO_STORAGE_DIR: storageDir,
    APP_URL: "http://127.0.0.1:3001",
    MONO_V1_API_URL: "http://127.0.0.1:8001",
  };

  const venvPython =
    process.platform === "win32"
      ? path.join(appRoot, "engine", ".venv", "Scripts", "python.exe")
      : path.join(appRoot, "engine", ".venv", "bin", "python");

  if (fs.existsSync(venvPython)) {
    const engineProc = spawn(
      venvPython,
      [path.join(appRoot, "engine", "mono1_server.py")],
      { cwd: appRoot, env, stdio: "inherit" },
    );
    children.push(engineProc);
  }

  const nextBin = path.join(appRoot, "node_modules", ".bin", "next");
  if (fs.existsSync(nextBin)) {
    const webProc = spawn(nextBin, ["start", "-H", "127.0.0.1", "-p", "3001"], {
      cwd: appRoot,
      env,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    children.push(webProc);
  }
}

function stopServices() {
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
}

async function createWindow() {
  startServices();
  await waitForUrl("http://127.0.0.1:3001").catch(() => {});

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: "Arcmono",
    backgroundColor: "#ffffff",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  await mainWindow.loadURL("http://127.0.0.1:3001");
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  stopServices();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", stopServices);
