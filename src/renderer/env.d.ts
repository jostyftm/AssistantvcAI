import type { OcrApi } from '../shared/types';

declare global {
  interface Window {
    ocrApi: OcrApi;
  }
}

export {};
