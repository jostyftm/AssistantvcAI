import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  AppSettings,
  GeminiModel,
  OcrMode,
  SaveSettingsInput
} from '../../shared/types';

interface SettingsModalProps {
  settings: AppSettings;
  onClose: () => void;
  onSave: (input: SaveSettingsInput) => Promise<void>;
}

const SHORTCUT_PRESETS = [
  { label: 'Ctrl+Alt+O', value: 'CommandOrControl+Alt+O' },
  { label: 'Ctrl+Alt+X', value: 'CommandOrControl+Alt+X' },
  { label: 'Ctrl+Shift+F9', value: 'CommandOrControl+Shift+F9' },
  { label: 'F9', value: 'F9' }
] as const;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onClose,
  onSave
}) => {
  const [apiKey, setApiKey] = useState('');
  const [defaultModel, setDefaultModel] = useState<GeminiModel>(settings.defaultModel);
  const [defaultMode, setDefaultMode] = useState<OcrMode>(settings.defaultMode);
  const [customPrompt, setCustomPrompt] = useState(settings.customPrompt);
  const [autoCopyToClipboard, setAutoCopyToClipboard] = useState(
    settings.autoCopyToClipboard
  );
  const [autoRunOnCapture, setAutoRunOnCapture] = useState(
    settings.autoRunOnCapture
  );
  const [hideFromScreenCapture, setHideFromScreenCapture] = useState(
    settings.hideFromScreenCapture
  );
  const [hideFromTaskbar, setHideFromTaskbar] = useState(
    settings.hideFromTaskbar
  );
  const [shortcut, setShortcut] = useState(settings.shortcut);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({
        apiKey: apiKey.trim() || undefined,
        defaultModel,
        defaultMode,
        customPrompt,
        autoCopyToClipboard,
        autoRunOnCapture,
        hideFromScreenCapture,
        hideFromTaskbar,
        shortcut
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    try {
      await onSave({ clearApiKey: true });
      setApiKey('');
    } finally {
      setSaving(false);
    }
  };

  const keySourceLabel =
    settings.apiKeySource === 'stored'
      ? 'Guardada de forma cifrada en este equipo'
      : settings.apiKeySource === 'env'
        ? 'Cargada desde variable de entorno GEMINI_API_KEY'
        : 'Sin clave configurada';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Ajustes de Assistant OCR</h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Cerrar ajustes"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <label className="form-field">
            <span>Gemini API Key</span>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                settings.hasApiKey
                  ? '•••••••••••••••••••• (dejar vacío para mantener la actual)'
                  : 'Pega tu clave de Google AI Studio (AIza...)'
              }
            />
            <div className="field-hint-row">
              <small className="muted">Estado: {keySourceLabel}</small>
              {settings.apiKeySource === 'stored' && (
                <button
                  type="button"
                  className="btn-link danger"
                  onClick={handleClearKey}
                  disabled={saving}
                >
                  Eliminar clave guardada
                </button>
              )}
            </div>
          </label>

          <div className="form-row">
            <label className="form-field">
              <span>Modelo por defecto</span>
              <select
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value as GeminiModel)}
              >
                <option value="gemini-3.8-flash">gemini-3.8-flash (Rápido)</option>
                <option value="gemini-3.1-pro">gemini-3.1-pro (Alta precisión)</option>
              </select>
            </label>

            <label className="form-field">
              <span>Modo por defecto</span>
              <select
                value={defaultMode}
                onChange={(e) => setDefaultMode(e.target.value as OcrMode)}
              >
                <option value="plain">Texto plano</option>
                <option value="markdown">Markdown</option>
                <option value="table">Tablas</option>
                <option value="custom">Prompt personalizado</option>
              </select>
            </label>
          </div>

          <label className="form-field">
            <span>Prompt personalizado por defecto</span>
            <textarea
              rows={3}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Ej: Analiza la imagen, resume los puntos clave en español y sugiere los siguientes pasos..."
            />
            <small className="muted">
              Se envía a Gemini cuando usas el modo «Prompt personalizado».
            </small>
          </label>

          <label className="form-field">
            <span>Atajo global de captura (Electron)</span>
            <input
              type="text"
              value={shortcut}
              onChange={(e) => setShortcut(e.target.value)}
              placeholder="CommandOrControl+Alt+O"
            />
            <div className="shortcut-presets">
              {SHORTCUT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className={`preset-chip ${shortcut === preset.value ? 'preset-chip-active' : ''}`}
                  onClick={() => setShortcut(preset.value)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {settings.shortcutRegistered === false && (
              <small className="text-warning">
                El atajo actual está ocupado por otra aplicación; elige otro.
              </small>
            )}
            <small className="muted">
              Por defecto usa Ctrl+Alt+O para evitar conflictos con Brave/Chrome (Ctrl+Shift+O).
            </small>
          </label>

          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={autoRunOnCapture}
              onChange={(e) => setAutoRunOnCapture(e.target.checked)}
            />
            <span>Ejecutar automáticamente al capturar o pegar una imagen</span>
          </label>

          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={autoCopyToClipboard}
              onChange={(e) => setAutoCopyToClipboard(e.target.checked)}
            />
            <span>Copiar automáticamente el texto extraído al portapapeles</span>
          </label>

          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={hideFromScreenCapture}
              onChange={(e) => setHideFromScreenCapture(e.target.checked)}
            />
            <span>Ocultar widget y recorte en videollamadas y selector de ventanas (Windows/macOS)</span>
          </label>

          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={hideFromTaskbar}
              onChange={(e) => setHideFromTaskbar(e.target.checked)}
            />
            <span>Ocultar ícono de la barra de tareas y Alt+Tab (usa Ctrl+Alt+H para mostrar/ocultar)</span>
          </label>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
