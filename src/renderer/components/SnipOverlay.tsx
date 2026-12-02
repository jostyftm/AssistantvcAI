import React, { useEffect, useRef, useState } from 'react';
import type { CropRect, SnipPayload } from '../../shared/types';

interface DragState {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

function toNormalizedRect(drag: DragState): CropRect {
  return {
    x: Math.min(drag.startX, drag.currentX),
    y: Math.min(drag.startY, drag.currentY),
    width: Math.abs(drag.currentX - drag.startX),
    height: Math.abs(drag.currentY - drag.startY)
  };
}

export const SnipOverlay: React.FC = () => {
  const [payload, setPayload] = useState<SnipPayload | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    let active = true;
    void window.ocrApi.getSnipPayload().then((data) => {
      if (active && data) {
        setPayload(data);
      }
    });

    const unsubscribe = window.ocrApi.onSnipInit((data) => {
      if (active) {
        setPayload(data);
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        window.ocrApi.cancelSnip();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    draggingRef.current = true;
    setDrag({
      startX: event.clientX,
      startY: event.clientY,
      currentX: event.clientX,
      currentY: event.clientY
    });
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setDrag((prev) =>
      prev
        ? {
            ...prev,
            currentX: event.clientX,
            currentY: event.clientY
          }
        : null
    );
  };

  const handleMouseUp = () => {
    if (!draggingRef.current || !drag) return;
    draggingRef.current = false;
    const rect = toNormalizedRect(drag);
    if (rect.width >= 4 && rect.height >= 4) {
      window.ocrApi.submitSnipRect(rect);
    } else {
      setDrag(null);
    }
  };

  const selection = drag ? toNormalizedRect(drag) : null;
  const hasSelection = Boolean(selection && selection.width > 1 && selection.height > 1);

  return (
    <div
      className="snip-overlay"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {payload && (
        <img
          src={payload.dataUrl}
          alt="Captura de pantalla"
          className="snip-backdrop-image"
          draggable={false}
        />
      )}
      {!hasSelection && <div className="snip-dim-layer" />}

      <div className="snip-banner">
        <span>Arrastra para seleccionar el área · Esc para cancelar</span>
        <button
          type="button"
          className="snip-cancel-btn"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => window.ocrApi.cancelSnip()}
        >
          Cancelar
        </button>
      </div>

      {hasSelection && selection && (
        <div
          className="snip-selection"
          style={{
            left: `${selection.x}px`,
            top: `${selection.y}px`,
            width: `${selection.width}px`,
            height: `${selection.height}px`
          }}
        >
          <span className="snip-dimensions">
            {Math.round(selection.width)} × {Math.round(selection.height)} px
          </span>
        </div>
      )}
    </div>
  );
};
