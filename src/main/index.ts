import path from 'node:path';
import dotenv from 'dotenv';
import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  safeStorage,
  screen,
  type BrowserWindowConstructorOptions
} from 'electron';
import type {
  AppSettings,
  CapturedImage,
  ContextRequest,
  HistoryItem,
  OcrRequest,
  OcrResult,
  OcrStatusEvent,
  SaveSettingsInput,
  WindowMode,
  WindowState
} from '../shared/types';
import {
  buildHistoryThumbnail,
  captureActiveDisplay,
  captureFromClipboard,
  captureFromFile,
  cropDataUrl
} from './services/captureService';
import { GeminiOcrService } from './services/geminiOcrService';
import {
  createElectronCryptoAdapter,
  StorageService
} from './services/storageService';
import {
  computeFloatingBounds,
  computeFullWindowBounds,
  FLOATING_BAR_SIZE,
  FLOATING_DRAWER_MIN_SIZE,
  FLOATING_DRAWER_SIZE,
  FULL_WINDOW_MIN_SIZE
} from './utils/windowBounds';
import { openSnipWindow } from './windows/snipWindow';

dotenv.config();

const TOGGLE_VISIBILITY_SHORTCUT = 'CommandOrControl+Alt+H';
const MAIN_WINDOW_TITLE = 'Assistant OCR — Captura y Extracción de Texto';

let mainWindow: BrowserWindow | null = null;
let hiddenOwnerWindow: BrowserWindow | null = null;
let mainWindowHasStealthChrome = false;
let isRecreatingMainWindow = false;
let storageService: StorageService | null = null;
const ocrService = new GeminiOcrService();
let isSnipping = false;
let isApplyingWindowState = false;
let lastShortcutRegistered = false;
let registeredCaptureShortcut: string | null = null;

let windowState: WindowState = {
  mode: 'floating',
  expanded: false,
  alwaysOnTop: true
};
let lastFloatingPos: { x: number; y: number } | undefined;

function getPreloadPath(): string {
  return path.join(__dirname, '..', 'preload', 'index.js');
}

function getRendererHtmlPath(): string {
  return path.join(__dirname, '..', '..', 'dist', 'index.html');
}

function getRendererDevUrl(): string | undefined {
  return !app.isPackaged ? process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:5173' : undefined;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enforceAlwaysOnTop(win: BrowserWindow, enable: boolean): void {
  if (win.isDestroyed()) return;
  win.setAlwaysOnTop(enable, enable ? 'screen-saver' : 'normal', enable ? 1 : 0);
  try {
    win.setVisibleOnAllWorkspaces(enable, { visibleOnFullScreen: true });
  } catch {
    // Ignore on platforms where visibleOnFullScreen is unsupported.
  }
}

function ensureHiddenOwnerWindow(): BrowserWindow {
  if (hiddenOwnerWindow && !hiddenOwnerWindow.isDestroyed()) {
    return hiddenOwnerWindow;
  }

  hiddenOwnerWindow = new BrowserWindow({
    width: 1,
    height: 1,
    x: -10000,
    y: -10000,
    show: false,
    frame: false,
    transparent: true,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: '',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  hiddenOwnerWindow.setContentProtection(true);
  hiddenOwnerWindow.on('closed', () => {
    hiddenOwnerWindow = null;
  });

  return hiddenOwnerWindow;
}

function destroyHiddenOwnerWindow(): void {
  if (hiddenOwnerWindow && !hiddenOwnerWindow.isDestroyed()) {
    hiddenOwnerWindow.destroy();
  }
  hiddenOwnerWindow = null;
}

function applyWindowPrivacy(
  win: BrowserWindow,
  settings: Pick<AppSettings, 'hideFromScreenCapture' | 'hideFromTaskbar'>
): void {
  if (win.isDestroyed()) return;
  const useWinStealthChrome = process.platform === 'win32' && settings.hideFromScreenCapture;
  win.setContentProtection(settings.hideFromScreenCapture);
  win.setSkipTaskbar(settings.hideFromTaskbar || useWinStealthChrome);
  win.setTitle(settings.hideFromScreenCapture ? '' : MAIN_WINDOW_TITLE);
  if (process.platform === 'darwin') {
    try {
      win.setHiddenInMissionControl(settings.hideFromScreenCapture);
    } catch {
      // Ignore on platforms where setHiddenInMissionControl is unsupported.
    }
  }
}

function toggleMainWindowVisibility(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    mainWindow.hide();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  enforceAlwaysOnTop(mainWindow, windowState.alwaysOnTop);
  mainWindow.focus();
}

function emitWindowState(win: BrowserWindow | null, state: WindowState): void {
  if (win && !win.isDestroyed()) {
    win.webContents.send('window:state-changed', state);
  }
}

function applyWindowState(mode: WindowMode, expanded = false): WindowState {
  if (!mainWindow || mainWindow.isDestroyed()) {
    windowState = {
      mode,
      expanded: mode === 'floating' ? expanded : false,
      alwaysOnTop: mode === 'floating'
    };
    return windowState;
  }

  isApplyingWindowState = true;
  try {
    const workArea = screen.getDisplayMatching(mainWindow.getBounds()).workArea;

    if (mode === 'floating') {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      }
      const targetSize = expanded ? FLOATING_DRAWER_SIZE : FLOATING_BAR_SIZE;
      const bounds = computeFloatingBounds(workArea, targetSize, lastFloatingPos);

      mainWindow.setResizable(true);
      mainWindow.setMinimumSize(FLOATING_BAR_SIZE.width, FLOATING_BAR_SIZE.height);
      mainWindow.setMaximumSize(0, 0);
      mainWindow.setBounds(bounds);
      mainWindow.setSize(bounds.width, bounds.height);
      if (expanded) {
        mainWindow.setMinimumSize(
          Math.min(bounds.width, FLOATING_DRAWER_MIN_SIZE.width),
          Math.min(bounds.height, FLOATING_DRAWER_MIN_SIZE.height)
        );
        mainWindow.setResizable(true);
      } else {
        mainWindow.setResizable(false);
      }
      enforceAlwaysOnTop(mainWindow, true);

      windowState = {
        mode: 'floating',
        expanded,
        alwaysOnTop: true
      };
    } else {
      mainWindow.setResizable(true);
      mainWindow.setMaximumSize(0, 0);
      mainWindow.setMinimumSize(FULL_WINDOW_MIN_SIZE.width, FULL_WINDOW_MIN_SIZE.height);
      const bounds = computeFullWindowBounds(workArea);
      mainWindow.setBounds(bounds);
      enforceAlwaysOnTop(mainWindow, false);

      windowState = {
        mode: 'full',
        expanded: false,
        alwaysOnTop: false
      };
    }

    emitWindowState(mainWindow, windowState);
    return windowState;
  } finally {
    isApplyingWindowState = false;
  }
}

async function runSnipFlow(): Promise<CapturedImage | null> {
  if (isSnipping) return null;
  isSnipping = true;

  const wasMinimized = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMinimized());
  const wasVisible = Boolean(
    mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !wasMinimized
  );
  let captured: CapturedImage | null = null;

  try {
    if (wasVisible && mainWindow) {
      mainWindow.hide();
      await delay(160);
    }

    const { payload, displayBounds } = await captureActiveDisplay();
    const hideFromScreenCapture = storageService?.getSettings().hideFromScreenCapture ?? true;
    const rect = await openSnipWindow({
      payload,
      displayBounds,
      preloadPath: getPreloadPath(),
      rendererDevUrl: getRendererDevUrl(),
      rendererHtmlPath: getRendererHtmlPath(),
      hideFromScreenCapture,
      parent:
        process.platform === 'win32' && hideFromScreenCapture
          ? ensureHiddenOwnerWindow()
          : undefined
    });

    if (!rect) {
      return null;
    }

    captured = cropDataUrl(
      payload.dataUrl,
      rect,
      payload.scaleFactor,
      payload.displayWidth,
      payload.displayHeight
    );
    return captured;
  } finally {
    if (mainWindow && !mainWindow.isDestroyed() && (wasVisible || Boolean(captured))) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.show();
      if (captured && windowState.mode === 'floating') {
        applyWindowState('floating', true);
      } else {
        enforceAlwaysOnTop(mainWindow, windowState.alwaysOnTop);
      }
      mainWindow.focus();
    }
    isSnipping = false;
  }
}

function registerVisibilityShortcut(): void {
  try {
    const ok = globalShortcut.register(TOGGLE_VISIBILITY_SHORTCUT, () => {
      toggleMainWindowVisibility();
    });
    if (!ok) {
      console.warn(
        `El atajo de visibilidad "${TOGGLE_VISIBILITY_SHORTCUT}" ya está en uso por otra aplicación.`
      );
    }
  } catch (error) {
    console.warn(`No se pudo registrar el atajo "${TOGGLE_VISIBILITY_SHORTCUT}":`, error);
  }
}

function registerCaptureShortcut(shortcut: string): boolean {
  if (registeredCaptureShortcut) {
    globalShortcut.unregister(registeredCaptureShortcut);
    registeredCaptureShortcut = null;
  }
  const trimmed = shortcut.trim();
  if (!trimmed) {
    lastShortcutRegistered = false;
    return false;
  }

  try {
    const ok = globalShortcut.register(trimmed, () => {
      void (async () => {
        try {
          const captured = await runSnipFlow();
          if (captured && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('capture:image-ready', captured);
          }
        } catch (error) {
          console.error('Error en captura mediante atajo global:', error);
        }
      })();
    });
    lastShortcutRegistered = ok;
    if (ok) {
      registeredCaptureShortcut = trimmed;
    } else {
      console.warn(`El atajo "${trimmed}" ya está en uso por otra aplicación.`);
    }
    return ok;
  } catch (error) {
    console.warn(`No se pudo registrar el atajo "${trimmed}":`, error);
    lastShortcutRegistered = false;
    return false;
  }
}

function createMainWindow(
  settings: Pick<AppSettings, 'hideFromScreenCapture' | 'hideFromTaskbar'>,
  restoreState?: WindowState
): BrowserWindow {
  const useWinStealthChrome = process.platform === 'win32' && settings.hideFromScreenCapture;
  mainWindowHasStealthChrome = useWinStealthChrome;

  const targetState: WindowState = restoreState
    ? { ...restoreState }
    : { mode: 'floating', expanded: false, alwaysOnTop: true };
  windowState = { ...targetState };

  const initialWorkArea =
    restoreState && lastFloatingPos
      ? screen.getDisplayNearestPoint(lastFloatingPos).workArea
      : screen.getPrimaryDisplay().workArea;

  let initialBounds;
  let minSize: { width: number; height: number };
  let resizable: boolean;

  if (targetState.mode === 'floating') {
    const targetSize = targetState.expanded ? FLOATING_DRAWER_SIZE : FLOATING_BAR_SIZE;
    initialBounds = computeFloatingBounds(
      initialWorkArea,
      targetSize,
      restoreState ? lastFloatingPos : undefined
    );
    lastFloatingPos = { x: initialBounds.x, y: initialBounds.y };
    minSize = targetState.expanded
      ? {
          width: Math.min(initialBounds.width, FLOATING_DRAWER_MIN_SIZE.width),
          height: Math.min(initialBounds.height, FLOATING_DRAWER_MIN_SIZE.height)
        }
      : FLOATING_BAR_SIZE;
    resizable = targetState.expanded;
  } else {
    initialBounds = computeFullWindowBounds(initialWorkArea);
    minSize = FULL_WINDOW_MIN_SIZE;
    resizable = true;
  }

  const windowOptions: BrowserWindowConstructorOptions = {
    x: initialBounds.x,
    y: initialBounds.y,
    width: initialBounds.width,
    height: initialBounds.height,
    minWidth: minSize.width,
    minHeight: minSize.height,
    frame: false,
    transparent: false,
    skipTaskbar: settings.hideFromTaskbar || useWinStealthChrome,
    resizable,
    alwaysOnTop: targetState.alwaysOnTop,
    title: settings.hideFromScreenCapture ? '' : MAIN_WINDOW_TITLE,
    backgroundColor: '#0b1120',
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  };

  if (useWinStealthChrome) {
    windowOptions.parent = ensureHiddenOwnerWindow();
    windowOptions.type = 'toolbar';
  }

  const win = new BrowserWindow(windowOptions);

  enforceAlwaysOnTop(win, targetState.alwaysOnTop);
  applyWindowPrivacy(win, settings);

  win.on('page-title-updated', (event) => {
    if (storageService?.getSettings().hideFromScreenCapture) {
      event.preventDefault();
      win.setTitle('');
    }
  });

  win.on('show', () => {
    if (windowState.alwaysOnTop && !isSnipping && !win.isDestroyed()) {
      enforceAlwaysOnTop(win, true);
    }
  });

  win.on('blur', () => {
    if (windowState.alwaysOnTop && !isSnipping && !win.isDestroyed()) {
      enforceAlwaysOnTop(win, true);
    }
  });

  win.on('move', () => {
    if (!isApplyingWindowState && windowState.mode === 'floating' && !win.isDestroyed()) {
      const [x, y] = win.getPosition();
      lastFloatingPos = { x, y };
    }
  });

  const devUrl = getRendererDevUrl();
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(getRendererHtmlPath());
  }

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
    if (!isRecreatingMainWindow && process.platform !== 'darwin') {
      destroyHiddenOwnerWindow();
      app.quit();
    }
  });

  return win;
}

function recreateMainWindow(
  settings: Pick<AppSettings, 'hideFromScreenCapture' | 'hideFromTaskbar'>
): void {
  if (isRecreatingMainWindow || !mainWindow || mainWindow.isDestroyed()) return;

  const prevWindow = mainWindow;
  const prevState: WindowState = { ...windowState };
  if (prevState.mode === 'floating') {
    const [x, y] = prevWindow.getPosition();
    lastFloatingPos = { x, y };
  }

  isRecreatingMainWindow = true;
  try {
    mainWindow = createMainWindow(settings, prevState);
    if (!prevWindow.isDestroyed()) {
      prevWindow.destroy();
    }
    if (!(process.platform === 'win32' && settings.hideFromScreenCapture)) {
      destroyHiddenOwnerWindow();
    }
  } finally {
    isRecreatingMainWindow = false;
  }
}

function registerIpcHandlers(storage: StorageService): void {
  ipcMain.handle('capture:start-snip', async () => {
    return runSnipFlow();
  });

  ipcMain.handle('capture:from-clipboard', async () => {
    return captureFromClipboard();
  });

  ipcMain.handle('capture:from-file', async () => {
    return captureFromFile(mainWindow);
  });

  const emitRetryStatus = ({
    attempt,
    maxAttempts,
    delayMs,
    reason
  }: {
    attempt: number;
    maxAttempts: number;
    delayMs: number;
    reason: string;
  }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const nextAttempt = attempt + 1;
      const eventPayload: OcrStatusEvent = {
        phase: 'retrying',
        attempt: nextAttempt,
        maxAttempts,
        delayMs,
        message: `Error ${reason}. Reintentando (${nextAttempt}/${maxAttempts}) en ${(delayMs / 1000).toFixed(1)}s...`
      };
      mainWindow.webContents.send('ocr:status', eventPayload);
    }
  };

  const requireApiKey = (): string => {
    const { apiKey } = storage.resolveApiKey();
    if (!apiKey) {
      throw new Error(
        'No hay una API Key de Gemini configurada. Abre Ajustes para agregarla.'
      );
    }
    return apiKey;
  };

  const finalizeGeminiResult = async (
    result: OcrResult,
    source: HistoryItem['source'],
    customPrompt?: string,
    thumbnailDataUrl?: string
  ): Promise<OcrResult> => {
    const settings = storage.getSettings();
    if (settings.autoCopyToClipboard && result.text) {
      await clipboard.writeText(result.text);
    }

    const historyItem = storage.addHistoryItem({
      mode: result.mode,
      model: result.model,
      source,
      text: result.text,
      customPrompt,
      thumbnailDataUrl
    });

    return {
      ...result,
      historyItemId: historyItem.id
    };
  };

  ipcMain.handle(
    'ocr:extract',
    async (_event, request: OcrRequest & { source?: CapturedImage['source'] }) => {
      const apiKey = requireApiKey();
      const settings = storage.getSettings();
      const customPrompt = request.customPrompt ?? settings.customPrompt;

      const result = await ocrService.extractTextFromImage(
        apiKey,
        {
          ...request,
          customPrompt
        },
        { onRetry: emitRetryStatus }
      );

      return finalizeGeminiResult(
        result,
        request.source ?? 'file',
        request.mode === 'custom' ? customPrompt : undefined,
        buildHistoryThumbnail(request.dataUrl)
      );
    }
  );

  ipcMain.handle('ocr:run-context', async (_event, request: ContextRequest) => {
    const apiKey = requireApiKey();
    const result = await ocrService.processContext(apiKey, request, {
      onRetry: emitRetryStatus
    });

    return finalizeGeminiResult(result, 'context', request.instruction);
  });

  ipcMain.handle('clipboard:write-text', async (_event, text: string) => {
    await clipboard.writeText(text);
  });

  ipcMain.handle('settings:get', async () => {
    return {
      ...storage.getSettings(),
      shortcutRegistered: lastShortcutRegistered
    };
  });

  ipcMain.handle('settings:save', async (_event, input: SaveSettingsInput) => {
    const updated = storage.saveSettings(input);
    if (mainWindow && !mainWindow.isDestroyed()) {
      applyWindowPrivacy(mainWindow, updated);
    }
    const registered = registerCaptureShortcut(updated.shortcut);
    const needsStealthChrome = process.platform === 'win32' && updated.hideFromScreenCapture;
    if (
      process.platform === 'win32' &&
      mainWindow &&
      !mainWindow.isDestroyed() &&
      needsStealthChrome !== mainWindowHasStealthChrome
    ) {
      setTimeout(() => {
        recreateMainWindow(updated);
      }, 120);
    }
    return {
      ...updated,
      shortcutRegistered: registered
    };
  });

  ipcMain.handle('history:list', async () => {
    return storage.listHistory();
  });

  ipcMain.handle('history:delete', async (_event, id: string) => {
    storage.deleteHistoryItem(id);
  });

  ipcMain.handle('history:clear', async () => {
    storage.clearHistory();
  });

  ipcMain.handle('window:get-state', async () => {
    return windowState;
  });

  ipcMain.handle('window:set-mode', async (_event, mode: WindowMode, expanded = false) => {
    return applyWindowState(mode, expanded);
  });

  ipcMain.handle('window:set-always-on-top', async (_event, value: boolean) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      enforceAlwaysOnTop(mainWindow, value);
    }
    windowState = {
      ...windowState,
      alwaysOnTop: value
    };
    emitWindowState(mainWindow, windowState);
    return windowState;
  });

  ipcMain.handle('window:minimize', async () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindowHasStealthChrome) {
        mainWindow.hide();
      } else {
        mainWindow.minimize();
      }
    }
  });

  ipcMain.handle('window:toggle-maximize', async () => {
    if (!mainWindow || mainWindow.isDestroyed() || windowState.mode !== 'full') {
      return;
    }
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });

  ipcMain.handle('window:close', async () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
  });
}

void app.whenReady().then(() => {
  storageService = new StorageService(
    app.getPath('userData'),
    createElectronCryptoAdapter(safeStorage)
  );

  const initialSettings = storageService.getSettings();
  registerIpcHandlers(storageService);
  mainWindow = createMainWindow(initialSettings);
  registerVisibilityShortcut();
  registerCaptureShortcut(initialSettings.shortcut);

  app.on('activate', () => {
    if ((!mainWindow || mainWindow.isDestroyed()) && storageService) {
      mainWindow = createMainWindow(storageService.getSettings());
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  destroyHiddenOwnerWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
