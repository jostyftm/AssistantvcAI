import path from 'node:path';
import {
  BrowserWindow,
  ipcMain,
  type BrowserWindowConstructorOptions,
  type Rectangle
} from 'electron';
import type { CropRect, SnipPayload } from '../../shared/types';

export interface SnipWindowOptions {
  payload: SnipPayload;
  displayBounds: Rectangle;
  preloadPath: string;
  rendererDevUrl?: string;
  rendererHtmlPath: string;
  hideFromScreenCapture?: boolean;
  parent?: BrowserWindow;
}

/**
 * Opens a standard visible fullscreen region-selection overlay over the captured
 * display so the user can drag a rectangle or press Esc to cancel.
 */
export function openSnipWindow(options: SnipWindowOptions): Promise<CropRect | null> {
  return new Promise((resolve) => {
    let settled = false;
    let shown = false;

    const hideCapture = Boolean(options.hideFromScreenCapture);
    const useWinStealthChrome = process.platform === 'win32' && hideCapture;

    const winOptions: BrowserWindowConstructorOptions = {
      x: options.displayBounds.x,
      y: options.displayBounds.y,
      width: options.displayBounds.width,
      height: options.displayBounds.height,
      frame: false,
      transparent: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      show: false,
      title: hideCapture ? '' : 'Recorte de pantalla',
      backgroundColor: '#111827',
      webPreferences: {
        preload: options.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    };

    if (useWinStealthChrome) {
      winOptions.type = 'toolbar';
      if (options.parent && !options.parent.isDestroyed()) {
        winOptions.parent = options.parent;
      }
    }

    const win = new BrowserWindow(winOptions);

    win.setContentProtection(hideCapture);
    if (process.platform === 'darwin') {
      try {
        win.setHiddenInMissionControl(hideCapture);
      } catch {
        // Ignore on platforms where setHiddenInMissionControl is unsupported.
      }
    }
    win.on('page-title-updated', (event) => {
      if (hideCapture) {
        event.preventDefault();
        win.setTitle('');
      }
    });
    win.setBounds(options.displayBounds);
    win.setAlwaysOnTop(true, 'screen-saver', 1);

    ipcMain.removeHandler('snip:get-payload');
    ipcMain.handle('snip:get-payload', (event) => {
      if (event.sender !== win.webContents) return null;
      return options.payload;
    });

    const showSnipWindow = (): void => {
      if (shown || win.isDestroyed()) return;
      shown = true;
      win.setContentProtection(hideCapture);
      win.setBounds(options.displayBounds);
      win.setAlwaysOnTop(true, 'screen-saver', 1);
      win.show();
      win.focus();
    };

    const cleanupAndResolve = (rect: CropRect | null): void => {
      if (settled) return;
      settled = true;
      ipcMain.removeHandler('snip:get-payload');
      ipcMain.removeListener('snip:submit', handleSubmit);
      ipcMain.removeListener('snip:cancel', handleCancel);
      if (!win.isDestroyed()) {
        win.close();
      }
      resolve(rect);
    };

    const handleSubmit = (event: Electron.IpcMainEvent, rect: CropRect): void => {
      if (event.sender !== win.webContents) return;
      cleanupAndResolve(rect);
    };

    const handleCancel = (event: Electron.IpcMainEvent): void => {
      if (event.sender !== win.webContents) return;
      cleanupAndResolve(null);
    };

    ipcMain.on('snip:submit', handleSubmit);
    ipcMain.on('snip:cancel', handleCancel);

    win.on('closed', () => {
      cleanupAndResolve(null);
    });

    win.once('ready-to-show', () => {
      showSnipWindow();
    });

    win.webContents.once('did-finish-load', () => {
      if (!win.isDestroyed()) {
        win.webContents.send('snip:init', options.payload);
        showSnipWindow();
      }
    });

    if (options.rendererDevUrl) {
      const targetUrl = `${options.rendererDevUrl.replace(/\/$/, '')}/#/snip`;
      void win.loadURL(targetUrl);
    } else {
      void win.loadFile(path.resolve(options.rendererHtmlPath), { hash: '/snip' });
    }
  });
}
