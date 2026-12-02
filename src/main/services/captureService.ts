import fs from 'node:fs/promises';
import path from 'node:path';
import {
  clipboard,
  desktopCapturer,
  dialog,
  nativeImage,
  screen,
  type BrowserWindow,
  type Rectangle
} from 'electron';
import type { CapturedImage, CropRect, SnipPayload } from '../../shared/types';
import { computeScaledCropRect } from '../utils/cropMath';

export interface ActiveDisplayCapture {
  payload: SnipPayload;
  displayBounds: Rectangle;
}

const MIME_BY_EXT: Record<string, CapturedImage['mimeType']> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

/**
 * Captures the display currently under the user's cursor at full physical resolution.
 */
export async function captureActiveDisplay(): Promise<ActiveDisplayCapture> {
  const cursorPoint = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursorPoint);
  const { bounds, scaleFactor } = display;

  const targetWidth = Math.max(1, Math.round(bounds.width * scaleFactor));
  const targetHeight = Math.max(1, Math.round(bounds.height * scaleFactor));

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: targetWidth, height: targetHeight }
  });

  if (sources.length === 0) {
    throw new Error('No se encontró ninguna pantalla disponible para capturar.');
  }

  const matched =
    sources.find((source) => source.display_id === String(display.id)) ?? sources[0];

  if (matched.thumbnail.isEmpty()) {
    throw new Error('La captura de pantalla resultó vacía. Verifica los permisos del sistema.');
  }

  return {
    payload: {
      dataUrl: matched.thumbnail.toDataURL(),
      displayWidth: bounds.width,
      displayHeight: bounds.height,
      scaleFactor
    },
    displayBounds: bounds
  };
}

/**
 * Crops a screenshot data URL using logical coordinates and the display scaleFactor.
 */
export function cropDataUrl(
  dataUrl: string,
  rect: CropRect,
  scaleFactor: number,
  displayWidth?: number,
  displayHeight?: number
): CapturedImage {
  const image = nativeImage.createFromDataURL(dataUrl);
  if (image.isEmpty()) {
    throw new Error('No se pudo decodificar la captura para recortar.');
  }

  const size = image.getSize();
  const effectiveScaleX =
    displayWidth && displayWidth > 0 ? size.width / displayWidth : scaleFactor;
  const effectiveScaleY =
    displayHeight && displayHeight > 0 ? size.height / displayHeight : effectiveScaleX;

  const cropRect = computeScaledCropRect(
    rect,
    effectiveScaleX,
    size.width,
    size.height,
    effectiveScaleY
  );

  if (cropRect.width < 2 || cropRect.height < 2) {
    throw new Error('La selección es demasiado pequeña.');
  }

  const cropped = image.crop(cropRect);
  const croppedSize = cropped.getSize();

  return {
    dataUrl: cropped.toDataURL(),
    mimeType: 'image/png',
    source: 'snip',
    width: croppedSize.width,
    height: croppedSize.height
  };
}

/**
 * Reads an image from the OS clipboard if present.
 */
export async function captureFromClipboard(): Promise<CapturedImage | null> {
  const items = await clipboard.read();
  for (const item of items) {
    const imageType = item.types.find(
      (type) => type === 'image/png' || type === 'image/jpeg' || type === 'image/webp'
    );
    if (!imageType) continue;

    const payload = await item.getType(imageType);
    if (!(payload instanceof Blob)) continue;

    const buffer = Buffer.from(await payload.arrayBuffer());
    const image = nativeImage.createFromBuffer(buffer);
    if (image.isEmpty()) continue;

    const size = image.getSize();
    return {
      dataUrl: image.toDataURL(),
      mimeType: 'image/png',
      source: 'clipboard',
      width: size.width,
      height: size.height
    };
  }
  return null;
}

/**
 * Opens a standard file picker dialog for PNG/JPG/WEBP images and loads the chosen file.
 */
export async function captureFromFile(
  parentWindow: BrowserWindow | null
): Promise<CapturedImage | null> {
  const options: Electron.OpenDialogOptions = {
    title: 'Seleccionar imagen para OCR',
    properties: ['openFile'],
    filters: [
      { name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp'] }
    ]
  };

  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options);

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  const filePath = result.filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  const mimeType = MIME_BY_EXT[ext] ?? 'image/png';
  const buffer = await fs.readFile(filePath);
  const native = nativeImage.createFromBuffer(buffer);
  const size = native.isEmpty() ? undefined : native.getSize();

  return {
    dataUrl: `data:${mimeType};base64,${buffer.toString('base64')}`,
    mimeType,
    source: 'file',
    width: size?.width,
    height: size?.height,
    fileName: path.basename(filePath)
  };
}

/**
 * Creates a compact PNG data URL thumbnail for history storage.
 */
export function buildHistoryThumbnail(dataUrl: string): string | undefined {
  const image = nativeImage.createFromDataURL(dataUrl);
  if (image.isEmpty()) return undefined;
  const size = image.getSize();
  const maxWidth = 320;
  const resized =
    size.width > maxWidth ? image.resize({ width: maxWidth, quality: 'good' }) : image;
  return resized.toDataURL();
}
