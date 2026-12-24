import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ArtifactDefinition } from '@/core/model';
import { groupByOrigin, type DiagramModule } from '@/core/registry';
import { EdgeFigure } from '@/ui/artifacts/EdgeFigure';

const FIGURE_BOX = { width: 44, height: 16 };
const MAX_LIST_HEIGHT = 340;
const MARGIN = 8;

interface ListPlace {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

/**
 * Lista para elegir el tipo de una conexión viendo su dibujo (trazo, punta y rombo).
 * Los tipos tomados de otros diagramas van agrupados por su origen.
 */
export function EdgeTypePicker({ module, options, value, onChange }: { module: DiagramModule; options: ArtifactDefinition[]; value: string; onChange: (type: string) => void }) {
  const [place, setPlace] = useState<ListPlace | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = options.find((option) => option.type === value);

  const close = (refocus: boolean) => {
    setPlace(null);
    if (refocus) trigger.current?.focus();
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="Tipo de conexión"
        aria-haspopup="listbox"
        aria-expanded={place !== null}
        title="Cambiar el tipo de conexión"
        onClick={() => setPlace(place ? null : placeFor(trigger.current!))}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          setPlace(placeFor(trigger.current!));
        }}
        className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5 text-left text-sm text-ink-900 outline-none focus-visible:border-accent/50"
      >
        <EdgeFigure kind={module.edgeKinds[value]} box={FIGURE_BOX} />
        <span className="min-w-0 flex-1 truncate">{current?.name}</span>
        <FontAwesomeIcon icon={faChevronDown} className="text-[10px] text-ink-400" />
      </button>
      {place &&
        createPortal(
          <TypeList
            module={module}
            options={options}
            value={value}
            place={place}
            trigger={trigger.current}
            onClose={close}
            onPick={(type) => {
              close(true);
              if (type !== value) onChange(type);
            }}
          />,
          document.body,
        )}
    </>
  );
}

/** Debajo del botón o, si no cabe y arriba hay más sitio, encima. */
function placeFor(button: HTMLElement): ListPlace {
  const box = button.getBoundingClientRect();
  const below = window.innerHeight - box.bottom - MARGIN * 2;
  const above = box.top - MARGIN * 2;
  const opensUp = below < MAX_LIST_HEIGHT && above > below;
  return {
    left: box.left,
    width: box.width,
    maxHeight: Math.min(MAX_LIST_HEIGHT, opensUp ? above : below),
    ...(opensUp ? { bottom: window.innerHeight - box.top + MARGIN / 2 } : { top: box.bottom + MARGIN / 2 }),
  };
}

interface TypeListProps {
  module: DiagramModule;
  options: ArtifactDefinition[];
  value: string;
  place: ListPlace;
  trigger: HTMLElement | null;
  onPick: (type: string) => void;
  onClose: (refocus: boolean) => void;
}

function TypeList({ module, options, value, place, trigger, onPick, onClose }: TypeListProps) {
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);
  const { own, borrowed } = groupByOrigin(module, options);
  const ordered = [...own, ...borrowed.flatMap((group) => group.artifacts)];
  const [active, setActive] = useState(() => Math.max(0, ordered.findIndex((option) => option.type === value)));

  useEffect(() => {
    list.current?.focus();
  }, []);
  // Con llaves: scrollIntoView devuelve una promesa en navegadores recientes, y React la tomaría por la limpieza del efecto.
  useEffect(() => {
    void list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  useEffect(() => {
    const closeOutside = (event: Event) => {
      const target = event.target as Node;
      if (!list.current?.contains(target) && !trigger?.contains(target)) onClose(false);
    };
    const closeOnResize = () => onClose(false);
    window.addEventListener('pointerdown', closeOutside, true);
    window.addEventListener('wheel', closeOutside, true);
    window.addEventListener('resize', closeOnResize);
    return () => {
      window.removeEventListener('pointerdown', closeOutside, true);
      window.removeEventListener('wheel', closeOutside, true);
      window.removeEventListener('resize', closeOnResize);
    };
  }, [onClose, trigger]);

  const onKeyDown = (event: KeyboardEvent) => {
    // Las teclas son de la lista: que Supr o las flechas no lleguen al lienzo.
    event.stopPropagation();
    const last = ordered.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (event.key in moves) setActive(moves[event.key]!);
    else if (event.key === 'Enter' || event.key === ' ') onPick(ordered[active]!.type);
    else if (event.key === 'Escape' || event.key === 'Tab') onClose(true);
    else return;
    event.preventDefault();
  };

  const row = (option: ArtifactDefinition) => {
    const index = ordered.indexOf(option);
    return (
      <div
        key={option.type}
        id={`${listId}-${index}`}
        role="option"
        aria-selected={option.type === value}
        data-active={index === active}
        onPointerEnter={() => setActive(index)}
        onClick={() => onPick(option.type)}
        className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm ${index === active ? 'bg-canvas' : ''} ${
          option.type === value ? 'font-medium text-accent' : 'text-ink-900'
        }`}
      >
        <EdgeFigure kind={module.edgeKinds[option.type]} box={FIGURE_BOX} />
        <span className="min-w-0 flex-1 truncate">{option.name}</span>
      </div>
    );
  };

  return (
    <div
      ref={list}
      role="listbox"
      tabIndex={-1}
      aria-label="Tipos de conexión"
      aria-activedescendant={`${listId}-${active}`}
      onKeyDown={onKeyDown}
      className="fixed z-50 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-panel outline-none"
      style={place}
    >
      {own.map(row)}
      {borrowed.map((group) => (
        <div key={group.diagramType} role="group" aria-label={group.title}>
          <p className="px-2 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400" aria-hidden>
            {group.title}
          </p>
          {group.artifacts.map(row)}
        </div>
      ))}
    </div>
  );
}
