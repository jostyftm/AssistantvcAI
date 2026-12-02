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
