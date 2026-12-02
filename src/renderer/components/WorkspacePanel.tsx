import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import type { CapturedImage, OcrMode, OcrResult } from '../../shared/types';
import { QUICK_PROMPT_PRESETS } from '../promptPresets';
import { ContextPanel } from './ContextPanel';

interface WorkspacePanelProps {
  mode: OcrMode;
  customPrompt: string;
  image: CapturedImage | null;
  extractedText: string;
  lastResult: OcrResult | null;
  isExtracting: boolean;
  retryStatus: string | null;
  error: string | null;
  hasApiKey: boolean;
  onCustomPromptChange: (value: string) => void;
  onSaveDefaultPrompt: () => Promise<void>;
  onExtract: () => void;
  onTextChange: (text: string) => void;
  onCopyText: () => Promise<void>;
  onDropImage: (image: CapturedImage) => void;
  onOpenSettings: () => void;
  contextText: string;
  contextCaptureCount: number;
  autoAppendToContext: boolean;
  sendContextWithCapture: boolean;
  onContextChange: (value: string) => void;
  onToggleAutoAppend: (enabled: boolean) => void;
  onToggleSendWithCapture: (enabled: boolean) => void;
  onAppendResultToContext: () => void;
  onRunContext: (instruction: string) => void;
  onReplaceContextWithResult: () => void;
  onCopyContext: () => Promise<void>;
  onClearContext: () => void;
}

export const WorkspacePanel: React.FC<WorkspacePanelProps> = ({
  mode,
  customPrompt,
  image,
  extractedText,
  lastResult,
  isExtracting,
  retryStatus,
  error,
  hasApiKey,
  onCustomPromptChange,
  onSaveDefaultPrompt,
  onExtract,
  onTextChange,
  onCopyText,
  onDropImage,
  onOpenSettings,
  contextText,
  contextCaptureCount,
  autoAppendToContext,
  sendContextWithCapture,
  onContextChange,
  onToggleAutoAppend,
  onToggleSendWithCapture,
  onAppendResultToContext,
  onRunContext,
  onReplaceContextWithResult,
  onCopyContext,
  onClearContext
}) => {
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [addedToContext, setAddedToContext] = useState(false);
  const [promptSaved, setPromptSaved] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleCopy = async () => {
    if (!extractedText) return;
    await onCopyText();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSavePrompt = async () => {
    await onSaveDefaultPrompt();
    setPromptSaved(true);
    setTimeout(() => setPromptSaved(false), 1800);
  };

  const handleAddToContext = () => {
    if (!extractedText.trim()) return;
    onAppendResultToContext();
    setAddedToContext(true);
    setTimeout(() => setAddedToContext(false), 1500);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    const allowed: Array<CapturedImage['mimeType']> = [
      'image/png',
      'image/jpeg',
      'image/webp'
    ];
    const mimeType = allowed.includes(file.type as CapturedImage['mimeType'])
      ? (file.type as CapturedImage['mimeType'])
      : 'image/png';

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onDropImage({
          dataUrl: reader.result,
          mimeType,
          source: 'file',
          fileName: file.name
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const hasResult = Boolean(extractedText.trim() || lastResult);

  return (
    <section className="workspace">
      {!hasApiKey && (
        <div className="banner banner-warning">
          <AlertCircle size={16} />
          <span>
            No hay una <strong>GEMINI_API_KEY</strong> configurada. Configúrala para
            ejecutar Gemini.
          </span>
          <button type="button" className="btn-link" onClick={onOpenSettings}>
            Abrir Ajustes
          </button>
        </div>
      )}

      {error && (
        <div className="banner banner-error">
          <AlertCircle size={16} />
          <span>{error}</span>
          {error.toLowerCase().includes('api key') && (
            <button type="button" className="btn-link" onClick={onOpenSettings}>
              Configurar clave
            </button>
          )}
        </div>
      )}

      {mode === 'custom' && (
        <div className="workspace-prompt-bar">
          <div className="floating-prompt-header">
            <span>Prompt personalizado para Gemini</span>
            <button
              type="button"
              className="btn-link"
              onClick={handleSavePrompt}
              disabled={!customPrompt.trim()}
            >
              {promptSaved ? 'Guardado como predeterminado' : 'Guardar como predeterminado'}
            </button>
          </div>

          <div className="prompt-chips">
            {QUICK_PROMPT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={`preset-chip ${customPrompt === preset.prompt ? 'preset-chip-active' : ''}`}
                onClick={() => onCustomPromptChange(preset.prompt)}
                disabled={isExtracting}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            className="floating-prompt-input"
            value={customPrompt}
            onChange={(e) => onCustomPromptChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && image && !isExtracting) {
                e.preventDefault();
                onExtract();
              }
            }}
            placeholder="Escribe las instrucciones que ejecutará el agente sobre la imagen capturada (Ctrl+Enter para ejecutar)..."
          />
        </div>
      )}

      <ContextPanel
        contextText={contextText}
        captureCount={contextCaptureCount}
        autoAppend={autoAppendToContext}
        sendWithCapture={sendContextWithCapture}
        isProcessing={isExtracting}
        hasExtractedText={Boolean(extractedText.trim())}
        onContextChange={onContextChange}
        onToggleAutoAppend={onToggleAutoAppend}
        onToggleSendWithCapture={onToggleSendWithCapture}
        onRunContext={onRunContext}
        onReplaceWithResult={onReplaceContextWithResult}
        onCopyContext={onCopyContext}
        onClearContext={onClearContext}
      />

      <div className="split-grid">
        <div
          className={`pane ${isDragOver ? 'pane-dragover' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="pane-header">
            <span className="pane-title">1. Imagen capturada</span>
            <div className="pane-actions">
              {image?.width && image?.height && (
                <span className="badge">
                  {image.width} × {image.height}
                </span>
              )}
              {image && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setZoomed((z) => !z)}
                  title={zoomed ? 'Ajustar al panel' : 'Ver tamaño real'}
                >
                  {zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
                  <span>{zoomed ? 'Ajustar' : 'Zoom 1:1'}</span>
                </button>
              )}
            </div>
          </div>

          <div className={`image-stage ${zoomed ? 'image-stage-zoomed' : ''}`}>
            {image ? (
              <img
                src={image.dataUrl}
                alt="Vista previa para OCR"
                className={zoomed ? 'preview-img-zoomed' : 'preview-img-fit'}
              />
            ) : (
              <div className="empty-state">
                <ImageIcon size={38} />
                <p>Captura una región, pega una imagen (Ctrl+V) o suéltala aquí.</p>
                <span className="muted">Formatos soportados: PNG, JPG, WEBP</span>
              </div>
            )}
          </div>
        </div>

        <div className={`pane ${hasResult ? 'result-card-ready' : ''}`}>
          <div className="pane-header">
            <div className="result-card-title-group">
              <Sparkles size={15} className="result-icon" />
              <span className="pane-title">
                {mode === 'custom' ? '2. Resultado de Gemini' : '2. Texto extraído'}
              </span>
              {isExtracting ? (
                <span className="status-pill status-pill-loading">
                  <Loader2 size={12} className="spin" />
                  <span>{retryStatus ?? 'Analizando...'}</span>
                </span>
              ) : lastResult ? (
                <span className="status-pill status-pill-success">
                  Listo · {lastResult.model} · {(lastResult.durationMs / 1000).toFixed(2)}s
                </span>
              ) : null}
            </div>

            <div className="pane-actions">
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={handleAddToContext}
                disabled={!extractedText.trim() || isExtracting}
                title="Agregar este texto al contexto acumulado"
              >
                {addedToContext ? <Check size={14} /> : <Plus size={14} />}
                <span>{addedToContext ? 'Añadido' : 'Contexto'}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={handleCopy}
                disabled={!extractedText}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
              </button>
            </div>
          </div>

          {isExtracting && <div className="loading-bar" />}

          <div className="text-stage">
            <textarea
              className="ocr-textarea"
              value={extractedText}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder={
                isExtracting
                  ? 'Gemini está procesando tu imagen...'
                  : !image
                    ? 'Paso 1: Captura o pega una imagen en el panel izquierdo.'
                    : mode === 'custom'
                      ? 'Paso 2: Pulsa «Ejecutar prompt» (o Ctrl+Enter) para ver aquí la respuesta de Gemini.'
                      : 'Paso 2: Pulsa «Extraer texto (OCR)» para ver aquí el resultado.'
              }
              spellCheck={false}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
