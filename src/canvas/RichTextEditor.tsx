import { NodeToolbar, Position, useReactFlow, useStore } from '@xyflow/react';
import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { readRichText, withRichText, type DiagramNode } from '@/core/model';
import type { NodeKind } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { PHONE_QUERY, useMediaQuery } from '@/ui/useMediaQuery';
import { keepingAlignment } from './attachmentActions';
import { useInlineEquationStore } from './inlineEquationStore';
import { createEquationChip, domToRuns, paintEquationChip, runsToDom } from './richTextDom';
import { RichTextToolbar } from './RichTextToolbar';
import { TEXT_FORMATS } from './textFormat';
import { useActiveModule } from './useActiveModule';

/** Aire entre la barra anclada (teléfonos) y la figura que se escribe. */
const DOCKED_GAP = 12;

/** Sitio que necesita la barra encima de la figura; si no lo hay, va debajo. */
const TOOLBAR_ROOM = 130;

/** Aire entre la barra y los bordes del lienzo o la paleta. */
const TOOLBAR_MARGIN = 8;

/**
 * Escribe el texto de una figura en su sitio, con formato y ecuaciones intercaladas.
 * Enter salta de línea; Ctrl+Enter, «Listo» o un clic fuera guardan; Escape descarta.
 * Mientras se escribe, el contenido es del navegador: React solo lo pone al abrir y lo lee al guardar.
 */
export function RichTextEditor({ node, kind }: { node: DiagramNode; kind: NodeKind }) {
  const module = useActiveModule();
  const field = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const [toolbarSide, setToolbarSide] = useState(Position.Top);
  const [toolbarShift, setToolbarShift] = useState(0);
  const base = kind.richText?.base ?? {};
  const isPhone = useMediaQuery(PHONE_QUERY);
  const canvasTop = useStore((state) => state.domNode?.getBoundingClientRect().top ?? 0);
  const { getViewport, setViewport } = useReactFlow();

  useLayoutEffect(() => {
    const element = field.current!;
    element.replaceChildren(runsToDom(readRichText(node, base)));
    // Que el formato quede en etiquetas (<b>) y no en estilos, que es lo que se lee al guardar.
    document.execCommand('styleWithCSS', false, 'false');
    element.focus({ preventScroll: true });
    window.getSelection()?.selectAllChildren(element);
    if (element.closest('.react-flow__node')!.getBoundingClientRect().top < TOOLBAR_ROOM) setToolbarSide(Position.Bottom);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir: después manda lo que se va escribiendo
  }, []);

  // La barra anclada va siempre arriba: si taparía la figura, el lienzo baja lo justo.
  useLayoutEffect(() => {
    if (!isPhone) return;
    const figureTop = field.current!.closest('.react-flow__node')!.getBoundingClientRect().top;
    const covered = toolbar.current!.getBoundingClientRect().bottom + DOCKED_GAP - figureTop;
    if (covered <= 0) return;
    const viewport = getViewport();
    void setViewport({ ...viewport, y: viewport.y + covered });
  }, [isPhone, getViewport, setViewport]);

  // La barra es más ancha que la figura: cerca de un lado del lienzo se corre para verse entera.
  useLayoutEffect(() => {
    if (isPhone || !toolbar.current) return;
    setToolbarShift(shiftIntoCanvas(toolbar.current));
  }, [isPhone, toolbarSide]);

  function finish(save: boolean) {
    if (finished.current) return;
    finished.current = true;
    if (save) saveText();
    useDiagramStore.getState().startEditing(null);
  }

  /** Guarda el texto y, si la figura lo admite, la hace crecer para que quepa. Un solo paso de deshacer. */
  function saveText() {
    const { diagram, updateNode } = useDiagramStore.getState();
    // Mientras se escribía pudo cambiar su tamaño de letra o su alineación: se parte del nodo de ahora.
    const current = diagram?.nodes.find((candidate) => candidate.id === node.id);
    if (!module || !current || !field.current) return;
    const text = withRichText(current, domToRuns(field.current), base);
    const padding = kind.richText?.growthPadding;
    const needed = padding === undefined || current.locked ? 0 : Math.ceil(field.current.offsetHeight + padding);
    keepingAlignment(module, () => updateNode(node.id, { ...text, size: { ...current.size, height: Math.max(current.size.height, needed) } }));
  }

  // El listener se registra una vez; así siempre llama a la versión actual.
  const finishNow = useRef(finish);
  finishNow.current = finish;
  useEffect(() => {
    const saveOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      // Con el editor de ecuaciones abierto, el clic fuera solo lo cierra a él.
      if (useInlineEquationStore.getState().equation) return;
      if (field.current?.contains(target) || toolbar.current?.contains(target)) return;
      finishNow.current(true);
    };
    window.addEventListener('pointerdown', saveOnOutsideClick, true);
    return () => {
      window.removeEventListener('pointerdown', saveOnOutsideClick, true);
      useInlineEquationStore.getState().close();
    };
  }, []);

  /** Abre el editor de símbolos para una ecuación nueva en el cursor, o para la que se pulsó. */
  function editEquation(chip: HTMLElement | null) {
    const element = field.current!;
    const range = caretIn(element);
    const backToText = () => {
      element.focus({ preventScroll: true });
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    };
    useInlineEquationStore.getState().open({
      latex: chip?.dataset.latex ?? '',
      anchor: chip ?? element,
      onCancel: backToText,
      onSave: (latex) => {
        if (chip && latex) paintEquationChip(chip, latex);
        else if (chip) chip.remove();
        else if (latex) insertChip(range, latex);
        backToText();
      },
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    // Los atajos del lienzo (Supr, Ctrl+Z…) no deben actuar mientras se escribe aquí.
    event.stopPropagation();
    const withCtrl = event.ctrlKey || event.metaKey;
    const format = withCtrl ? TEXT_FORMATS.find(({ key }) => key === event.key.toLowerCase()) : undefined;
    if (format) {
      event.preventDefault();
      document.execCommand(format.command);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (withCtrl) finish(true);
      else document.execCommand('insertLineBreak');
    } else if (event.key === 'Escape') {
      finish(false);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      if (event.shiftKey) unindentRichSelection();
      else document.execCommand('insertText', false, '\t');
    }
  }

  /** Pega solo el texto: el formato de otras páginas no se podría guardar. */
  function onPaste(event: ClipboardEvent) {
    event.preventDefault();
    event.stopPropagation();
    document.execCommand('insertText', false, event.clipboardData.getData('text/plain').replace(/\r\n/g, '\n'));
  }

  function onClick(event: MouseEvent) {
    const chip = (event.target as HTMLElement).closest<HTMLElement>('[data-latex]');
    if (chip) editEquation(chip);
  }

  const formatBar = <RichTextToolbar containerRef={toolbar} node={node} kind={kind} onInsertEquation={() => editEquation(null)} onDone={() => finish(true)} />;

  return (
    <>
      <div
        ref={field}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline
        aria-label={kind.labelCaption ?? 'Texto'}
        data-placeholder="Escribe aquí"
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onClick={onClick}
        onDoubleClick={(event) => event.stopPropagation()}
        // Copiar y cortar son del texto: que no lleguen al portapapeles del lienzo.
        onCopy={(event) => event.stopPropagation()}
        onCut={(event) => event.stopPropagation()}
        // nodrag, nopan, nowheel y nokey: React Flow no mueve, no hace zoom ni atiende el teclado aquí.
        className="trazo-rich-text nodrag nopan nowheel nokey w-full cursor-text break-words whitespace-pre-wrap outline-none select-text"
      />
      {isPhone ? (
        // Es más ancha que la pantalla: anclada al borde del lienzo se parte en filas y se ve entera.
        createPortal(<div className="pointer-events-none fixed inset-x-2 z-30 flex justify-center *:pointer-events-auto" style={{ top: canvasTop + 8 }}>{formatBar}</div>, document.body)
      ) : (
        <NodeToolbar nodeId={node.id} isVisible position={toolbarSide} offset={14}>
          <div style={{ transform: `translateX(${toolbarShift}px)` }}>{formatBar}</div>
        </NodeToolbar>
      )}
    </>
  );
}

/** Cuánto correr la barra, desde donde nace, para que no la corten el borde del lienzo ni la paleta. */
function shiftIntoCanvas(toolbar: HTMLElement): number {
  const canvas = toolbar.closest('.react-flow')?.getBoundingClientRect();
  if (!canvas) return 0;
  const bar = toolbar.getBoundingClientRect();
  const moved = new DOMMatrixReadOnly(getComputedStyle(toolbar.parentElement!).transform).e;
  const panel = document.querySelector('[data-canvas-panel]')?.getBoundingClientRect();
  const besidePanel = panel !== undefined && panel.width > 0 && bar.top < panel.bottom && bar.bottom > panel.top;
  const min = (besidePanel ? panel.right : canvas.left) + TOOLBAR_MARGIN;
  // Entra creciendo desde su centro: su ancho final no es el que se ve en este momento.
  const width = toolbar.offsetWidth;
  const max = canvas.right - TOOLBAR_MARGIN - width;
  const left = bar.left + (bar.width - width) / 2 - moved;
  // Si no cabe entera, manda el lado izquierdo: ahí empiezan los botones.
  return Math.max(min, Math.min(left, max)) - left;
}

/** Quita una tabulación inmediatamente antes del cursor (Shift+Tab). */
function unindentRichSelection() {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount || !selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  if (range.startContainer.nodeType !== Node.TEXT_NODE || range.startOffset === 0) return;
  const text = range.startContainer.textContent ?? '';
  if (text[range.startOffset - 1] !== '\t') return;
  range.setStart(range.startContainer, range.startOffset - 1);
  selection.removeAllRanges();
  selection.addRange(range);
  document.execCommand('delete');
}

/** Lo seleccionado dentro del campo, o su final si el cursor está en otra parte. */
function caretIn(element: HTMLElement): Range {
  const selection = window.getSelection();
  if (selection?.rangeCount && element.contains(selection.anchorNode)) return selection.getRangeAt(0).cloneRange();
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  return range;
}

/** Pone la ecuación en lugar de lo seleccionado, con un espacio detrás para seguir escribiendo. */
function insertChip(range: Range, latex: string): void {
  range.deleteContents();
  const space = document.createTextNode(' ');
  range.insertNode(space);
  range.insertNode(createEquationChip(latex));
  range.setStartAfter(space);
  range.collapse(true);
}
