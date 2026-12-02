export interface PromptPreset {
  label: string;
  prompt: string;
}

export const QUICK_PROMPT_PRESETS: readonly PromptPreset[] = [
  {
    label: 'Resumir',
    prompt: 'Resume el contenido principal de la imagen en español de forma clara y concisa.'
  },
  {
    label: 'Traducir al español',
    prompt: 'Traduce todo el texto visible en la imagen al español natural manteniendo la estructura.'
  },
  {
    label: 'Explicar paso a paso',
    prompt: 'Explica paso a paso lo que aparece en la imagen en un lenguaje sencillo y claro.'
  },
  {
    label: 'Lista de puntos',
    prompt: 'Extrae las ideas y datos clave de la imagen en una lista ordenada con viñetas.'
  }
];

export const CONTEXT_SYNTHESIS_PROMPT =
  'Consolida todos los fragmentos acumulados en un único contexto limpio, coherente y bien estructurado en español, eliminando duplicados pero conservando todos los datos técnicos, nombres, cifras y hechos relevantes.';

export const QUICK_CONTEXT_PRESETS: readonly PromptPreset[] = [
  {
    label: 'Generar contexto',
    prompt: CONTEXT_SYNTHESIS_PROMPT
  },
  {
    label: 'Resumir todo',
    prompt: 'Resume en español el contenido completo del contexto acumulado de forma clara y concisa.'
  },
  {
    label: 'Puntos clave',
    prompt: 'Extrae una lista ordenada con los puntos clave, acuerdos, preguntas o datos importantes del contexto.'
  },
  {
    label: 'Responder / Resolver',
    prompt: 'Con base en todo el contexto acumulado, responde de forma directa, clara y fundamentada a las preguntas o problemas planteados.'
  }
];
