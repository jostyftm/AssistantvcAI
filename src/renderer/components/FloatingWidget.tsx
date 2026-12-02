import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Plus,
  Settings,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  X
} from 'lucide-react';
import type {
  CapturedImage,
  GeminiModel,
  OcrMode,
  OcrResult
} from '../../shared/types';
import { QUICK_PROMPT_PRESETS } from '../promptPresets';
import { ContextPanel } from './ContextPanel';

interface FloatingWidgetProps {
  expanded: boolean;
  shortcut: string;
  mode: OcrMode;
  model: GeminiModel;
  customPrompt: string;
  image: CapturedImage | null;
  extractedText: string;
  lastResult: OcrResult | null;
  isExtracting: boolean;
  retryStatus: string | null;
  autoRunOnCapture: boolean;
  hideFromScreenCapture: boolean;
  error: string | null;
  hasApiKey: boolean;
  onStartSnip: () => void;
  onPasteClipboard: () => void;
  onOpenFile: () => void;
  onToggleExpand: () => void;
  onOpenFullWindow: () => void;
  onToggleScreenCaptureProtection: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
  onModeChange: (mode: OcrMode) => void;
  onModelChange: (model: GeminiModel) => void;
  onCustomPromptChange: (value: string) => void;
  onSaveDefaultPrompt: () => Promise<void>;
  onToggleAutoRun: (enabled: boolean) => void;
  onExtract: () => void;
  onTextChange: (text: string) => void;
  onCopyText: () => Promise<void>;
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

export const FloatingWidget: React.FC<FloatingWidgetProps> = ({
  expanded,
  shortcut,
  mode,
  model,
  customPrompt,
  image,
  extractedText,
  lastResult,
  isExtracting,
  retryStatus,
  autoRunOnCapture,
  hideFromScreenCapture,
  error,
  hasApiKey,
  onStartSnip,
  onPasteClipboard,
  onOpenFile,
  onToggleExpand,
  onOpenFullWindow,
  onToggleScreenCaptureProtection,
  onOpenSettings,
  onClose,
  onModeChange,
  onModelChange,
  onCustomPromptChange,
  onSaveDefaultPrompt,
  onToggleAutoRun,
  onExtract,
  onTextChange,
  onCopyText,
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
  const [copied, setCopied] = useState(false);
  const [addedToContext, setAddedToContext] = useState(false);
  const [promptSaved, setPromptSaved] = useState(false);
  const [hideInputSection, setHideInputSection] = useState(false);
  const resultCardRef = useRef<HTMLDivElement | null>(null);
  const readableShortcut = shortcut.replace('CommandOrControl', 'Ctrl');

  useEffect(() => {
    if (lastResult && resultCardRef.current) {
      resultCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [lastResult]);

  useEffect(() => {
    if (!extractedText && !lastResult) {
      setHideInputSection(false);
    }
  }, [extractedText, lastResult]);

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

  const hasResult = Boolean(extractedText.trim() || lastResult);

  return (
    <div className={`floating-shell ${expanded ? 'floating-shell-expanded' : ''}`}>
      <div className="floating-bar drag-region">
        <div className="floating-brand">
          <GripVertical size={15} className="grip-icon" />
          <span className="floating-logo">OCR</span>
        </div>

        <div className="floating-actions no-drag">
          <button
            type="button"
            className="btn btn-primary btn-compact"
            onClick={onStartSnip}
            disabled={isExtracting}
            title={`Capturar región (${readableShortcut})`}
          >
            <Camera size={14} />
            <span>Capturar</span>
          </button>

          <button
            type="button"
            className="btn btn-icon btn-compact-icon"
            onClick={onPasteClipboard}
            disabled={isExtracting}
            title="Pegar imagen (Ctrl+V)"
            aria-label="Pegar imagen del portapapeles"
          >
            <ClipboardPaste size={15} />
          </button>

          <button
            type="button"
            className="btn btn-icon btn-compact-icon"
            onClick={onOpenFile}
            disabled={isExtracting}
            title="Abrir archivo de imagen"
            aria-label="Abrir archivo de imagen"
          >
            <FolderOpen size={15} />
          </button>

          <button
            type="button"
            className="btn btn-icon btn-compact-icon"
            onClick={onToggleExpand}
            title={expanded ? 'Contraer panel' : 'Expandir panel'}
            aria-label={expanded ? 'Contraer panel' : 'Expandir panel'}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          <button
            type="button"
            className="btn btn-icon btn-compact-icon"
            onClick={onOpenFullWindow}
            title="Abrir ventana completa e historial"
            aria-label="Abrir ventana completa"
          >
            <Maximize2 size={14} />
          </button>

          <button
            type="button"
            className={`btn btn-icon btn-compact-icon ${hideFromScreenCapture ? 'btn-privacy-active' : ''}`}
            onClick={onToggleScreenCaptureProtection}
            aria-pressed={hideFromScreenCapture}
            title={
              hideFromScreenCapture
                ? 'Oculto en videollamadas y capturas (clic para hacer visible)'
                : 'Visible en videollamadas y capturas (clic para ocultar)'
            }
            aria-label={
              hideFromScreenCapture
                ? 'Oculto en videollamadas y capturas (clic para hacer visible)'
                : 'Visible en videollamadas y capturas (clic para ocultar)'
            }
          >
            {hideFromScreenCapture ? <ShieldCheck size={14} /> : <ShieldOff size={14} />}
          </button>

          <button
            type="button"
            className="btn btn-icon btn-compact-icon"
            onClick={onOpenSettings}
            title="Ajustes"
            aria-label="Abrir ajustes"
          >
            <Settings size={14} />
          </button>

          <button
            type="button"
            className="btn btn-icon btn-compact-icon btn-close-subtle"
            onClick={onClose}
            title="Cerrar"
            aria-label="Cerrar aplicación"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="floating-drawer">
          {!hasApiKey && (
            <div className="banner banner-warning banner-compact">
              <AlertCircle size={14} />
              <span>Falta configurar tu GEMINI_API_KEY.</span>
              <button type="button" className="btn-link" onClick={onOpenSettings}>
                Configurar
              </button>
            </div>
          )}

          {error && (
            <div className="banner banner-error banner-compact">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {hasResult && (
            <div className="floating-section-bar">
              <span className="muted">
                {hideInputSection ? 'Modo lectura (entrada oculta)' : 'Captura y configuración'}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setHideInputSection((prev) => !prev)}
              >
                {hideInputSection ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>{hideInputSection ? 'Mostrar entrada' : 'Ocultar entrada'}</span>
              </button>
            </div>
          )}

          {!hideInputSection && (
            <>
              <div className="floating-preview-row">
                <div className="floating-preview">
                  {image ? (
                    <>
                      <img src={image.dataUrl} alt="Miniatura capturada" />
                      {image.width && image.height && (
                        <span className="preview-size-chip">
                          {image.width}×{image.height}
                        </span>
                      )}
                    </>
                  ) : (
                    <div className="floating-preview-empty">
                      <ImageIcon size={18} />
                      <span>Sin imagen · Captura o Ctrl+V</span>
                    </div>
                  )}
                </div>

                <div className="floating-controls">
                  <select
                    value={mode}
                    onChange={(e) => onModeChange(e.target.value as OcrMode)}
                    disabled={isExtracting}
                    aria-label="Modo de procesamiento"
                  >
                    <option value="plain">Texto plano</option>
                    <option value="markdown">Markdown</option>
                    <option value="table">Tablas</option>
                    <option value="custom">Prompt propio</option>
                  </select>

                  <select
                    value={model}
                    onChange={(e) => onModelChange(e.target.value as GeminiModel)}
                    disabled={isExtracting}
                    aria-label="Modelo Gemini"
                  >
                    <option value="gemini-3.8-flash">3.8 Flash</option>
                    <option value="gemini-3.1-pro">3.1 Pro</option>
                  </select>

                  <button
                    type="button"
                    className="btn btn-accent btn-compact"
                    onClick={onExtract}
                    disabled={!image || isExtracting}
                  >
                    {isExtracting ? (
                      <Loader2 size={14} className="spin" />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    <span>
                      {isExtracting
                        ? 'Procesando...'
                        : mode === 'custom'
                          ? 'Ejecutar'
                          : 'Extraer'}
                    </span>
                  </button>
                </div>
              </div>

              {mode === 'custom' && (
                <div className="floating-prompt-box">
                  <div className="floating-prompt-header">
                    <span>1. Instrucciones / Prompt</span>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={handleSavePrompt}
                      disabled={!customPrompt.trim()}
                    >
                      {promptSaved ? 'Guardado' : 'Guardar por defecto'}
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
                    placeholder="Qué debe hacer Gemini con esta captura (Ctrl+Enter para ejecutar)..."
                  />
                </div>
              )}
            </>
          )}

          <ContextPanel
            compact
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

          <div
            ref={resultCardRef}
            className={`floating-result-card ${hasResult ? 'result-card-ready' : ''}`}
          >
            <div className="result-card-header">
              <div className="result-card-title-group">
                <Sparkles size={14} className="result-icon" />
                <span className="result-card-title">Resultado de Gemini</span>
                {isExtracting ? (
                  <span className="status-pill status-pill-loading">
                    <Loader2 size={12} className="spin" />
                    <span>{retryStatus ?? 'Analizando imagen...'}</span>
                  </span>
                ) : lastResult ? (
                  <span className="status-pill status-pill-success">
                    Listo · {(lastResult.durationMs / 1000).toFixed(2)}s
                  </span>
                ) : image ? (
                  <span className="status-pill">Esperando ejecución</span>
                ) : null}
              </div>

              <div className="result-card-actions">
                {extractedText && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onTextChange('')}
                    title="Limpiar resultado"
                  >
                    <Eraser size={13} />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={handleAddToContext}
                  disabled={!extractedText.trim() || isExtracting}
                  title="Agregar este texto al contexto acumulado"
                >
                  {addedToContext ? <Check size={13} /> : <Plus size={13} />}
                  <span>{addedToContext ? 'Añadido' : 'Contexto'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={handleCopy}
                  disabled={!extractedText}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>

            {isExtracting && <div className="loading-bar" />}

            <textarea
              className="floating-textarea"
              value={extractedText}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder={
                isExtracting
                  ? 'Gemini está analizando tu imagen...'
                  : !image
                    ? 'Paso 1: Captura un área (o pega una imagen con Ctrl+V).'
                    : mode === 'custom'
                      ? 'Paso 2: Pulsa «Ejecutar» (o Ctrl+Enter) para ver aquí la respuesta de Gemini.'
                      : 'Paso 2: Pulsa «Extraer» para ver aquí el texto detectado.'
              }
              spellCheck={false}
            />
          </div>

          <div className="floating-footer">
            <label
              className="floating-autorun-toggle"
              title="Ejecutar Gemini automáticamente tras cada captura"
            >
              <input
                type="checkbox"
                checked={autoRunOnCapture}
                onChange={(e) => onToggleAutoRun(e.target.checked)}
              />
              <span>Auto-ejecutar</span>
            </label>

            <span className="muted">
              {lastResult
                ? `${lastResult.model} · Puedes editar el texto arriba`
                : `Atajo: ${readableShortcut}`}
            </span>

            <button
              type="button"
              className="btn-link"
              onClick={onOpenFullWindow}
            >
              Ventana completa
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
