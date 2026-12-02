import type { CropRect } from '../../shared/types';

/**
 * Normalizes a drag rectangle so width and height are non-negative regardless
 * of drag direction.
 */
export function normalizeRect(rect: CropRect): CropRect {
  const x = rect.width < 0 ? rect.x + rect.width : rect.x;
  const y = rect.height < 0 ? rect.y + rect.height : rect.y;
  return {
    x: Math.max(0, x),
    y: Math.max(0, y),
    width: Math.abs(rect.width),
    height: Math.abs(rect.height)
  };
}

/**
 * Converts logical display coordinates into physical pixel crop bounds
 * clamped strictly inside the captured image dimensions.
 */
export function computeScaledCropRect(
  rect: CropRect,
  scaleFactorX: number,
  imageWidth: number,
  imageHeight: number,
  scaleFactorY?: number
): CropRect {
  const safeScaleX = Number.isFinite(scaleFactorX) && scaleFactorX > 0 ? scaleFactorX : 1;
  const safeScaleY =
    scaleFactorY !== undefined && Number.isFinite(scaleFactorY) && scaleFactorY > 0
      ? scaleFactorY
      : safeScaleX;
  const normalized = normalizeRect(rect);

  const maxW = Math.max(0, Math.floor(imageWidth));
  const maxH = Math.max(0, Math.floor(imageHeight));

  const x = Math.min(maxW, Math.max(0, Math.round(normalized.x * safeScaleX)));
  const y = Math.min(maxH, Math.max(0, Math.round(normalized.y * safeScaleY)));
  const right = Math.min(
    maxW,
    Math.max(x, Math.round((normalized.x + normalized.width) * safeScaleX))
  );
  const bottom = Math.min(
    maxH,
    Math.max(y, Math.round((normalized.y + normalized.height) * safeScaleY))
  );

  return {
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y)
  };
}
