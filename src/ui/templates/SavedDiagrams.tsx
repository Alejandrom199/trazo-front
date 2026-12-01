import { activeStorageKind } from '@/core/persistence/indexedDbStorage';
import { faArrowRight, faMagnifyingGlass, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, useState } from 'react';
import { usePersistenceStore } from '@/core/persistence/persistenceStore';
import { diagramRegistry } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { TemplatePreview } from './TemplatePreview';

const PREVIEW = { width: 220, height: 110 };
const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

interface SavedDiagramsProps {
  /** Justo antes de abrir uno (p. ej. para guardar el que se deja). */
  onBeforeOpen?: () => void;
  onOpened: () => void;
  /**
   * En el inicio de «Nuevo» se muestran solo los más recientes y «Ver todos»
   * lleva a la vista completa (con buscador): así, con muchos guardados, crear en
   * blanco y los ejemplos no quedan al fondo.
   */
  limit?: number;
  onShowAll?: () => void;
}

const STORAGE_NOTE: Record<string, string> = {
  indexedDB: 'Se guardan en IndexedDB de este navegador, sin el límite de ~5 MB de localStorage. Para llevarlos a otro equipo, expórtalos desde Archivo.',
  localStorage: 'Se guardan en localStorage de este navegador (límite de unos 5 MB). Para llevarlos a otro equipo, expórtalos desde Archivo.',
};

/** "Tus diagramas": los guardados en este navegador (los más recientes primero), para reabrirlos o borrarlos. */
export function SavedDiagrams({ onBeforeOpen, onOpened, limit, onShowAll }: SavedDiagramsProps) {
  const repository = usePersistenceStore((state) => state.repository);
  const summaries = usePersistenceStore((state) => state.summaries);
  const refresh = usePersistenceStore((state) => state.refresh);
  const openId = useDiagramStore((state) => state.diagram?.id);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const showsAll = limit === undefined;

  const matching = useMemo(() => {
    const text = query.trim().toLowerCase();
    return text ? summaries.filter((summary) => (summary.name || 'Sin título').toLowerCase().includes(text)) : summaries;
  }, [summaries, query]);
  const visible = showsAll ? matching : matching.slice(0, limit);

  // Se cargan completos solo los visibles, para dibujar su miniatura; los ilegibles se omiten.
  const saved = useMemo(
    () =>
      visible
        .map((summary) => ({ summary, diagram: repository?.load(summary.id) ?? null }))
        .filter((entry) => entry.diagram && diagramRegistry.has(entry.diagram.diagramType)),
    [visible, repository],
  );

  if (!repository || summaries.length === 0) return null;

  function remove(id: string) {
    repository?.remove(id);
    refresh();
    setConfirmingId(null);
    // Borrar el diagrama abierto deja el lienzo en blanco, para que el guardado automático no lo reviva.
    if (id === openId) useDiagramStore.getState().newDiagram({ diagramType: 'activity', name: 'Diagrama sin título' });
  }

  return (
    <section className="mb-7">
      <div className="mb-3 flex items-center gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">
          Tus diagramas <span className="font-normal normal-case tracking-normal">({summaries.length})</span>
        </h3>
        {STORAGE_NOTE[activeStorageKind() ?? 'localStorage'] && (
          <span className="text-[11px] text-ink-400" title={STORAGE_NOTE[activeStorageKind() ?? 'localStorage']}>
            {activeStorageKind() === 'indexedDB' ? 'En este navegador · IndexedDB' : 'En este navegador · localStorage'}
          </span>
        )}
        {!showsAll && summaries.length > limit && onShowAll && (
          <button type="button" onClick={onShowAll} className="ml-auto flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
            Ver todos
            <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
          </button>
        )}
      </div>
      {showsAll && (
        <label className="mb-4 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/15">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-xs text-ink-400" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre…"
            aria-label="Buscar en tus diagramas"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
          />
        </label>
      )}
      {showsAll && saved.length === 0 && <p className="text-sm text-ink-600">Ningún diagrama se llama así.</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {saved.map(({ summary, diagram }) => {
          const module = diagramRegistry.get(diagram!.diagramType);
          const isOpen = summary.id === openId;
          return (
            <div key={summary.id} className="group relative overflow-hidden rounded-xl border border-line bg-surface hover:border-accent/40">
              <button
                type="button"
                onClick={() => {
                  onBeforeOpen?.();
                  useDiagramStore.getState().openDiagram(diagram!);
                  onOpened();
                }}
                className="block w-full text-left"
              >
                <div className="flex h-[110px] items-center justify-center border-b border-line bg-canvas">
                  <TemplatePreview diagram={diagram!} module={module} {...PREVIEW} />
                </div>
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-medium text-ink-900 group-hover:text-accent">{summary.name || 'Sin título'}</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
                    {isOpen && <span className="rounded-full bg-accent-soft px-1.5 py-px font-medium text-accent">Abierto</span>}
                    {dateFormat.format(new Date(summary.updatedAt))}
                  </p>
                </div>
              </button>

              {confirmingId === summary.id ? (
                // «Eliminar» va a la derecha, donde estaba el tacho: confirmar no obliga a mover el ratón.
                <div className="absolute top-1 right-1 flex items-center gap-1 rounded-lg border border-line bg-surface p-1 shadow-panel">
                  <button type="button" onClick={() => setConfirmingId(null)} className="rounded-md px-2 py-1 text-[11px] text-ink-600 hover:bg-canvas">
                    Cancelar
                  </button>
                  <button type="button" onClick={() => remove(summary.id)} className="rounded-md bg-danger px-2 py-1 text-[11px] font-medium text-white">
                    Eliminar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingId(summary.id)}
                  aria-label={`Eliminar «${summary.name}»`}
                  className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-lg bg-surface/90 text-ink-400 opacity-100 shadow-sm hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                >
                  <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
