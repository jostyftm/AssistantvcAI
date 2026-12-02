import { describe, expect, it, vi } from 'vitest';
import {
  computeBackoffDelayMs,
  GeminiOcrService
} from '../src/main/services/geminiOcrService';
import { buildContextPrompt, buildOcrPrompt, parseDataUrl } from '../src/main/utils/ocrPrompts';

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

describe('ocrPrompts', () => {
  it('builds distinct prompts for plain, markdown, table, and custom modes', () => {
    const plain = buildOcrPrompt('plain');
    const markdown = buildOcrPrompt('markdown');
    const table = buildOcrPrompt('table');
    const custom = buildOcrPrompt('custom', '  Resume en 3 puntos  ');

    expect(plain).toContain('OCR exacto');
    expect(markdown).toContain('Markdown');
    expect(table).toContain('tablas');
    expect(custom).toBe('Resume en 3 puntos');
    expect(new Set([plain, markdown, table, custom]).size).toBe(4);
    expect(() => buildOcrPrompt('custom', '   ')).toThrow(/prompt personalizado/);

    const withContext = buildOcrPrompt('plain', undefined, '  Tabla de clientes previa  ');
    expect(withContext).toContain('Contexto acumulado previamente');
    expect(withContext).toContain('Tabla de clientes previa');
    expect(withContext).toContain(plain);

    const contextOnly = buildContextPrompt('Captura 1\nCaptura 2', 'Resume todo');
    expect(contextOnly).toContain('Captura 1\nCaptura 2');
    expect(contextOnly).toContain('Resume todo');
    expect(() => buildContextPrompt('   ', 'Resume')).toThrow(/contexto está vacío/);
    expect(() => buildContextPrompt('Algo', '   ')).toThrow(/instrucción/);
  });

  it('parses base64 data URLs and rejects invalid ones', () => {
    expect(parseDataUrl(SAMPLE_PNG_DATA_URL)).toEqual({
      mimeType: 'image/png',
      base64:
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
    });

    expect(() => parseDataUrl('not-a-data-url')).toThrow(/Formato de imagen inválido/);
  });
});

describe('GeminiOcrService', () => {
  it('sends inlineData and mode prompt to Gemini client and returns extracted text', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: '  Hola mundo OCR  '
    });
    const service = new GeminiOcrService(() => ({
      models: { generateContent }
    }));

    const result = await service.extractTextFromImage('AIza-test-key', {
      dataUrl: SAMPLE_PNG_DATA_URL,
      mimeType: 'image/png',
      mode: 'markdown',
      model: 'gemini-3.8-flash'
    });

    expect(generateContent).toHaveBeenCalledTimes(1);
    const callArg = generateContent.mock.calls[0][0];
    expect(callArg.model).toBe('gemini-3.8-flash');
    expect(callArg.contents[0].parts[0]).toEqual({
      inlineData: {
        mimeType: 'image/png',
        data:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
      }
    });
    expect(callArg.contents[0].parts[1]).toEqual({
      text: buildOcrPrompt('markdown')
    });

    expect(result.text).toBe('Hola mundo OCR');
    expect(result.mode).toBe('markdown');
    expect(result.model).toBe('gemini-3.8-flash');
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('sends customPrompt verbatim when mode is custom', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: 'Resumen generado'
    });
    const service = new GeminiOcrService(() => ({
      models: { generateContent }
    }));

    const result = await service.extractTextFromImage('AIza-test-key', {
      dataUrl: SAMPLE_PNG_DATA_URL,
      mimeType: 'image/png',
      mode: 'custom',
      model: 'gemini-3.8-flash',
      customPrompt: 'Explica el diagrama paso a paso en español.'
    });

    const callArg = generateContent.mock.calls[0][0];
    expect(callArg.contents[0].parts[1]).toEqual({
      text: 'Explica el diagrama paso a paso en español.'
    });
    expect(result.text).toBe('Resumen generado');
    expect(result.mode).toBe('custom');
  });

  it('throws a clear error when API key is missing', async () => {
    const service = new GeminiOcrService();
    await expect(
      service.extractTextFromImage('   ', {
        dataUrl: SAMPLE_PNG_DATA_URL,
        mimeType: 'image/png',
        mode: 'plain',
        model: 'gemini-3.8-flash'
      })
    ).rejects.toThrow(/Falta configurar la API Key/);
  });

  it('maps 401/403, 404, and 429 API errors to readable Spanish messages without retrying auth/model errors', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const authGenerate = vi.fn().mockRejectedValue(new Error('403 API key not valid'));
    const authFailService = new GeminiOcrService(
      () => ({
        models: {
          generateContent: authGenerate
        }
      }),
      { sleep, jitterRatio: 0 }
    );

    await expect(
      authFailService.extractTextFromImage('bad-key', {
        dataUrl: SAMPLE_PNG_DATA_URL,
        mimeType: 'image/png',
        mode: 'plain',
        model: 'gemini-3.8-flash'
      })
    ).rejects.toThrow(/API Key de Gemini es inválida/);
    expect(authGenerate).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();

    const deprecatedGenerate = vi
      .fn()
      .mockRejectedValue(new Error('404 NOT_FOUND: model is no longer available'));
    const deprecatedModelService = new GeminiOcrService(
      () => ({
        models: {
          generateContent: deprecatedGenerate
        }
      }),
      { sleep, jitterRatio: 0 }
    );

    await expect(
      deprecatedModelService.extractTextFromImage('valid-key', {
        dataUrl: SAMPLE_PNG_DATA_URL,
        mimeType: 'image/png',
        mode: 'plain',
        model: 'gemini-3.8-flash'
      })
    ).rejects.toThrow(/ya no está disponible/);
    expect(deprecatedGenerate).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();

    const quotaFailService = new GeminiOcrService(
      () => ({
        models: {
          generateContent: vi.fn().mockRejectedValue(new Error('429 RESOURCE_EXHAUSTED'))
        }
      }),
      { sleep, jitterRatio: 0, maxAttempts: 1 }
    );

    await expect(
      quotaFailService.extractTextFromImage('valid-key', {
        dataUrl: SAMPLE_PNG_DATA_URL,
        mimeType: 'image/png',
        mode: 'plain',
        model: 'gemini-3.8-flash'
      })
    ).rejects.toThrow(/límite de cuota/);
  });

  it('computes exponential backoff sequence cleanly', () => {
    expect(computeBackoffDelayMs(1, 1000, 16000, 0)).toBe(1000);
    expect(computeBackoffDelayMs(2, 1000, 16000, 0)).toBe(2000);
    expect(computeBackoffDelayMs(3, 1000, 16000, 0)).toBe(4000);
    expect(computeBackoffDelayMs(4, 1000, 16000, 0)).toBe(8000);
  });

  it('retries transient HTTP 503 errors with exponential backoff and succeeds when recovered', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const onRetry = vi.fn();
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockRejectedValueOnce(Object.assign(new Error('Model overloaded'), { status: 503 }))
      .mockResolvedValueOnce({ text: 'Recuperado con éxito' });

    const service = new GeminiOcrService(
      () => ({ models: { generateContent } }),
      { sleep, jitterRatio: 0, baseDelayMs: 1000, maxAttempts: 5 }
    );

    const result = await service.extractTextFromImage(
      'valid-key',
      {
        dataUrl: SAMPLE_PNG_DATA_URL,
        mimeType: 'image/png',
        mode: 'plain',
        model: 'gemini-3.8-flash'
      },
      { onRetry }
    );

    expect(result.text).toBe('Recuperado con éxito');
    expect(result.attempts).toBe(3);
    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000]);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it('stops after a maximum of 5 attempts on persistent HTTP 503 errors', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const generateContent = vi
      .fn()
      .mockRejectedValue(new Error('503 UNAVAILABLE: high demand'));

    const service = new GeminiOcrService(
      () => ({ models: { generateContent } }),
      { sleep, jitterRatio: 0, baseDelayMs: 1000, maxAttempts: 5 }
    );

    await expect(
      service.extractTextFromImage('valid-key', {
        dataUrl: SAMPLE_PNG_DATA_URL,
        mimeType: 'image/png',
        mode: 'plain',
        model: 'gemini-3.8-flash'
      })
    ).rejects.toThrow(/HTTP 503.*5 intentos/);

    expect(generateContent).toHaveBeenCalledTimes(5);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000, 4000, 8000]);
  });

  it('includes accumulated contextText when extracting an image and processes text-only context requests', async () => {
    const generateContent = vi
      .fn()
      .mockResolvedValueOnce({ text: 'Respuesta contextualizada' })
      .mockResolvedValueOnce({ text: 'Contexto consolidado' });

    const service = new GeminiOcrService(() => ({ models: { generateContent } }));

    const imageResult = await service.extractTextFromImage('valid-key', {
      dataUrl: SAMPLE_PNG_DATA_URL,
      mimeType: 'image/png',
      mode: 'custom',
      model: 'gemini-3.8-flash',
      customPrompt: 'Responde la pregunta de la captura',
      contextText: '[Captura #1]\nDefinición previa de arquitectura'
    });

    expect(imageResult.text).toBe('Respuesta contextualizada');
    const firstCallParts = generateContent.mock.calls[0][0].contents[0].parts;
    expect(firstCallParts).toHaveLength(2);
    expect(firstCallParts[1].text).toContain('Definición previa de arquitectura');
    expect(firstCallParts[1].text).toContain('Responde la pregunta de la captura');

    const contextResult = await service.processContext('valid-key', {
      contextText: '[Captura #1]\nA\n\n---\n\n[Captura #2]\nB',
      instruction: 'Genera un resumen unificado',
      model: 'gemini-3.1-pro'
    });

    expect(contextResult.text).toBe('Contexto consolidado');
    expect(contextResult.model).toBe('gemini-3.1-pro');
    expect(contextResult.mode).toBe('custom');
    const secondCallParts = generateContent.mock.calls[1][0].contents[0].parts;
    expect(secondCallParts).toHaveLength(1);
    expect(secondCallParts[0].text).toContain('[Captura #1]');
    expect(secondCallParts[0].text).toContain('Genera un resumen unificado');
  });

  it('retries transient 503 errors on processContext without retrying empty context validation', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockResolvedValueOnce({ text: 'Listo tras reintento' });

    const service = new GeminiOcrService(
      () => ({ models: { generateContent } }),
      { sleep, jitterRatio: 0, baseDelayMs: 500, maxAttempts: 5 }
    );

    await expect(
      service.processContext('valid-key', {
        contextText: '   ',
        instruction: 'Resume',
        model: 'gemini-3.8-flash'
      })
    ).rejects.toThrow(/contexto está vacío/);
    expect(generateContent).not.toHaveBeenCalled();

    const recovered = await service.processContext('valid-key', {
      contextText: 'Texto acumulado',
      instruction: 'Resume',
      model: 'gemini-3.8-flash'
    });

    expect(recovered.text).toBe('Listo tras reintento');
    expect(recovered.attempts).toBe(2);
    expect(sleep).toHaveBeenCalledTimes(1);
  });
});
