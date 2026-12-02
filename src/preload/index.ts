import { contextBridge, ipcRenderer } from 'electron';
import type {
  CapturedImage,
  ContextRequest,
  CropRect,
  OcrApi,
  OcrRequest,
  OcrStatusEvent,
  SaveSettingsInput,
  SnipPayload,
  WindowMode,
  WindowState
} from '../shared/types';

const api: OcrApi = {
  startSnip: () => ipcRenderer.invoke('capture:start-snip'),
  captureFromClipboard: () => ipcRenderer.invoke('capture:from-clipboard'),
  captureFromFile: () => ipcRenderer.invoke('capture:from-file'),
  extractText: (request: OcrRequest & { source?: CapturedImage['source'] }) =>
    ipcRenderer.invoke('ocr:extract', request),
  runContextPrompt: (request: ContextRequest) =>
    ipcRenderer.invoke('ocr:run-context', request),
  writeClipboardText: (text: string) => ipcRenderer.invoke('clipboard:write-text', text),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (input: SaveSettingsInput) => ipcRenderer.invoke('settings:save', input),
  listHistory: () => ipcRenderer.invoke('history:list'),
  deleteHistoryItem: (id: string) => ipcRenderer.invoke('history:delete', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  onCapturedImage: (listener: (image: CapturedImage) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, image: CapturedImage) => {
      listener(image);
    };
    ipcRenderer.on('capture:image-ready', wrapped);
    return () => {
      ipcRenderer.removeListener('capture:image-ready', wrapped);
    };
  },
  onOcrStatus: (listener: (status: OcrStatusEvent) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, status: OcrStatusEvent) => {
      listener(status);
    };
    ipcRenderer.on('ocr:status', wrapped);
    return () => {
      ipcRenderer.removeListener('ocr:status', wrapped);
    };
  },
  onSnipInit: (listener: (payload: SnipPayload) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: SnipPayload) => {
      listener(payload);
    };
    ipcRenderer.on('snip:init', wrapped);
    return () => {
      ipcRenderer.removeListener('snip:init', wrapped);
    };
  },
  getSnipPayload: () => ipcRenderer.invoke('snip:get-payload'),
  submitSnipRect: (rect: CropRect) => {
    ipcRenderer.send('snip:submit', rect);
  },
  cancelSnip: () => {
    ipcRenderer.send('snip:cancel');
  },
  getWindowState: () => ipcRenderer.invoke('window:get-state'),
  setWindowMode: (mode: WindowMode, expanded?: boolean) =>
    ipcRenderer.invoke('window:set-mode', mode, expanded),
  setAlwaysOnTop: (alwaysOnTop: boolean) =>
    ipcRenderer.invoke('window:set-always-on-top', alwaysOnTop),
  onWindowStateChange: (listener: (state: WindowState) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: WindowState) => {
      listener(state);
    };
    ipcRenderer.on('window:state-changed', wrapped);
    return () => {
      ipcRenderer.removeListener('window:state-changed', wrapped);
    };
  },
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggle-maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close')
};

contextBridge.exposeInMainWorld('ocrApi', api);
