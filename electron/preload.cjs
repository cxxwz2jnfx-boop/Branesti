const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  isDesktop: true,
  savePhotoToDesktop: (base64Png, filename) =>
    ipcRenderer.invoke('branesti:savePhotoToDesktop', base64Png, filename),
  openPhotosFolder: () => ipcRenderer.invoke('branesti:openPhotosFolder'),
  toggleFullscreen: () => ipcRenderer.invoke('branesti:toggleFullscreen'),
  setFullscreen: (enabled) => ipcRenderer.invoke('branesti:setFullscreen', enabled),
  saveGameJson: (jsonStr) => ipcRenderer.invoke('branesti:saveGameJson', jsonStr),
  quitApp: () => ipcRenderer.send('branesti:quitApp'),
});
