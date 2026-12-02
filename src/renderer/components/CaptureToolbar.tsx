import React from 'react';
import {
  Camera,
  ClipboardPaste,
  FolderOpen,
  Settings,
  Sparkles
} from 'lucide-react';
import type { GeminiModel, OcrMode } from '../../shared/types';

interface CaptureToolbarProps {
  shortcut: string;
  mode: OcrMode;
  model: GeminiModel;
  hasImage: boolean;
  isExtracting: boolean;
  onStartSnip: () => void;
  onPasteClipboard: () => void;
  onOpenFile: () => void;
  onModeChange: (mode: OcrMode) => void;
  onModelChange: (model: GeminiModel) => void;
  onExtract: () => void;
  onOpenSettings: () => void;
}

export const CaptureToolbar: React.FC<CaptureToolbarProps> = ({
  shortcut,
  mode,
  model,
  hasImage,
  isExtracting,
  onStartSnip,
  onPasteClipboard,
  onOpenFile,
  onModeChange,
  onModelChange,
  onExtract,
  onOpenSettings
}) => {
  const readableShortcut = shortcut.replace('CommandOrControl', 'Ctrl');

  return (
    <header className="toolbar">
      <div className="toolbar-group">
        <button
          type="button"
          className="btn btn-primary"
          onClick={onStartSnip}
          disabled={isExtracting}
          title={`Capturar región de pantalla (${readableShortcut})`}
        >
          <Camera size={16} />
          <span>Capturar región</span>
          <kbd className="kbd">{readableShortcut}</kbd>
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onPasteClipboard}
          disabled={isExtracting}
          title="Pegar imagen desde el portapapeles (Ctrl+V)"
        >
          <ClipboardPaste size={16} />
          <span>Pegar (Ctrl+V)</span>
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onOpenFile}
          disabled={isExtracting}
        >
          <FolderOpen size={16} />
          <span>Abrir imagen</span>
        </button>
      </div>

      <div className="toolbar-group">
        <label className="field-inline">
          <span>Modo</span>
          <select
            value={mode}
            onChange={(e) => onModeChange(e.target.value as OcrMode)}
            disabled={isExtracting}
          >
            <option value="plain">Texto plano</option>
            <option value="markdown">Markdown</option>
            <option value="table">Tablas</option>
            <option value="custom">Prompt personalizado</option>
          </select>
        </label>

        <label className="field-inline">
          <span>Modelo</span>
          <select
            value={model}
            onChange={(e) => onModelChange(e.target.value as GeminiModel)}
            disabled={isExtracting}
          >
            <option value="gemini-3.8-flash">gemini-3.8-flash</option>
            <option value="gemini-3.1-pro">gemini-3.1-pro</option>
          </select>
        </label>

        <button
          type="button"
          className="btn btn-accent"
          onClick={onExtract}
          disabled={!hasImage || isExtracting}
        >
          <Sparkles size={16} />
          <span>
            {isExtracting
              ? 'Procesando...'
              : mode === 'custom'
                ? 'Ejecutar prompt'
                : 'Extraer texto (OCR)'}
          </span>
        </button>

        <button
          type="button"
          className="btn btn-icon"
          onClick={onOpenSettings}
          title="Ajustes"
          aria-label="Abrir ajustes"
        >
          <Settings size={18} />
        </button>
      </div>
    </header>
  );
};
