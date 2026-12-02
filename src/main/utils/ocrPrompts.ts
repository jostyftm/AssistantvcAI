import type { OcrMode } from '../../shared/types';

const OCR_PROMPTS: Record<Exclude<OcrMode, 'custom'>, string> = {
  plain: [
    'Realiza OCR exacto sobre la imagen.',
    'Transcribe todo el texto visible fielmente en el idioma original, respetando saltos de línea y párrafos.',
    'Devuelve únicamente el texto extraído, sin explicaciones, encabezados adicionales ni bloques de código envolventes.'
  ].join(' '),
  markdown: [
    'Realiza OCR sobre la imagen y formatea el resultado en Markdown limpio.',
    'Conserva encabezados, listas, énfasis, fórmulas o bloques de código cuando correspondan al contenido original.',
    'No inventes contenido ni añadas comentarios fuera de la transcripción.'
  ].join(' '),
  table: [
    'Realiza OCR enfocado en extraer datos tabulares de la imagen.',
    'Si hay una o más tablas, represéntalas fielmente como tablas Markdown válidas conservando columnas, filas y encabezados.',
    'Si no existe una estructura tabular clara, extrae los pares clave-valor o el texto estructurado en formato tabular o lista ordenada sin comentarios adicionales.'
  ].join(' ')
};

/**
 * Returns the specialized OCR instruction prompt for a given output mode,
 * optionally prefixed with accumulated user context.
 */
export function buildOcrPrompt(
  mode: OcrMode,
  customPrompt?: string,
  contextText?: string
): string {
  let basePrompt: string;
  if (mode === 'custom') {
    const trimmed = (customPrompt ?? '').trim();
    if (!trimmed) {
      throw new Error(
        'Escribe un prompt personalizado o configúralo en Ajustes antes de ejecutar.'
      );
    }
    basePrompt = trimmed;
  } else {
    basePrompt = OCR_PROMPTS[mode];
  }

  const trimmedContext = (contextText ?? '').trim();
  if (!trimmedContext) {
    return basePrompt;
  }

  return [
    'Contexto acumulado previamente (de capturas de pantalla y notas del usuario):',
    '"""',
    trimmedContext,
    '"""',
    '',
    'Usa el contexto anterior como referencia para procesar la nueva imagen.',
    basePrompt
  ].join('\n');
}

/**
 * Builds a text-only Gemini prompt from accumulated context and a user instruction.
 */
export function buildContextPrompt(contextText: string, instruction: string): string {
  const trimmedContext = contextText.trim();
  if (!trimmedContext) {
    throw new Error('El contexto está vacío. Agrega texto o capturas antes de procesar.');
  }

  const trimmedInstruction = instruction.trim();
  if (!trimmedInstruction) {
    throw new Error('Escribe una instrucción para procesar el contexto.');
  }

  return [
    'Contexto acumulado:',
    '"""',
    trimmedContext,
    '"""',
    '',
    'Instrucción:',
    trimmedInstruction
  ].join('\n');
}

/**
 * Extracts MIME type and raw base64 payload from a data URL.
 */
export function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl.trim());
  if (!match || !match[2]) {
    throw new Error('Formato de imagen inválido: se esperaba un Data URL en base64.');
  }
  return {
    mimeType: match[1].toLowerCase(),
    base64: match[2].trim()
  };
}
