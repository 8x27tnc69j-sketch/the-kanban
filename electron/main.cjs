const { app, BrowserWindow, shell, ipcMain } = require('electron')
const path = require('path')

const isDev = !app.isPackaged

// Закрепление окна поверх всех остальных (вызывается из рендера через preload).
ipcMain.handle('toggle-always-on-top', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)
  if (!win) return false
  const next = !win.isAlwaysOnTop()
  win.setAlwaysOnTop(next, 'screen-saver')
  return next
})

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f1115',
    title: 'Kanban',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // open external links in the system browser, not inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url)
      return { action: 'deny' }
    }
    return { action: 'allow' }
  })

  const PROD_URL = 'https://the-kanban.vercel.app/'

  if (isDev) {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    // Evergreen: грузим живой сайт — обновляется сам (с баннером), .exe не надо пересобирать.
    // Оффлайн / сайт недоступен → фолбэк на вшитую сборку.
    win.loadURL(PROD_URL)
    win.webContents.on('did-fail-load', (_e, code, _desc, _url, isMainFrame) => {
      // code -3 = ERR_ABORTED (норм. навигация), не считаем ошибкой
      if (isMainFrame && code !== -3) {
        win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
      }
    })
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
