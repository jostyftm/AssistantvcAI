import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Minus,
  PictureInPicture2,
  Pin,
  ShieldCheck,
  ShieldOff,
  Square,
  X
} from 'lucide-react';
import type {
  AppSettings,
  CapturedImage,
  GeminiModel,
  HistoryItem,
  OcrMode,
  OcrResult,
  SaveSettingsInput,
  WindowState
} from '../shared/types';
import { CaptureToolbar } from './components/CaptureToolbar';
import { FloatingWidget } from './components/FloatingWidget';
import { HistorySidebar } from './components/HistorySidebar';
import { SettingsModal } from './components/SettingsModal';
import { SnipOverlay } from './components/SnipOverlay';
import { WorkspacePanel } from './components/WorkspacePanel';

const DEFAULT_SETTINGS: AppSettings = {
  hasApiKey: false,
  apiKeySource: 'none',
  defaultModel: 'gemini-3.8-flash',
  defaultMode: 'plain',
  customPrompt: '',
  autoCopyToClipboard: false,
  autoRunOnCapture: false,
  hideFromScreenCapture: true,
  hideFromTaskbar: true,
  shortcut: 'CommandOrControl+Alt+O',
  shortcutRegistered: true
};

const DEFAULT_WINDOW_STATE: WindowState = {
  mode: 'floating',
  expanded: false,
  alwaysOnTop: true
};

export const App: React.FC = () => {
  const isSnipRoute = window.location.hash.startsWith('#/snip');
  return isSnipRoute ? <SnipOverlay /> : <MainWorkspace />;
};

const MainWorkspace: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [windowState, setWindowState] = useState<WindowState>(DEFAULT_WINDOW_STATE);
  const [mode, setMode] = useState<OcrMode>('plain');
  const [model, setModel] = useState<GeminiModel>('gemini-3.8-flash');
  const [customPrompt, setCustomPrompt] = useState('');
  const [image, setImage] = useState<CapturedImage | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [lastResult, setLastResult] = useState<OcrResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | undefined>();
  const [isExtracting, setIsExtracting] = useState(false);
  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [returnToFloatingAfterSettings, setReturnToFloatingAfterSettings] = useState(false);
  const isExtractingRef = useRef(false);

  const refreshHistory = useCallback(async () => {
    const items = await window.ocrApi.listHistory();
    setHistory(items);
  }, []);

  useEffect(() => {
    void (async () => {
      const [loadedSettings, loadedHistory, loadedWindowState] = await Promise.all([
        window.ocrApi.getSettings(),
        window.ocrApi.listHistory(),
        window.ocrApi.getWindowState()
      ]);
      setSettings(loadedSettings);
      setMode(loadedSettings.defaultMode);
      setModel(loadedSettings.defaultModel);
      setCustomPrompt(loadedSettings.customPrompt ?? '');
      setHistory(loadedHistory);
      setWindowState(loadedWindowState);
    })();

    const unsubscribeWindowState = window.ocrApi.onWindowStateChange((nextState) => {
      setWindowState(nextState);
    });
    const unsubscribeOcrStatus = window.ocrApi.onOcrStatus((status) => {
      setRetryStatus(status.message);
    });
    return () => {
      unsubscribeWindowState();
      unsubscribeOcrStatus();
    };
  }, []);

  const runExtraction = useCallback(
    async (targetImage: CapturedImage) => {
      if (isExtractingRef.current) return;
      isExtractingRef.current = true;
      setError(null);
      setRetryStatus(null);
      setIsExtracting(true);
      try {
        const result = await window.ocrApi.extractText({
          dataUrl: targetImage.dataUrl,
          mimeType: targetImage.mimeType,
          mode,
          model,
          customPrompt: mode === 'custom' ? customPrompt : undefined,
          source: targetImage.source
        });
        setExtractedText(result.text);
        setLastResult(result);
        setActiveHistoryId(result.historyItemId);
        await refreshHistory();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al extraer el texto.');
      } finally {
        isExtractingRef.current = false;
        setRetryStatus(null);
        setIsExtracting(false);
      }
    },
    [customPrompt, mode, model, refreshHistory]
  );

  const acceptCapturedImage = useCallback(
    (captured: CapturedImage) => {
      setImage(captured);
      setError(null);
      setActiveHistoryId(undefined);
      if (windowState.mode === 'floating') {
        void window.ocrApi.setWindowMode('floating', true).then(setWindowState);
      }

      if (settings.autoRunOnCapture) {
        if (!settings.hasApiKey) {
          setError('Auto-ejecución omitida: configura tu GEMINI_API_KEY en Ajustes.');
          return;
        }
        if (mode === 'custom' && !customPrompt.trim()) {
          setError(
            'Auto-ejecución omitida: escribe o guarda un prompt personalizado primero.'
          );
          return;
        }
        void runExtraction(captured);
      }
    },
    [
      customPrompt,
      mode,
      runExtraction,
      settings.autoRunOnCapture,
      settings.hasApiKey,
      windowState.mode
    ]
  );

  useEffect(() => {
    const unsubscribe = window.ocrApi.onCapturedImage((captured) => {
      acceptCapturedImage(captured);
    });
    return unsubscribe;
  }, [acceptCapturedImage]);

  const handlePasteFromClipboard = useCallback(async () => {
    setError(null);
    const captured = await window.ocrApi.captureFromClipboard();
    if (!captured) {
      setError('No hay ninguna imagen en el portapapeles.');
      if (windowState.mode === 'floating' && !windowState.expanded) {
        const next = await window.ocrApi.setWindowMode('floating', true);
        setWindowState(next);
      }
      return;
    }
    acceptCapturedImage(captured);
  }, [acceptCapturedImage, windowState.expanded, windowState.mode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
        const target = event.target as HTMLElement | null;
        if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
          return;
        }
        event.preventDefault();
        void handlePasteFromClipboard();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePasteFromClipboard]);

  const handleStartSnip = async () => {
    setError(null);
    try {
      const captured = await window.ocrApi.startSnip();
      if (captured) {
        acceptCapturedImage(captured);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al capturar la pantalla.');
    }
  };

  const handleOpenFile = async () => {
    setError(null);
    try {
      const captured = await window.ocrApi.captureFromFile();
      if (captured) {
        acceptCapturedImage(captured);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al abrir la imagen.');
    }
  };

  const handleExtract = async () => {
    if (!image) return;
    await runExtraction(image);
  };

  const handleSaveSettings = async (input: SaveSettingsInput) => {
    const updated = await window.ocrApi.saveSettings(input);
    setSettings(updated);
    if (input.defaultMode) {
      setMode(updated.defaultMode);
    }
    if (input.defaultModel) {
      setModel(updated.defaultModel);
    }
    if (typeof input.customPrompt === 'string') {
      setCustomPrompt(updated.customPrompt ?? '');
    }
  };

  const handleToggleAutoRun = (enabled: boolean) => {
    void handleSaveSettings({ autoRunOnCapture: enabled });
  };

  const handleSaveDefaultPrompt = async () => {
    await handleSaveSettings({
      customPrompt,
      defaultMode: 'custom'
    });
  };

  const handleSelectHistory = (item: HistoryItem) => {
    setActiveHistoryId(item.id);
    setExtractedText(item.text);
    setMode(item.mode);
    setModel(item.model);
    if (typeof item.customPrompt === 'string') {
      setCustomPrompt(item.customPrompt);
    }
    setError(null);
    if (item.thumbnailDataUrl) {
      setImage({
        dataUrl: item.thumbnailDataUrl,
        mimeType: 'image/png',
        source: item.source
      });
    }
  };

  const handleDeleteHistory = async (id: string) => {
    await window.ocrApi.deleteHistoryItem(id);
    if (activeHistoryId === id) {
      setActiveHistoryId(undefined);
    }
    await refreshHistory();
  };

  const handleClearHistory = async () => {
    await window.ocrApi.clearHistory();
    setActiveHistoryId(undefined);
    setHistory([]);
  };

  const handleToggleFloatingExpand = async () => {
    const next = await window.ocrApi.setWindowMode('floating', !windowState.expanded);
    setWindowState(next);
  };

  const handleSwitchToFull = async () => {
    const next = await window.ocrApi.setWindowMode('full', false);
    setWindowState(next);
  };

  const handleSwitchToFloating = async () => {
    const next = await window.ocrApi.setWindowMode('floating', Boolean(image || extractedText));
    setWindowState(next);
  };

  const handleOpenSettingsFromFloating = async () => {
    setReturnToFloatingAfterSettings(true);
    const next = await window.ocrApi.setWindowMode('full', false);
    setWindowState(next);
    setSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    setSettingsOpen(false);
    if (returnToFloatingAfterSettings) {
      setReturnToFloatingAfterSettings(false);
      void window.ocrApi
        .setWindowMode('floating', Boolean(image || extractedText))
        .then(setWindowState);
    }
  };

  const handleToggleAlwaysOnTop = async () => {
    const next = await window.ocrApi.setAlwaysOnTop(!windowState.alwaysOnTop);
    setWindowState(next);
  };

  const handleToggleScreenCaptureProtection = () => {
    void handleSaveSettings({
      hideFromScreenCapture: !settings.hideFromScreenCapture
    });
  };

  if (windowState.mode === 'floating') {
    return (
      <FloatingWidget
        expanded={windowState.expanded}
        shortcut={settings.shortcut}
        mode={mode}
        model={model}
        customPrompt={customPrompt}
        image={image}
        extractedText={extractedText}
        lastResult={lastResult}
        isExtracting={isExtracting}
        retryStatus={retryStatus}
        autoRunOnCapture={settings.autoRunOnCapture}
        hideFromScreenCapture={settings.hideFromScreenCapture}
        error={error}
        hasApiKey={settings.hasApiKey}
        onStartSnip={handleStartSnip}
        onPasteClipboard={handlePasteFromClipboard}
        onOpenFile={handleOpenFile}
        onToggleExpand={handleToggleFloatingExpand}
        onOpenFullWindow={handleSwitchToFull}
        onToggleScreenCaptureProtection={handleToggleScreenCaptureProtection}
        onOpenSettings={handleOpenSettingsFromFloating}
        onClose={() => void window.ocrApi.closeWindow()}
        onModeChange={setMode}
        onModelChange={setModel}
        onCustomPromptChange={setCustomPrompt}
        onSaveDefaultPrompt={handleSaveDefaultPrompt}
        onToggleAutoRun={handleToggleAutoRun}
        onExtract={handleExtract}
        onTextChange={setExtractedText}
        onCopyText={() => window.ocrApi.writeClipboardText(extractedText)}
      />
    );
  }

  return (
    <div className="app-shell">
      <div className="window-titlebar drag-region">
        <div className="window-titlebar-left">
          <span className="window-title-badge">OCR</span>
          <span className="window-title-text">Assistant OCR — Gemini</span>
        </div>

        <div className="window-titlebar-actions no-drag">
          <button
            type="button"
            className="btn btn-ghost btn-titlebar"
            onClick={handleSwitchToFloating}
            title="Volver al modo flotante compacto"
          >
            <PictureInPicture2 size={14} />
            <span>Modo flotante</span>
          </button>

          <button
            type="button"
            className={`btn btn-ghost btn-titlebar ${windowState.alwaysOnTop ? 'btn-pin-active' : ''}`}
            onClick={handleToggleAlwaysOnTop}
            title={windowState.alwaysOnTop ? 'Dejar de fijar encima' : 'Fijar siempre encima'}
          >
            <Pin size={14} />
          </button>

          <button
            type="button"
            className={`btn btn-ghost btn-titlebar ${settings.hideFromScreenCapture ? 'btn-privacy-active' : ''}`}
            onClick={handleToggleScreenCaptureProtection}
            aria-pressed={settings.hideFromScreenCapture}
            title={
              settings.hideFromScreenCapture
                ? 'Oculto en videollamadas y capturas (clic para hacer visible)'
                : 'Visible en videollamadas y capturas (clic para ocultar)'
            }
            aria-label={
              settings.hideFromScreenCapture
                ? 'Oculto en videollamadas y capturas (clic para hacer visible)'
                : 'Visible en videollamadas y capturas (clic para ocultar)'
            }
          >
            {settings.hideFromScreenCapture ? <ShieldCheck size={14} /> : <ShieldOff size={14} />}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-titlebar"
            onClick={() => void window.ocrApi.minimizeWindow()}
            title="Minimizar"
            aria-label="Minimizar ventana"
          >
            <Minus size={14} />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-titlebar"
            onClick={() => void window.ocrApi.toggleMaximizeWindow()}
            title="Maximizar / Restaurar"
            aria-label="Maximizar o restaurar ventana"
          >
            <Square size={12} />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-titlebar btn-close-subtle"
            onClick={() => void window.ocrApi.closeWindow()}
            title="Cerrar"
            aria-label="Cerrar ventana"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <CaptureToolbar
        shortcut={settings.shortcut}
        mode={mode}
        model={model}
        hasImage={Boolean(image)}
        isExtracting={isExtracting}
        onStartSnip={handleStartSnip}
        onPasteClipboard={handlePasteFromClipboard}
        onOpenFile={handleOpenFile}
        onModeChange={setMode}
        onModelChange={setModel}
        onExtract={handleExtract}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="main-layout">
        <HistorySidebar
          items={history}
          activeId={activeHistoryId}
          onSelect={handleSelectHistory}
          onDelete={handleDeleteHistory}
          onClearAll={handleClearHistory}
        />

        <WorkspacePanel
          mode={mode}
          customPrompt={customPrompt}
          image={image}
          extractedText={extractedText}
          lastResult={lastResult}
          isExtracting={isExtracting}
          retryStatus={retryStatus}
          error={error}
          hasApiKey={settings.hasApiKey}
          onCustomPromptChange={setCustomPrompt}
          onSaveDefaultPrompt={handleSaveDefaultPrompt}
          onExtract={handleExtract}
          onTextChange={setExtractedText}
          onCopyText={() => window.ocrApi.writeClipboardText(extractedText)}
          onDropImage={acceptCapturedImage}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={handleCloseSettings}
          onSave={handleSaveSettings}
        />
      )}
    </div>
  );
};
