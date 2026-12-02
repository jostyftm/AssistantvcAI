import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  StorageService,
  type CryptoAdapter
} from '../src/main/services/storageService';

const mockCrypto: CryptoAdapter = {
  isAvailable: () => true,
  encrypt: (plain: string) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
  decrypt: (cipher: string) => {
    const decoded = Buffer.from(cipher, 'base64').toString('utf8');
    return decoded.replace(/^enc:/, '');
  }
};

describe('StorageService', () => {
  let tempDir: string;
  let originalEnvKey: string | undefined;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-ocr-test-'));
    originalEnvKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalEnvKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalEnvKey;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('persists settings, encrypts API key, and falls back to env var when cleared', () => {
    process.env.GEMINI_API_KEY = 'env-key-123';
    const storage = new StorageService(tempDir, mockCrypto);

    expect(storage.getSettings().shortcut).toBe('CommandOrControl+Alt+O');
    expect(storage.getSettings().autoRunOnCapture).toBe(false);
    expect(storage.getSettings().hideFromScreenCapture).toBe(true);
    expect(storage.getSettings().hideFromTaskbar).toBe(true);
    expect(storage.getSettings().apiKeySource).toBe('env');
    expect(storage.resolveApiKey()).toEqual({ apiKey: 'env-key-123', source: 'env' });

    const saved = storage.saveSettings({
      apiKey: 'user-secret-key',
      defaultModel: 'gemini-3.1-pro',
      defaultMode: 'custom',
      customPrompt: 'Extrae tareas pendientes como lista.',
      autoCopyToClipboard: true,
      autoRunOnCapture: true,
      hideFromScreenCapture: false,
      hideFromTaskbar: false,
      shortcut: 'Alt+Shift+O'
    });

    expect(saved).toEqual({
      hasApiKey: true,
      apiKeySource: 'stored',
      defaultModel: 'gemini-3.1-pro',
      defaultMode: 'custom',
      customPrompt: 'Extrae tareas pendientes como lista.',
      autoCopyToClipboard: true,
      autoRunOnCapture: true,
      hideFromScreenCapture: false,
      hideFromTaskbar: false,
      shortcut: 'Alt+Shift+O'
    });

    const rawConfig = fs.readFileSync(path.join(tempDir, 'config.json'), 'utf8');
    expect(rawConfig).not.toContain('user-secret-key');

    const reloaded = new StorageService(tempDir, mockCrypto);
    expect(reloaded.getSettings().hideFromScreenCapture).toBe(false);
    expect(reloaded.getSettings().hideFromTaskbar).toBe(false);
    expect(reloaded.resolveApiKey()).toEqual({
      apiKey: 'user-secret-key',
      source: 'stored'
    });

    const afterClear = reloaded.saveSettings({ clearApiKey: true });
    expect(afterClear.apiKeySource).toBe('env');
  });

  it('manages history CRUD and caps history at 50 items', () => {
    const storage = new StorageService(tempDir, mockCrypto);

    for (let i = 1; i <= 55; i += 1) {
      storage.addHistoryItem({
        mode: 'plain',
        model: 'gemini-3.8-flash',
        source: 'snip',
        text: `Entrada #${i}`
      });
    }

    const items = storage.listHistory();
    expect(items).toHaveLength(50);
    expect(items[0].text).toBe('Entrada #55');
    expect(items[49].text).toBe('Entrada #6');

    storage.deleteHistoryItem(items[0].id);
    expect(storage.listHistory()).toHaveLength(49);

    storage.clearHistory();
    expect(storage.listHistory()).toEqual([]);
  });

  it('migrates legacy gemini-2.5 models in config.json to gemini-3.8-flash / 3.1-pro', () => {
    fs.writeFileSync(
      path.join(tempDir, 'config.json'),
      JSON.stringify({ defaultModel: 'gemini-2.5-flash' }),
      'utf8'
    );
    const storageFlash = new StorageService(tempDir, mockCrypto);
    expect(storageFlash.getSettings().defaultModel).toBe('gemini-3.8-flash');
    expect(storageFlash.getSettings().hideFromScreenCapture).toBe(true);
    expect(storageFlash.getSettings().hideFromTaskbar).toBe(true);

    fs.writeFileSync(
      path.join(tempDir, 'config.json'),
      JSON.stringify({ defaultModel: 'gemini-2.5-pro' }),
      'utf8'
    );
    const storagePro = new StorageService(tempDir, mockCrypto);
    expect(storagePro.getSettings().defaultModel).toBe('gemini-3.1-pro');
  });
});
