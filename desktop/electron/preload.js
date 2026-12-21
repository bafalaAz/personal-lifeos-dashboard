const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("lifeosDesktop", {
  platform: process.platform,
  isElectron: true,
});
