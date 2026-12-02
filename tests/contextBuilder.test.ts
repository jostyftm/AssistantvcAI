import { describe, expect, it } from 'vitest';
import { appendTextToContext } from '../src/renderer/utils/contextBuilder';

describe('appendTextToContext', () => {
  it('starts a new context block with capture numbering when empty', () => {
    expect(appendTextToContext('', '  Primer texto de captura  ', 1)).toBe(
      '[Captura #1]\nPrimer texto de captura'
    );
  });

  it('appends subsequent blocks separated by dividers', () => {
    const first = appendTextToContext('', 'Parte A', 1);
    const second = appendTextToContext(first, 'Parte B', 2);

    expect(second).toBe('[Captura #1]\nParte A\n\n---\n\n[Captura #2]\nParte B');
  });

  it('supports appending without capture numbers and ignores blank text', () => {
    const manual = appendTextToContext('Nota inicial', 'Nota extra');
    expect(manual).toBe('Nota inicial\n\n---\n\nNota extra');
    expect(appendTextToContext(manual, '   \n\t  ', 3)).toBe(manual);
  });
});
