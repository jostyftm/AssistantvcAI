export type OcrMode = 'plain' | 'markdown' | 'table' | 'custom';

export type GeminiModel = 'gemini-3.8-flash' | 'gemini-3.1-pro';

export const DEFAULT_GEMINI_MODEL: GeminiModel = 'gemini-3.8-flash';

export type WindowMode = 'floating' | 'full';

export interface WindowState {
  mode: WindowMode;
  expanded: boolean;
  alwaysOnTop: boolean;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnipPayload {
  dataUrl: string;
  displayWidth: number;
  displayHeight: number;
  scaleFactor: number;
}

export interface CapturedImage {
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  source: 'snip' | 'clipboard' | 'file';
  width?: number;
  height?: number;
  fileName?: string;
}

export interface OcrRequest {
  dataUrl: string;
  mimeType: string;
  mode: OcrMode;
  model: GeminiModel;
  customPrompt?: string;
  contextText?: string;
}

export interface ContextRequest {
  contextText: string;
  instruction: string;
  model: GeminiModel;
}

export interface OcrResult {
  text: string;
  mode: OcrMode;
  model: GeminiModel;
  durationMs: number;
  attempts?: number;
  historyItemId?: string;
}

export interface OcrStatusEvent {
  phase: 'retrying';
  attempt: number;
  maxAttempts: number;
  delayMs: number;
  message: string;
}

export interface HistoryItem {
  id: string;
  createdAt: string;
  mode: OcrMode;
  model: GeminiModel;
  source: CapturedImage['source'] | 'context';
  text: string;
  customPrompt?: string;
  thumbnailDataUrl?: string;
}

export interface AppSettings {
  hasApiKey: boolean;
  apiKeySource: 'stored' | 'env' | 'none';
  defaultModel: GeminiModel;
  defaultMode: OcrMode;
  customPrompt: string;
  autoCopyToClipboard: boolean;
  autoRunOnCapture: boolean;
  hideFromScreenCapture: boolean;
  hideFromTaskbar: boolean;
  shortcut: string;
  shortcutRegistered?: boolean;
}

export interface SaveSettingsInput {
  apiKey?: string;
  clearApiKey?: boolean;
  defaultModel?: GeminiModel;
  defaultMode?: OcrMode;
  customPrompt?: string;
  autoCopyToClipboard?: boolean;
  autoRunOnCapture?: boolean;
  hideFromScreenCapture?: boolean;
  hideFromTaskbar?: boolean;
  shortcut?: string;
}

export interface OcrApi {
  startSnip: () => Promise<CapturedImage | null>;
  captureFromClipboard: () => Promise<CapturedImage | null>;
  captureFromFile: () => Promise<CapturedImage | null>;
  extractText: (request: OcrRequest & { source?: CapturedImage['source'] }) => Promise<OcrResult>;
  runContextPrompt: (request: ContextRequest) => Promise<OcrResult>;
  writeClipboardText: (text: string) => Promise<void>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (input: SaveSettingsInput) => Promise<AppSettings>;
  listHistory: () => Promise<HistoryItem[]>;
  deleteHistoryItem: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  onCapturedImage: (listener: (image: CapturedImage) => void) => () => void;
  onOcrStatus: (listener: (status: OcrStatusEvent) => void) => () => void;
  onSnipInit: (listener: (payload: SnipPayload) => void) => () => void;
  getSnipPayload: () => Promise<SnipPayload | null>;
  submitSnipRect: (rect: CropRect) => void;
  cancelSnip: () => void;
  getWindowState: () => Promise<WindowState>;
  setWindowMode: (mode: WindowMode, expanded?: boolean) => Promise<WindowState>;
  setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<WindowState>;
  onWindowStateChange: (listener: (state: WindowState) => void) => () => void;
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;
}
