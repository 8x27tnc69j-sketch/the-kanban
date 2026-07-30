const { contextBridge, ipcRenderer } = require('electron')

// Minimal, safe bridge. Extend later if the renderer needs native features.
contextBridge.exposeInMainWorld('desktop', {
  isElectron: true,
  platform: process.platform,
  toggleAlwaysOnTop: () => ipcRenderer.invoke('toggle-always-on-top'),
})
