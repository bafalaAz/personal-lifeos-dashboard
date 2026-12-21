const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("node:child_process");
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");

const PORT = Number(process.env.LIFEOS_PORT || 8787);
const URL = `http://127.0.0.1:${PORT}`;
let serverProc = null;

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(`${URL}/health`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function locateServer() {
  const packaged = path.join(process.resourcesPath || "", "backend", "server.py");
  if (fs.existsSync(packaged)) {
    return {
      script: packaged,
      dataDir: path.join(app.getPath("userData"), "lifeos-data"),
    };
  }
  const repoRoot = path.resolve(__dirname, "../..");
  return {
    script: path.join(repoRoot, "server.py"),
    dataDir: path.join(repoRoot, "data"),
  };
}

async function ensureBackend() {
  if (await checkHealth()) return;
  const { script, dataDir } = locateServer();
  const pyBin = process.platform === "win32" ? "python" : "python3";
  serverProc = spawn(pyBin, [script], {
    env: {
      ...process.env,
      LIFEOS_HOST: "127.0.0.1",
      LIFEOS_PORT: String(PORT),
      LIFEOS_DATA_DIR: dataDir,
    },
    stdio: "ignore",
    windowsHide: true,
  });

  for (let i = 0; i < 30; i++) {
    if (await checkHealth()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
}

async function createWindow() {
  await ensureBackend();
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 420,
    minHeight: 640,
    title: "LifeOS — Personal Admin & Wealth Dashboard",
    backgroundColor: "#d7cec0",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  await win.loadURL(URL);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
  }
});
