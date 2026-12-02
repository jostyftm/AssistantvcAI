import React, { useMemo, useState } from 'react';
import { History, Search, Trash2 } from 'lucide-react';
import type { HistoryItem, OcrMode } from '../../shared/types';

interface HistorySidebarProps {
  items: HistoryItem[];
  activeId?: string;
  onSelect: (item: HistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

const MODE_LABELS: Record<OcrMode, string> = {
  plain: 'Texto',
  markdown: 'Markdown',
  table: 'Tabla',
  custom: 'Prompt'
};

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  items,
  activeId,
  onSelect,
  onDelete,
  onClearAll
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.text.toLowerCase().includes(q) ||
        MODE_LABELS[item.mode].toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-title">
          <History size={16} />
          <span>Historial</span>
          <span className="badge">{items.length}</span>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="btn-link danger"
            onClick={onClearAll}
            title="Vaciar historial"
          >
            Limpiar
          </button>
        )}
      </div>

      <div className="search-box">
        <Search size={14} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar en extracciones..."
        />
      </div>

      <div className="history-list">
        {filtered.length === 0 ? (
          <p className="history-empty">
            {items.length === 0
              ? 'Aún no hay extracciones guardadas.'
              : 'Sin coincidencias para tu búsqueda.'}
          </p>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className={`history-item ${activeId === item.id ? 'history-item-active' : ''}`}
              onClick={() => onSelect(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item);
                }
              }}
            >
              <div className="history-item-top">
                <span className="badge">{MODE_LABELS[item.mode]}</span>
                <span className="history-time">
                  {new Date(item.createdAt).toLocaleString('es-ES', {
                    month: 'short',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
                <button
                  type="button"
                  className="history-delete-btn"
                  title="Eliminar registro"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <p className="history-snippet">
                {item.text.slice(0, 110) || '(Sin texto extraído)'}
              </p>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
