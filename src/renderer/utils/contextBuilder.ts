/**
 * Appends extracted text from a screenshot (or manual note) onto the accumulated
 * context buffer with an optional capture header and clear separator.
 */
export function appendTextToContext(
  currentContext: string,
  newText: string,
  captureNumber?: number
): string {
  const trimmedNew = newText.trim();
  if (!trimmedNew) {
    return currentContext;
  }

  const block =
    captureNumber && captureNumber > 0
      ? `[Captura #${captureNumber}]\n${trimmedNew}`
      : trimmedNew;

  const trimmedCurrent = currentContext.trim();
  if (!trimmedCurrent) {
    return block;
  }

  return `${trimmedCurrent}\n\n---\n\n${block}`;
}
