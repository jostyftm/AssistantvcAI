import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Send,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  CONTEXT_SYNTHESIS_PROMPT,
  QUICK_CONTEXT_PRESETS
} from '../promptPresets';

interface ContextPanelProps {
  contextText: string;
  captureCount: number;
  autoAppend: boolean;
  sendWithCapture: boolean;
  isProcessing: boolean;
  hasExtractedText: boolean;
  compact?: boolean;
  onContextChange: (value: string) => void;
  onToggleAutoAppend: (enabled: boolean) => void;
  onToggleSendWithCapture: (enabled: boolean) => void;
  onRunContext: (instruction: string) => void;
  onReplaceWithResult: () => void;
  onCopyContext: () => Promise<void>;
  onClearContext: () => void;
}

export const ContextPanel: React.FC<ContextPanelProps> = ({
  contextText,
  captureCount,
  autoAppend,
  sendWithCapture,
  isProcessing,
  hasExtractedText,
  compact = false,
  onContextChange,
  onToggleAutoAppend,
  onToggleSendWithCapture,
  onRunContext,
  onReplaceWithResult,
  onCopyContext,
  onClearContext
}) => {
  const [expanded, setExpanded] = useState(false);
  const [instruction, setInstruction] = useState(CONTEXT_SYNTHESIS_PROMPT);
  const [copied, setCopied] = useState(false);

  const hasContext = Boolean(contextText.trim());

  const handleCopy = async () => {
    if (!hasContext) return;
    await onCopyContext();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleRun = () => {
    if (!hasContext || !instruction.trim() || isProcessing) return;
    onRunContext(instruction);
  };

  const handleSynthesize = () => {
    if (!hasContext || isProcessing) return;
    setInstruction(CONTEXT_SYNTHESIS_PROMPT);
    onRunContext(CONTEXT_SYNTHESIS_PROMPT);
  };

  return (
    <div className={`context-panel ${compact ? 'context-panel-compact' : ''}`}>
      <button
        type="button"
        className="context-header"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <div className="context-header-left">
          <Layers size={14} className="context-icon" />
          <span className="context-title">Contexto acumulado</span>
          {hasContext && (
            <span className="badge">
              {captureCount > 0 ? `${captureCount} cap. · ` : ''}
              {contextText.trim().length} car.
            </span>
          )}
          {hasContext && sendWithCapture && (
            <span className="context-active-pill">Activo</span>
          )}
        </div>

        <span className="context-header-chevron">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {expanded && (
        <div className="context-body">
          <div className="context-toggles">
            <label className="floating-autorun-toggle">
              <input
                type="checkbox"
                checked={autoAppend}
                onChange={(e) => onToggleAutoAppend(e.target.checked)}
              />
              <span>Auto-agregar capturas</span>
            </label>

            <label className="floating-autorun-toggle">
              <input
                type="checkbox"
                checked={sendWithCapture}
                onChange={(e) => onToggleSendWithCapture(e.target.checked)}
              />
              <span>Usar en nuevas capturas</span>
            </label>
          </div>

          <textarea
            rows={compact ? 4 : 5}
            className="context-textarea"
            value={contextText}
            onChange={(e) => onContextChange(e.target.value)}
            placeholder="Captura pantallas y pulsa «+ Contexto» (o activa Auto-agregar). También puedes escribir o editar notas aquí..."
            spellCheck={false}
          />

          <div className="prompt-chips">
            {QUICK_CONTEXT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={`preset-chip ${instruction === preset.prompt ? 'preset-chip-active' : ''}`}
                onClick={() => setInstruction(preset.prompt)}
                disabled={isProcessing}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="context-prompt-row">
            <input
              type="text"
              className="context-instruction-input"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleRun();
                }
              }}
              placeholder="Instrucción o pregunta sobre este contexto (Ctrl+Enter)..."
              disabled={isProcessing}
            />

            <button
              type="button"
              className="btn btn-accent btn-compact"
              onClick={handleRun}
              disabled={!hasContext || !instruction.trim() || isProcessing}
              title="Procesar contexto con la instrucción"
            >
              <Send size={13} />
              <span>Procesar</span>
            </button>
          </div>

          <div className="context-actions-row">
            <div className="context-actions-group">
              <button
                type="button"
                className="btn btn-primary btn-compact"
                onClick={handleSynthesize}
                disabled={!hasContext || isProcessing}
                title="Consolidar las capturas en un único contexto estructurado"
              >
                <Sparkles size={13} />
                <span>Generar contexto</span>
              </button>

              {hasExtractedText && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={onReplaceWithResult}
                  disabled={isProcessing}
                  title="Reemplazar el contexto acumulado con el resultado actual de Gemini"
                >
                  <span>Usar resultado como contexto</span>
                </button>
              )}
            </div>

            <div className="context-actions-group">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void handleCopy()}
                disabled={!hasContext}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copiado' : 'Copiar'}</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={onClearContext}
                disabled={!hasContext || isProcessing}
                title="Limpiar contexto acumulado"
              >
                <Trash2 size={13} />
                <span>Limpiar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
