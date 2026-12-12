const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// GPU flags for crisp WebGL2 rendering across all desktop GPUs
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');

let mainWindow = null;

function sanitizePhotoFilename(raw) {
  if (typeof raw !== 'string') return `branesti_${Date.now()}.png`;
  const base = raw.replace(/^.*[\\/]/, '').replace(/[^A-Za-z0-9._-]/g, '_');
  const trimmed = base.replace(/^\.+/, '') || `branesti_${Date.now()}`;
  const withExt = trimmed.toLowerCase().endsWith('.png') ? trimmed : `${trimmed}.png`;
  return withExt.slice(0, 96);
}

function getPhotosFolder() {
  if (process.env.BRANESTI_PHOTO_DIR && process.env.BRANESTI_PHOTO_DIR.trim().length > 0) {
    return path.resolve(process.env.BRANESTI_PHOTO_DIR.trim());
  }
  return path.join(app.getPath('desktop'), 'Branesti_Poze');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 540,
    fullscreen: true,
    show: false,
    icon: path.join(__dirname, 'icon.png'),
    title: 'Branesti: Zile Supravietuite',
    backgroundColor: '#080a0f',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => {
    mainWindow.setFullScreen(true);
    mainWindow.show();
    mainWindow.focus();
  });

  // Load built dist/index.html cleanly via file://
  const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(indexPath);

  mainWindow.webContents.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Strict Desktop/Branesti_Poze/ PNG writer
ipcMain.handle('branesti:savePhotoToDesktop', async (_event, base64Png, rawFilename) => {
  try {
    if (typeof base64Png !== 'string' || !base64Png.length) {
      return { ok: false, error: 'Date PNG invalide.' };
    }
    const safeName = sanitizePhotoFilename(rawFilename);
    const photosDir = getPhotosFolder();
    fs.mkdirSync(photosDir, { recursive: true });
    const targetPath = path.join(photosDir, safeName);

    // Extra traversal guard: resolved path must remain strictly inside Desktop/Branesti_Poze
    const resolvedDir = path.resolve(photosDir);
    const resolvedTarget = path.resolve(targetPath);
    if (!resolvedTarget.startsWith(resolvedDir + path.sep)) {
      return { ok: false, error: 'Nume fisier respins.' };
    }

    const stripped = base64Png.replace(/^data:image\/png;base64,/, '');
    const buffer = Buffer.from(stripped, 'base64');
    fs.writeFileSync(resolvedTarget, buffer);
    return { ok: true, path: resolvedTarget };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Eroare salvare.' };
  }
});

ipcMain.handle('branesti:openPhotosFolder', async () => {
  const photosDir = getPhotosFolder();
  fs.mkdirSync(photosDir, { recursive: true });
  const err = await shell.openPath(photosDir);
  return err === '';
});

ipcMain.handle('branesti:toggleFullscreen', async () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('branesti:setFullscreen', async (_event, enabled) => {
  if (!mainWindow) return false;
  const flag = Boolean(enabled);
  if (mainWindow.isFullScreen() !== flag) {
    mainWindow.setFullScreen(flag);
  }
  return flag;
});

ipcMain.handle('branesti:saveGameJson', async (_event, jsonStr) => {
  try {
    if (typeof jsonStr !== 'string') return false;
    const savePath = path.join(app.getPath('userData'), 'branesti_save_v2.json');
    fs.writeFileSync(savePath, jsonStr, 'utf8');
    return true;
  } catch {
    return false;
  }
});

ipcMain.on('branesti:quitApp', () => {
  app.quit();
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
