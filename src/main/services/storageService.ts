import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppSettings,
  GeminiModel,
  HistoryItem,
  OcrMode,
  SaveSettingsInput
} from '../../shared/types';

export interface CryptoAdapter {
  isAvailable(): boolean;
  encrypt(plain: string): string;
  decrypt(cipher: string): string;
}

interface StoredConfig {
  encryptedApiKey?: string;
  plainApiKeyFallback?: string;
  defaultModel: GeminiModel;
  defaultMode: OcrMode;
  customPrompt: string;
  autoCopyToClipboard: boolean;
  autoRunOnCapture: boolean;
  hideFromScreenCapture: boolean;
  hideFromTaskbar: boolean;
  shortcut: string;
}

const MAX_HISTORY_ITEMS = 50;

const DEFAULT_CONFIG: StoredConfig = {
  defaultModel: 'gemini-3.8-flash',
  defaultMode: 'plain',
  customPrompt: '',
  autoCopyToClipboard: false,
  autoRunOnCapture: false,
  hideFromScreenCapture: true,
  hideFromTaskbar: true,
  shortcut: 'CommandOrControl+Alt+O'
};

function normalizeSavedModel(model: unknown): GeminiModel {
  if (model === 'gemini-3.1-pro' || model === 'gemini-2.5-pro') {
    return 'gemini-3.1-pro';
  }
  return 'gemini-3.8-flash';
}

/**
 * Persists application settings (including encrypted API key) and OCR history
 * in JSON files under the provided directory.
 */
export class StorageService {
  private readonly configPath: string;
  private readonly historyPath: string;

  constructor(
    private readonly baseDir: string,
    private readonly cryptoAdapter?: CryptoAdapter
  ) {
    fs.mkdirSync(this.baseDir, { recursive: true });
    this.configPath = path.join(this.baseDir, 'config.json');
    this.historyPath = path.join(this.baseDir, 'history.json');
  }

  private readConfig(): StoredConfig {
    if (!fs.existsSync(this.configPath)) {
      return { ...DEFAULT_CONFIG };
    }
    try {
      const raw = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredConfig> & { defaultModel?: unknown };
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        defaultModel: normalizeSavedModel(parsed.defaultModel)
      };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  private writeConfig(config: StoredConfig): void {
    fs.mkdirSync(this.baseDir, { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf8');
  }

  private getStoredApiKey(config: StoredConfig): string | null {
    if (config.encryptedApiKey && this.cryptoAdapter?.isAvailable()) {
      try {
        const decrypted = this.cryptoAdapter.decrypt(config.encryptedApiKey).trim();
        if (decrypted) return decrypted;
      } catch {
        // Ignore corrupted cipher text and fall through.
      }
    }
    if (config.plainApiKeyFallback?.trim()) {
      return config.plainApiKeyFallback.trim();
    }
    return null;
  }

  /**
   * Resolves the effective Gemini API key: stored user key first, then env var.
   */
  resolveApiKey(): { apiKey: string | null; source: AppSettings['apiKeySource'] } {
    const config = this.readConfig();
    const stored = this.getStoredApiKey(config);
    if (stored) {
      return { apiKey: stored, source: 'stored' };
    }
    const envKey = process.env.GEMINI_API_KEY?.trim();
    if (envKey) {
      return { apiKey: envKey, source: 'env' };
    }
    return { apiKey: null, source: 'none' };
  }

  getSettings(): AppSettings {
    const config = this.readConfig();
    const { apiKey, source } = this.resolveApiKey();
    return {
      hasApiKey: Boolean(apiKey),
      apiKeySource: source,
      defaultModel: config.defaultModel,
      defaultMode: config.defaultMode,
      customPrompt: config.customPrompt ?? '',
      autoCopyToClipboard: config.autoCopyToClipboard,
      autoRunOnCapture: Boolean(config.autoRunOnCapture),
      hideFromScreenCapture: config.hideFromScreenCapture !== false,
      hideFromTaskbar: config.hideFromTaskbar !== false,
      shortcut: config.shortcut
    };
  }

  saveSettings(input: SaveSettingsInput): AppSettings {
    const config = this.readConfig();

    if (input.clearApiKey) {
      delete config.encryptedApiKey;
      delete config.plainApiKeyFallback;
    } else if (typeof input.apiKey === 'string') {
      const trimmed = input.apiKey.trim();
      if (trimmed) {
        if (this.cryptoAdapter?.isAvailable()) {
          config.encryptedApiKey = this.cryptoAdapter.encrypt(trimmed);
          delete config.plainApiKeyFallback;
        } else {
          config.plainApiKeyFallback = trimmed;
          delete config.encryptedApiKey;
        }
      }
    }

    if (input.defaultModel) {
      config.defaultModel = input.defaultModel;
    }
    if (input.defaultMode) {
      config.defaultMode = input.defaultMode;
    }
    if (typeof input.customPrompt === 'string') {
      config.customPrompt = input.customPrompt;
    }
    if (typeof input.autoCopyToClipboard === 'boolean') {
      config.autoCopyToClipboard = input.autoCopyToClipboard;
    }
    if (typeof input.autoRunOnCapture === 'boolean') {
      config.autoRunOnCapture = input.autoRunOnCapture;
    }
    if (typeof input.hideFromScreenCapture === 'boolean') {
      config.hideFromScreenCapture = input.hideFromScreenCapture;
    }
    if (typeof input.hideFromTaskbar === 'boolean') {
      config.hideFromTaskbar = input.hideFromTaskbar;
    }
    if (typeof input.shortcut === 'string' && input.shortcut.trim()) {
      config.shortcut = input.shortcut.trim();
    }

    this.writeConfig(config);
    return this.getSettings();
  }

  listHistory(): HistoryItem[] {
    if (!fs.existsSync(this.historyPath)) {
      return [];
    }
    try {
      const raw = fs.readFileSync(this.historyPath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as HistoryItem[]) : [];
    } catch {
      return [];
    }
  }

  private writeHistory(items: HistoryItem[]): void {
    fs.mkdirSync(this.baseDir, { recursive: true });
    fs.writeFileSync(this.historyPath, JSON.stringify(items, null, 2), 'utf8');
  }

  addHistoryItem(
    entry: Omit<HistoryItem, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): HistoryItem {
    const item: HistoryItem = {
      id: entry.id ?? crypto.randomUUID(),
      createdAt: entry.createdAt ?? new Date().toISOString(),
      mode: entry.mode,
      model: entry.model,
      source: entry.source,
      text: entry.text,
      customPrompt: entry.customPrompt,
      thumbnailDataUrl: entry.thumbnailDataUrl
    };
    const next = [item, ...this.listHistory()].slice(0, MAX_HISTORY_ITEMS);
    this.writeHistory(next);
    return item;
  }

  deleteHistoryItem(id: string): void {
    const filtered = this.listHistory().filter((item) => item.id !== id);
    this.writeHistory(filtered);
  }

  clearHistory(): void {
    this.writeHistory([]);
  }
}

export function createElectronCryptoAdapter(safeStorage: {
  isEncryptionAvailable: () => boolean;
  encryptString: (plainText: string) => Buffer;
  decryptString: (encrypted: Buffer) => string;
}): CryptoAdapter {
  return {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (plain: string) => safeStorage.encryptString(plain).toString('base64'),
    decrypt: (cipher: string) => safeStorage.decryptString(Buffer.from(cipher, 'base64'))
  };
}
