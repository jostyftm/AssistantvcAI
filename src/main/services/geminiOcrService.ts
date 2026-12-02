import type {
  ContextRequest,
  GeminiModel,
  OcrMode,
  OcrRequest,
  OcrResult
} from '../../shared/types';
import { buildContextPrompt, buildOcrPrompt, parseDataUrl } from '../utils/ocrPrompts';

export interface GeminiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: Array<{
        role: string;
        parts: Array<
          | { inlineData: { mimeType: string; data: string } }
          | { text: string }
        >;
      }>;
    }): Promise<{ text?: string }>;
  };
}

export type GeminiClientFactory = (apiKey: string) => Promise<GeminiClientLike> | GeminiClientLike;

export interface RetryInfo {
  attempt: number;
  maxAttempts: number;
  delayMs: number;
  reason: string;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitterRatio?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (info: RetryInfo) => void;
}

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_BASE_DELAY_MS = 1000;
const DEFAULT_MAX_DELAY_MS = 16000;
const DEFAULT_JITTER_RATIO = 0.15;

const NON_RETRYABLE_STATUS_CODES = new Set([400, 401, 403, 404]);
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

const NON_RETRYABLE_PATTERNS = [
  '400',
  '401',
  '403',
  '404',
  'api key not valid',
  'permission_denied',
  'not_found',
  'no longer available',
  'invalid_argument',
  'formato de imagen inválido',
  'prompt personalizado',
  'contexto está vacío',
  'instrucción para procesar'
];

const RETRYABLE_PATTERNS = [
  '503',
  '500',
  '502',
  '504',
  '429',
  '408',
  'unavailable',
  'overloaded',
  'high demand',
  'service unavailable',
  'internal',
  'bad gateway',
  'deadline_exceeded',
  'resource_exhausted',
  'rate limit',
  'quota',
  'timeout',
  'etimedout',
  'econnreset',
  'econnrefused',
  'enotfound',
  'fetch failed',
  'network',
  'socket'
];

const importGoogleGenAi = new Function('return import("@google/genai")') as () => Promise<{
  GoogleGenAI: new (opts: { apiKey: string }) => GeminiClientLike;
}>;

async function defaultClientFactory(apiKey: string): Promise<GeminiClientLike> {
  const { GoogleGenAI } = await importGoogleGenAi();
  return new GoogleGenAI({ apiKey });
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeModelId(model: string): GeminiModel {
  if (model === 'gemini-3.1-pro' || model === 'gemini-2.5-pro') {
    return 'gemini-3.1-pro';
  }
  return 'gemini-3.8-flash';
}

function extractNumericStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const candidate = error as { status?: unknown; code?: unknown };
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.code === 'number') return candidate.code;
  return undefined;
}

/**
 * Determines whether an API/network failure is transient (e.g. HTTP 503, 429,
 * 5xx, or connection errors) and eligible for exponential backoff retry.
 */
export function isRetryableGeminiError(error: unknown): boolean {
  const status = extractNumericStatus(error);
  if (status !== undefined) {
    if (NON_RETRYABLE_STATUS_CODES.has(status)) return false;
    if (RETRYABLE_STATUS_CODES.has(status)) return true;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (NON_RETRYABLE_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return false;
  }

  return RETRYABLE_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Calculates capped exponential backoff delay in milliseconds for a given failed
 * attempt (1-based), optionally adding positive jitter.
 */
export function computeBackoffDelayMs(
  failedAttempt: number,
  baseDelayMs = DEFAULT_BASE_DELAY_MS,
  maxDelayMs = DEFAULT_MAX_DELAY_MS,
  jitterRatio = DEFAULT_JITTER_RATIO,
  randomFn: () => number = Math.random
): number {
  const exponent = Math.max(0, failedAttempt - 1);
  const exponential = Math.min(maxDelayMs, Math.round(baseDelayMs * 2 ** exponent));
  const jitter =
    jitterRatio > 0 ? Math.round(exponential * jitterRatio * randomFn()) : 0;
  return Math.min(maxDelayMs, exponential + Math.max(0, jitter));
}

function summarizeRetryReason(error: unknown): string {
  const status = extractNumericStatus(error);
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (status === 503 || lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return 'HTTP 503';
  }
  if (status === 429 || lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return 'HTTP 429';
  }
  if (status !== undefined && status >= 500) {
    return `HTTP ${status}`;
  }
  if (lower.includes('timeout') || lower.includes('etimedout')) {
    return 'Timeout';
  }
  if (lower.includes('network') || lower.includes('fetch failed') || lower.includes('econn')) {
    return 'Red';
  }
  return 'Temporal';
}

function mapGeminiError(error: unknown, attempts = 1): Error {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();
  const status = extractNumericStatus(error);
  const suffix = attempts > 1 ? ` (tras ${attempts} intentos)` : '';

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return new Error('La API Key de Gemini es inválida o no tiene permisos. Verifica tu clave en Ajustes.');
  }
  if (
    status === 404 ||
    lower.includes('404') ||
    lower.includes('not_found') ||
    lower.includes('no longer available')
  ) {
    return new Error('El modelo de Gemini seleccionado ya no está disponible. Elige gemini-3.8-flash o gemini-3.1-pro.');
  }
  if (
    status === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand')
  ) {
    return new Error(`El servicio de Gemini está temporalmente saturado (HTTP 503)${suffix}. Intenta nuevamente en unos segundos.`);
  }
  if (
    status === 429 ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted')
  ) {
    return new Error(`Se alcanzó el límite de cuota de la API de Gemini${suffix}. Intenta nuevamente en unos segundos.`);
  }
  if (
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    return new Error(`No se pudo conectar con la API de Gemini${suffix}. Revisa tu conexión a internet.`);
  }

  return new Error(`Error al procesar OCR con Gemini${suffix}: ${rawMessage}`);
}

export class GeminiOcrService {
  constructor(
    private readonly clientFactory: GeminiClientFactory = defaultClientFactory,
    private readonly defaultRetryOptions: RetryOptions = {}
  ) {}

  /**
   * Sends a captured image to Gemini multimodal API and extracts its text,
   * retrying transient errors (including HTTP 503) with exponential backoff.
   */
  async extractTextFromImage(
    apiKey: string,
    request: OcrRequest,
    retryOverrides: RetryOptions = {}
  ): Promise<OcrResult> {
    const { mimeType, base64 } = parseDataUrl(request.dataUrl);
    const effectiveMime = request.mimeType || mimeType;
    const prompt = buildOcrPrompt(request.mode, request.customPrompt, request.contextText);

    return this.generateWithRetry(
      apiKey,
      request.model,
      [
        {
          inlineData: {
            mimeType: effectiveMime,
            data: base64
          }
        },
        {
          text: prompt
        }
      ],
      request.mode,
      retryOverrides
    );
  }

  /**
   * Processes accumulated context text with a user instruction via Gemini,
   * reusing the same retry/backoff policy.
   */
  async processContext(
    apiKey: string,
    request: ContextRequest,
    retryOverrides: RetryOptions = {}
  ): Promise<OcrResult> {
    const prompt = buildContextPrompt(request.contextText, request.instruction);
    return this.generateWithRetry(
      apiKey,
      request.model,
      [{ text: prompt }],
      'custom',
      retryOverrides
    );
  }

  private async generateWithRetry(
    apiKey: string,
    model: GeminiModel,
    parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    >,
    mode: OcrMode,
    retryOverrides: RetryOptions = {}
  ): Promise<OcrResult> {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      throw new Error('Falta configurar la API Key de Gemini. Ábrela en Ajustes o define GEMINI_API_KEY.');
    }

    const effectiveModel = normalizeModelId(model);
    const startedAt = Date.now();

    const options = { ...this.defaultRetryOptions, ...retryOverrides };
    const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
    const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
    const jitterRatio = options.jitterRatio ?? DEFAULT_JITTER_RATIO;
    const sleep = options.sleep ?? defaultSleep;

    const client = await this.clientFactory(trimmedKey);

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await client.models.generateContent({
          model: effectiveModel,
          contents: [
            {
              role: 'user',
              parts
            }
          ]
        });

        const extracted = (response.text ?? '').trim();
        return {
          text: extracted,
          mode,
          model: effectiveModel,
          durationMs: Date.now() - startedAt,
          attempts: attempt
        };
      } catch (error) {
        if (attempt < maxAttempts && isRetryableGeminiError(error)) {
          const delayMs = computeBackoffDelayMs(
            attempt,
            baseDelayMs,
            maxDelayMs,
            jitterRatio
          );
          options.onRetry?.({
            attempt,
            maxAttempts,
            delayMs,
            reason: summarizeRetryReason(error)
          });
          await sleep(delayMs);
          continue;
        }
        throw mapGeminiError(error, attempt);
      }
    }

    throw new Error('Error inesperado al procesar la solicitud con Gemini.');
  }
}
