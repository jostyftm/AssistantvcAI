import { describe, expect, it } from 'vitest';
import { computeScaledCropRect, normalizeRect } from '../src/main/utils/cropMath';

describe('cropMath', () => {
  it('normalizes negative drag dimensions regardless of drag direction', () => {
    expect(normalizeRect({ x: 300, y: 200, width: -120, height: -80 })).toEqual({
      x: 180,
      y: 120,
      width: 120,
      height: 80
    });

    expect(normalizeRect({ x: 20, y: 10, width: -50, height: 40 })).toEqual({
      x: 0,
      y: 10,
      width: 50,
      height: 40
    });
  });

  it.each([1.0, 1.25, 1.5, 2.0])(
    'scales logical rect accurately for scaleFactor=%s',
    (scaleFactor) => {
      const result = computeScaledCropRect(
        { x: 100, y: 80, width: 200, height: 120 },
        scaleFactor,
        3840,
        2160
      );

      expect(result).toEqual({
        x: Math.round(100 * scaleFactor),
        y: Math.round(80 * scaleFactor),
        width: Math.round(300 * scaleFactor) - Math.round(100 * scaleFactor),
        height: Math.round(200 * scaleFactor) - Math.round(80 * scaleFactor)
      });
    }
  );

  it('clamps scaled coordinates within image boundaries', () => {
    const result = computeScaledCropRect(
      { x: 900, y: 700, width: 400, height: 300 },
      1.5,
      1500,
      1200
    );

    expect(result).toEqual({
      x: 1350,
      y: 1050,
      width: 150,
      height: 150
    });
  });

  it('supports independent horizontal and vertical scale factors', () => {
    const result = computeScaledCropRect(
      { x: 100, y: 50, width: 200, height: 100 },
      1.5,
      3000,
      2000,
      2.0
    );

    expect(result).toEqual({
      x: 150,
      y: 100,
      width: 300,
      height: 200
    });
  });
});
