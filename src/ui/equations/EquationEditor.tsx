import { MathfieldElement } from 'mathlive';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { keepingAlignment } from '@/canvas/attachmentActions';
import { useInlineEquationStore, type InlineEquation } from '@/canvas/inlineEquationStore';
import type { DiagramEdge, DiagramNode } from '@/core/model';
import { mergedHost, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { renderLatex } from '@/core/utils/latex';
import { EQUATION_GROUPS, previewLatex, SCRIPT_ITEMS, type EquationItem } from './equationCatalog';
import { fittedBox } from './equationBox';
import { editMatrix, type MatrixCommand } from './matrixLatex';

// Las fuentes las trae la hoja de KaTeX (latex.ts), que son las mismas, y el editor no hace sonidos: que no pida archivos.
MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;

const WIDTH = 660;
const VIEWPORT_MARGIN = 12;
/** Separación entre el panel y la ecuación que se edita. */
const NODE_GAP = 20;
/** Cuánto puede crecer el campo al escribir una ecuación alta. */
const FIELD_GROWTH = 60;

const ROW_COMMANDS = [
  { command: 'addRow', label: '+ Fila' },
  { command: 'addColumn', label: '+ Columna' },
  { command: 'removeRow', label: '− Fila' },
  { command: 'removeColumn', label: '− Columna' },
] as const satisfies readonly { command: MatrixCommand; label: string }[];

/** Lo que se edita: una ecuación del lienzo, el texto de una flecha o una ecuación dentro de un texto que se está escribiendo. */
export type EquationTarget = { kind: 'node'; node: DiagramNode } | { kind: 'edge'; edge: DiagramEdge } | { kind: 'inline'; equation: InlineEquation };

const latexOf = (target: EquationTarget): string => (target.kind === 'node' ? target.node.label : target.kind === 'edge' ? target.edge.label : target.equation.latex);

/**
 * Editor visual de ecuaciones: se elige una estructura o un símbolo y se rellenan sus
 * cuadritos, sin saber LaTeX (que también se puede escribir abajo). Enter o un clic
 * fuera guardan; Escape descarta. Al guardar, la caja se ajusta a la ecuación.
 */
export default function EquationEditor({ target, module }: { target: EquationTarget; module: DiagramModule }) {
  const initialLatex = latexOf(target);
  const panel = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const probe = useRef<MathfieldElement | null>(null);
  const [latex, setLatex] = useState(initialLatex);
  const [groupId, setGroupId] = useState(EQUATION_GROUPS[0]!.id);
  const group = EQUATION_GROUPS.find((candidate) => candidate.id === groupId) ?? EQUATION_GROUPS[0]!;
  const position = usePanelPosition(() => anchorOf(module, target), panel);

  /** El texto que la contiene se sigue escribiendo: solo se cierra este panel. */
  const finishInline = (equation: InlineEquation, notify: () => void) => {
    // El clic fuera y el botón pueden avisar a la vez: cuenta el primero.
    if (useInlineEquationStore.getState().equation !== equation) return;
    useInlineEquationStore.getState().close();
    notify();
  };
  const close = () => {
    if (target.kind === 'inline') return finishInline(target.equation, target.equation.onCancel);
    // Quita de edición tanto un nodo como una flecha.
    useDiagramStore.getState().startEditing(null);
    if (target.kind === 'node') removeIfEmpty(target.node.id);
  };
  const save = () => {
    const written = (field.current?.getValue('latex') ?? initialLatex).trim();
    if (target.kind === 'inline') return finishInline(target.equation, () => target.equation.onSave(written));
    if (target.kind === 'node') saveEquation(module, target.node.id, written);
    else if (written !== target.edge.label) useDiagramStore.getState().updateEdge(target.edge.id, { label: written });
    close();
  };
  // Los listeners se registran una vez; así siempre llaman a la versión actual.
  const actions = useRef({ save, close });
  actions.current = { save, close };

  useEffect(() => {
    const mathfield = new MathfieldElement({ mathVirtualKeyboardPolicy: 'manual' });
    mathfield.setAttribute('aria-label', 'Ecuación');
    mathfield.className = 'trazo-math-field';
    slot.current!.append(mathfield);
    mathfield.menuItems = [];
    // Sin esto, la barra espaciadora no escribe nada y saca el cursor de la celda o fracción.
    mathfield.mathModeSpace = '\\:';
    mathfield.value = initialLatex;
    field.current = mathfield;
    const hidden = new MathfieldElement({ mathVirtualKeyboardPolicy: 'manual' });
    hidden.className = 'invisible absolute size-0 overflow-hidden';
    hidden.inert = true;
    slot.current!.append(hidden);
    probe.current = hidden;

    const onInput = () => setLatex(mathfield.getValue('latex'));
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      // Mientras escribe una orden (\alpha), Enter y Escape son del campo.
      if (mathfield.mode === 'latex' || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') actions.current.save();
      else actions.current.close();
    };
    mathfield.addEventListener('input', onInput);
    mathfield.addEventListener('keydown', onKeyDown, true);
    mathfield.focus();
    // Una estructura recién agregada empieza en su primer cuadrito.
    if (initialLatex.includes('\\placeholder')) {
      mathfield.executeCommand('moveToMathfieldStart');
      mathfield.executeCommand('moveToNextPlaceholder');
    } else {
      mathfield.executeCommand('moveToMathfieldEnd');
    }
    return () => {
      mathfield.remove();
      hidden.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se monta una vez por ecuación (key en EquationEditorHost)
  }, []);

  useEffect(() => {
    const saveOnOutsideClick = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node)) actions.current.save();
    };
    window.addEventListener('pointerdown', saveOnOutsideClick, true);
    return () => window.removeEventListener('pointerdown', saveOnOutsideClick, true);
  }, []);

  // Recién abierto, el campo tarda un instante en recibir el cursor: Escape cierra igual desde el principio.
  useLayoutEffect(() => {
    const closeBeforeFocus = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || panel.current?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
      actions.current.close();
    };
    window.addEventListener('keydown', closeBeforeFocus, true);
    return () => window.removeEventListener('keydown', closeBeforeFocus, true);
  }, []);

  function insert(item: EquationItem) {
    field.current?.insert(item.latex, { format: 'latex', selectionMode: 'placeholder', focus: true });
    setLatex(field.current?.getValue('latex') ?? '');
  }

  /** Lo seleccionado pasa a ser el subíndice o superíndice de lo que tiene delante; sin selección, deja el cuadrito para escribirlo. */
  function insertScript(item: EquationItem) {
    const mathfield = field.current;
    if (!mathfield) return;
    const selected = mathfield.selectionIsCollapsed ? '' : mathfield.getValue(mathfield.selection, 'latex').trim();
    // Un cuadrito vacío también aparece seleccionado, pero no hay nada que mover.
    if (!selected || selected.includes('\\placeholder')) return insert(item);
    mathfield.executeCommand('deleteBackward');
    insert({ ...item, latex: item.latex.replace('#?', () => selected) });
  }

  function changeMatrix(command: MatrixCommand) {
    if (!field.current || !probe.current) return;
    applyMatrixCommand(field.current, probe.current, command);
    setLatex(field.current.getValue('latex'));
  }

  function writeLatex(value: string) {
    setLatex(value);
    field.current?.setValue(value, { silenceNotifications: true });
  }

  function onKeyDown(event: KeyboardEvent) {
    // Los atajos del lienzo (Supr, Ctrl+Z…) no deben actuar mientras se escribe aquí.
    event.stopPropagation();
    if (event.key === 'Escape') close();
  }

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Editor de ecuaciones"
      onKeyDown={onKeyDown}
      // nokey: React Flow tampoco atiende el teclado aquí.
      className="nokey glass-panel fixed z-50 flex flex-col gap-2.5 rounded-xl p-3"
      style={{ width: WIDTH, maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`, ...position }}
    >
      <div ref={slot} className="min-h-[74px] rounded-lg border border-line bg-surface focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/15" />

      <div role="group" aria-label="Subíndices y superíndices" className="flex flex-wrap items-center gap-1">
        {SCRIPT_ITEMS.map((item) => (
          <button
            key={item.latex}
            type="button"
            onPointerDown={keepFieldFocus}
            onMouseDown={keepFieldFocus}
            onClick={() => insertScript(item)}
            className="flex h-8 items-center gap-2 rounded-md border border-line/70 bg-surface px-2.5 text-xs text-ink-900 hover:border-accent/50 hover:text-accent"
          >
            <span className="pointer-events-none text-[15px]" aria-hidden dangerouslySetInnerHTML={{ __html: renderLatex(previewLatex(item), { displayMode: false }) }} />
            {item.name}
          </button>
        ))}
      </div>

      <div role="tablist" aria-label="Grupos de símbolos" className="flex flex-wrap gap-1">
        {EQUATION_GROUPS.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === group.id}
            onPointerDown={keepFieldFocus}
            onClick={() => setGroupId(id)}
            className={`h-7 rounded-md px-2 text-xs font-medium ${id === group.id ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'}`}
          >
            {title}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={group.title} className="h-36 overflow-y-auto">
        <div className="flex flex-wrap gap-1">
          {group.items.map((item) => (
            <SymbolButton key={item.latex} item={item} onInsert={() => insert(item)} />
          ))}
        </div>
        {group.hasRows && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[11px] text-ink-400">Junto a la celda del cursor:</span>
            {ROW_COMMANDS.map(({ command, label }) => (
              <SmallButton
                key={command}
                onClick={() => changeMatrix(command)}
              >
                {label}
              </SmallButton>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-line/70 pt-2.5">
        <input
          value={latex}
          onChange={(event) => writeLatex(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && save()}
          aria-label="LaTeX"
          placeholder="O escribe LaTeX aquí"
          spellCheck={false}
          className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink-600 outline-none placeholder:text-ink-400 focus:border-accent/50"
        />
        <button type="button" onClick={close} className="h-8 rounded-lg px-3 text-sm text-ink-600 hover:bg-raised hover:text-ink-900">
          Cancelar
        </button>
        <button type="button" onClick={save} className="h-8 rounded-lg bg-brand px-4 text-sm font-medium text-white">
          Listo
        </button>
      </div>
      <p className="text-[11px] text-ink-400">Selecciona algo ya escrito y pulsa Subíndice o Superíndice para bajarlo o subirlo · La flecha derecha sale del subíndice · Tab pasa al siguiente cuadrito · Enter guarda · Esc cancela</p>
    </div>
  );
}

/** Símbolo que nadie escribe: marca un punto de la ecuación en el campo de sondeo. */
const MARK = '\\Game';

/**
 * Cambia la matriz del cursor. MathLive cuenta el cursor en símbolos y el cambio se hace
 * sobre el LaTeX: para pasar de uno a otro se marca el punto en `probe`, un campo oculto,
 * y así el historial de deshacer del campo visible solo ve el resultado.
 */
function applyMatrixCommand(field: MathfieldElement, probe: MathfieldElement, command: MatrixCommand): void {
  probe.setValue(field.getValue('latex'), { silenceNotifications: true });
  probe.position = field.position;
  probe.insert(MARK, { format: 'latex', insertionMode: 'insertAfter', silenceNotifications: true });
  const marked = probe.getValue('latex');
  const caret = marked.indexOf(MARK);
  if (caret < 0) return;

  const edit = editMatrix(marked.replace(MARK, ''), caret, command);
  field.focus();
  if (!edit) return;
  field.setValue(edit.latex);

  probe.setValue(`${edit.latex.slice(0, edit.caret)}${MARK} ${edit.latex.slice(edit.caret)}`, { silenceNotifications: true });
  for (let offset = 1; offset <= probe.lastOffset; offset += 1) {
    if (probe.getValue(offset - 1, offset, 'latex').trim() !== MARK) continue;
    // Un cuadrito queda seleccionado: lo que se escriba lo reemplaza.
    field.selection = { ranges: [[offset - 1, edit.isBlank ? offset : offset - 1]] };
    return;
  }
}

/** Que pulsar un botón no le quite el cursor a la ecuación. */
const keepFieldFocus = (event: { preventDefault: () => void }) => event.preventDefault();

function SymbolButton({ item, onInsert }: { item: EquationItem; onInsert: () => void }) {
  const markup = useMemo(() => renderLatex(previewLatex(item), { displayMode: false }), [item]);
  return (
    <button
      type="button"
      title={item.name}
      aria-label={item.name}
      onPointerDown={keepFieldFocus}
      onMouseDown={keepFieldFocus}
      onClick={onInsert}
      className="flex h-11 min-w-11 items-center justify-center rounded-md border border-line/70 bg-surface px-2 text-[15px] text-ink-900 hover:border-accent/50 hover:text-accent"
    >
      <span className="pointer-events-none" dangerouslySetInnerHTML={{ __html: markup }} />
    </button>
  );
}

function SmallButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onMouseDown={keepFieldFocus} onClick={onClick} className="h-7 rounded-md border border-line px-2 text-xs text-ink-600 hover:border-accent/50 hover:text-accent">
      {children}
    </button>
  );
}

/** Junto a qué se abre el panel: la ecuación (si va encima de una figura, la figura entera) o el texto de la flecha (la flecha, si aún no tiene). */
function anchorOf(module: DiagramModule, target: EquationTarget): Element | null {
  if (target.kind === 'inline') return target.equation.anchor;
  if (target.kind === 'edge') {
    const { id } = target.edge;
    return document.querySelector(`[data-edge-label="${id}"]`) ?? document.querySelector(`.react-flow__edge[data-id="${id}"]`);
  }
  const { diagram } = useDiagramStore.getState();
  const id = (diagram && mergedHost(module, diagram, target.node)?.id) ?? target.node.id;
  return document.querySelector(`.react-flow__node[data-id="${id}"]`);
}

/**
 * Debajo de la figura si cabe; si no, encima, sin salirse de la ventana. El lado se
 * decide al abrir; después solo se corre si la ecuación crece tanto que no cabría.
 */
function usePanelPosition(findAnchor: () => Element | null, panel: { current: HTMLDivElement | null }): CSSProperties {
  const [position, setPosition] = useState<CSSProperties>({ left: VIEWPORT_MARGIN, top: VIEWPORT_MARGIN });
  const initialAnchor = useRef(findAnchor);
  useLayoutEffect(() => {
    const target = initialAnchor.current()?.getBoundingClientRect();
    const element = panel.current;
    if (!target || !element) return;
    const fit = (value: number, size: number, available: number) => Math.max(VIEWPORT_MARGIN, Math.min(value, available - size - VIEWPORT_MARGIN));
    const below = target.bottom + NODE_GAP;
    const fitsBelow = below + element.offsetHeight + FIELD_GROWTH + VIEWPORT_MARGIN <= window.innerHeight;
    const place = () => {
      const { offsetWidth: width, offsetHeight: height } = element;
      const left = fit(target.left + target.width / 2 - width / 2, width, window.innerWidth);
      setPosition(fitsBelow ? { left, top: fit(below, height, window.innerHeight) } : { left, bottom: fit(window.innerHeight - target.top + NODE_GAP, height, window.innerHeight) });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => observer.disconnect();
  }, [panel]);
  return position;
}

/** Guarda la ecuación y ajusta su caja a lo que ocupa, sin mover su centro (o su alineación, si está en una figura). Un solo paso de deshacer. */
function saveEquation(module: DiagramModule, nodeId: string, latex: string): void {
  const { diagram, updateNode } = useDiagramStore.getState();
  const node = diagram?.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return;
  keepingAlignment(module, () => updateNode(nodeId, { label: latex, ...fittedBox({ ...node, label: latex }) }));
}

/** Una ecuación que queda sin nada escrito se quita, para no dejar cajas vacías. Lo demás sigue seleccionado. */
function removeIfEmpty(nodeId: string): void {
  const { diagram, selection, removeElements, setSelection } = useDiagramStore.getState();
  const node = diagram?.nodes.find((candidate) => candidate.id === nodeId);
  if (!node || node.locked || node.label.trim()) return;
  removeElements({ nodeIds: [nodeId], edgeIds: [] });
  setSelection({ ...selection, nodeIds: selection.nodeIds.filter((id) => id !== nodeId) });
}
