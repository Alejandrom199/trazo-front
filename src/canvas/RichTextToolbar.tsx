import {
  faAlignCenter, faAlignJustify, faAlignLeft, faAlignRight, faArrowDown, faArrowsUpDown, faArrowUp, faMinus, faPlus, faSquareRootVariable, type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState, type ReactNode, type Ref } from 'react';
import type { DiagramNode, TextMark } from '@/core/model';
import { readNumberProperty, readSelectProperty, type NodeKind, type NumberPropertyDefinition, type SelectPropertyDefinition } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { TEXT_FORMATS } from './textFormat';

const ALIGN_ICONS: Record<string, IconDefinition> = {
  left: faAlignLeft, center: faAlignCenter, right: faAlignRight, justify: faAlignJustify,
  top: faArrowUp, middle: faArrowsUpDown, bottom: faArrowDown,
};

const FONT_STEP = 2;

interface RichTextToolbarProps {
  containerRef: Ref<HTMLDivElement>;
  node: DiagramNode;
  kind: NodeKind;
  onInsertEquation: () => void;
  onDone: () => void;
}

/** Barra que acompaña al texto mientras se escribe: formato de lo seleccionado y alineación y tamaño de todo el texto. */
export function RichTextToolbar({ containerRef, node, kind, onInsertEquation, onDone }: RichTextToolbarProps) {
  const active = useActiveFormats();
  const propertyOf = (key: string) => kind.properties.find((property) => property.key === key);
  const fontSize = propertyOf('fontSize') as NumberPropertyDefinition | undefined;
  const alignments = [propertyOf('align'), propertyOf('verticalAlign')].filter((property) => property !== undefined) as SelectPropertyDefinition[];
  const write = (key: string, value: unknown) => useDiagramStore.getState().updateNode(node.id, { props: { ...node.props, [key]: value } });
  const size = fontSize && readNumberProperty(node, fontSize);
  const resize = (step: number) => fontSize && size !== undefined && write(fontSize.key, Math.min(fontSize.max, Math.max(fontSize.min, size + step)));

  return (
    <div
      ref={containerRef}
      role="toolbar"
      aria-label="Formato del texto"
      // Que pulsar un botón no le quite el cursor al texto.
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={(event) => event.stopPropagation()}
      className="nodrag nopan nowheel nokey glass-panel flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-xl p-1 max-md:bg-surface!"
    >
      {TEXT_FORMATS.map(({ mark, label, icon, command, key }) => (
        <ToolbarButton key={mark} label={key ? `${label} (Ctrl+${key.toUpperCase()})` : label} pressed={active.has(mark)} onClick={() => document.execCommand(command)}>
          <FontAwesomeIcon icon={icon} />
        </ToolbarButton>
      ))}
      {alignments.map((property) => (
        <div key={property.key} role="group" aria-label={property.label} className="flex items-center gap-0.5">
          <Divider />
          {property.options.map((option) => (
            <ToolbarButton key={option.value} label={`${property.label}: ${option.label.toLowerCase()}`} pressed={readSelectProperty(node, property) === option.value} onClick={() => write(property.key, option.value)}>
              <FontAwesomeIcon icon={ALIGN_ICONS[option.value] ?? faAlignLeft} />
            </ToolbarButton>
          ))}
        </div>
      ))}
      {fontSize && (
        <>
          <Divider />
          <ToolbarButton label="Reducir el texto" onClick={() => resize(-FONT_STEP)}>
            <FontAwesomeIcon icon={faMinus} />
          </ToolbarButton>
          <span className="min-w-6 text-center text-xs text-ink-600 tabular-nums">{size}</span>
          <ToolbarButton label="Agrandar el texto" onClick={() => resize(FONT_STEP)}>
            <FontAwesomeIcon icon={faPlus} />
          </ToolbarButton>
        </>
      )}
      <Divider />
      <button type="button" onClick={onInsertEquation} title="Insertar una ecuación en el cursor" className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-ink-600 hover:bg-raised hover:text-ink-900">
        <FontAwesomeIcon icon={faSquareRootVariable} />
        <span className="max-[389px]:sr-only">Ecuación</span>
      </button>
      <button type="button" onClick={onDone} title="Guardar (Ctrl+Enter)" className="ml-0.5 h-8 rounded-lg bg-brand px-3 text-xs font-medium text-white">
        Listo
      </button>
    </div>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-line max-md:hidden" aria-hidden />;

function ToolbarButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={onClick}
      className={`flex size-8 items-center justify-center rounded-lg text-xs ${pressed ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'}`}
    >
      {children}
    </button>
  );
}

/** Formatos puestos donde está el cursor. */
function useActiveFormats(): ReadonlySet<TextMark> {
  const [active, setActive] = useState<ReadonlySet<TextMark>>(new Set());
  useEffect(() => {
    const read = () => setActive(new Set(TEXT_FORMATS.filter(({ command }) => document.queryCommandState(command)).map(({ mark }) => mark)));
    read();
    document.addEventListener('selectionchange', read);
    // Poner un formato sin nada seleccionado no mueve el cursor, pero sí cambia lo que se escribirá.
    document.addEventListener('input', read);
    document.addEventListener('click', read);
    return () => {
      document.removeEventListener('selectionchange', read);
      document.removeEventListener('input', read);
      document.removeEventListener('click', read);
    };
  }, []);
  return active;
}
