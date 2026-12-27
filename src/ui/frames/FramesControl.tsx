import { faArrowDown, faArrowUp, faClone, faCodeCompare, faFilm, faListOl, faPlus, faStar, faTrashCan, faXmark, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { goToFrame } from '@/canvas/framePlayer';
import { openFrameStrip, useFrameStripStore } from '@/canvas/frameStrip';
import { useActiveModule } from '@/canvas/useActiveModule';
import { addFrame, chooseCleanFrame, cleanFrame, copyToEveryFrame, moveFrame, removeFrame, updateFrame, type Diagram, type DiagramFrame, type FrameKind } from '@/core/model';
import { howToStoryboard } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { Field, TextInput } from '@/ui/explanation/formFields';
import { useUiStore } from '@/ui/uiStore';
import { createFrames, createStoryboard } from './createFrames';

/** Botón flotante «Cuadros» y su panel: donde se crean, se nombran, se ordenan y se quitan. Se recorren con FramesBar. */
export function FramesControl() {
  const diagram = useDiagramStore((state) => state.diagram);
  const open = useUiStore((state) => state.framesOpen);
  const setOpen = useUiStore((state) => state.setFramesOpen);
  if (!diagram) return null;

  const count = diagram.frames.length;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="trazo-frames"
        aria-label={count > 0 ? `Cuadros (${count})` : 'Cuadros'}
        title="Cuadros: compara el antes y el después (AS IS / TO BE) o anima el diagrama paso a paso"
        onClick={() => {
          // Aquí se cambia de cuadro: con los del diagrama a la vista se sabe en cuál se está.
          const { openId, showsSteps } = useFrameStripStore.getState();
          if (!open && count > 0 && (openId !== diagram.id || showsSteps)) openFrameStrip(diagram);
          setOpen(!open);
        }}
        className={`glass-panel relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-3 text-[13px] transition-colors sm:px-3.5 ${open ? 'text-accent' : 'text-ink-600 hover:text-ink-900'}`}
      >
        <FontAwesomeIcon icon={faFilm} />
        <span className="hidden sm:inline">Cuadros</span>
        {count > 0 && <span className="hidden rounded-full bg-accent-soft px-1.5 text-[11px] font-semibold text-accent tabular-nums sm:inline">{count}</span>}
      </button>
      {open && (
        <section
          id="trazo-frames"
          aria-label="Cuadros del diagrama"
          className="glass-panel absolute top-[3.25rem] right-0 z-10 flex max-h-[min(44rem,calc(100dvh-var(--bottom-bars,0px)-10.5rem))] w-88 max-w-[calc(100vw-1.5rem)] flex-col rounded-xl"
        >
          <header className="flex shrink-0 items-center justify-between border-b border-line/70 py-1 pr-1.5 pl-3.5">
            <p className="text-sm font-semibold text-ink-900">Cuadros</p>
            <button type="button" aria-label="Cerrar cuadros" onClick={() => setOpen(false)} className="flex size-9 items-center justify-center rounded-md text-ink-400 hover:bg-raised hover:text-ink-900">
              <FontAwesomeIcon icon={faXmark} className="text-xs" />
            </button>
          </header>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">{count === 0 ? <FirstFrames diagram={diagram} /> : <FrameList diagram={diagram} />}</div>
        </section>
      )}
    </div>
  );
}

const USES: { kind: FrameKind; title: string; text: string; icon: IconDefinition }[] = [
  { kind: 'comparison', title: 'AS IS / TO BE', text: 'Cómo está hoy y cómo quedará. Se marca lo nuevo, lo que cambia y lo que se retira.', icon: faCodeCompare },
  { kind: 'animation', title: 'Cuadros para animar', text: 'Paso a paso. Al reproducirlos, las figuras se mueven solas de un cuadro al siguiente.', icon: faFilm },
];

function FirstFrames({ diagram }: { diagram: Diagram }) {
  const module = useActiveModule();
  // Los del propio tipo y, si tiene «Cómo se hace», sus pasos.
  const storyboards = [module?.storyboard, module?.howTo && howToStoryboard(module.howTo)].filter((storyboard) => storyboard !== undefined);
  return (
    <>
      <p className="text-xs leading-relaxed text-ink-600">El mismo diagrama en momentos distintos. Lo que ya dibujaste será el primer cuadro; el segundo empieza igual y ahí haces los cambios.</p>
      {storyboards.map(({ title, text, scenes: scenesOf }) => {
        const scenes = scenesOf(diagram);
        if (scenes === null) return null;
        const isMissing = typeof scenes === 'string';
        return <StartOption key={title} title={title} text={isMissing ? `Todavía no se puede: ${scenes}` : text} icon={faListOl} onClick={isMissing ? undefined : () => createStoryboard(scenes)} />;
      })}
      {USES.map(({ kind, ...option }) => <StartOption key={kind} {...option} onClick={() => createFrames(kind)} />)}
    </>
  );
}

/** Una forma de empezar; sin `onClick`, todavía no está disponible. */
function StartOption({ title, text, icon, onClick }: { title: string; text: string; icon: IconDefinition; onClick: (() => void) | undefined }) {
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className="flex w-full items-start gap-3 rounded-lg border border-line bg-surface p-3 text-left transition-colors hover:border-accent/50 disabled:cursor-not-allowed disabled:border-dashed disabled:hover:border-line">
      <FontAwesomeIcon icon={icon} className="mt-0.5 w-4 text-accent" />
      <span>
        <span className="block text-[13px] font-semibold text-ink-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">{text}</span>
      </span>
    </button>
  );
}

const change = (operation: (diagram: Diagram) => Diagram) => useDiagramStore.getState().applyChange(operation);

function FrameList({ diagram }: { diagram: Diagram }) {
  return (
    <>
      <ol className="space-y-1.5">
        {diagram.frames.map((frame, index) => (
          <FrameRow key={frame.id} frame={frame} index={index} count={diagram.frames.length} isClean={frame === cleanFrame(diagram)} />
        ))}
      </ol>
      <button type="button" onClick={() => change(addFrame)} className={ACTION}>
        <FontAwesomeIcon icon={faPlus} className="text-[11px]" />
        Agregar un cuadro igual al que ves
      </button>
      <CopySelection />
    </>
  );
}

const ACTION =
  'flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-900 transition-colors hover:border-accent/50 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40';

/** Una fila por cuadro; la del que se ve, abierta para cambiar su nombre, su nota y su puesto. */
function FrameRow({ frame, index, count, isClean }: { frame: DiagramFrame; index: number; count: number; isClean: boolean }) {
  const isShown = frame.content === null;
  if (!isShown) {
    return (
      <li>
        <button type="button" onClick={() => goToFrame(frame.id)} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-3 text-left text-[13px] text-ink-900 transition-colors hover:border-accent/50">
          <span className="w-4 text-center text-xs text-ink-400 tabular-nums">{index + 1}</span>
          <span className="min-w-0 flex-1 truncate">{frame.name}</span>
          {isClean && <CleanMark />}
        </button>
      </li>
    );
  }
  const button = (label: string, icon: IconDefinition, onClick: () => void, disabled = false) => (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="flex size-9 items-center justify-center rounded-md text-xs text-ink-600 transition-colors hover:bg-raised hover:text-ink-900 disabled:opacity-30">
      <FontAwesomeIcon icon={icon} />
    </button>
  );
  return (
    <li aria-current="step" className="space-y-2.5 rounded-lg border border-accent/50 bg-surface p-3">
      <div className="flex items-center gap-1">
        <span className="min-w-0 flex-1 text-[11px] font-semibold tracking-wider text-accent uppercase">Cuadro {index + 1}, a la vista</span>
        {button('Mover antes', faArrowUp, () => change((diagram) => moveFrame(diagram, frame.id, -1)), index === 0)}
        {button('Mover después', faArrowDown, () => change((diagram) => moveFrame(diagram, frame.id, 1)), index === count - 1)}
        {button(count === 2 ? 'Quitar este cuadro y dejar solo el otro' : 'Quitar este cuadro', faTrashCan, () => change((diagram) => removeFrame(diagram, frame.id)))}
      </div>
      {isClean ? (
        <p className="flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent">
          <CleanMark />
          Es el limpio: se ve al abrir, sin nada más.
        </p>
      ) : (
        <button type="button" onClick={() => change((diagram) => chooseCleanFrame(diagram, frame.id))} className={ACTION}>
          <FontAwesomeIcon icon={faStar} className="text-[11px]" />
          Usar como diagrama limpio
        </button>
      )}
      <Field label="Nombre">
        <TextInput value={frame.name} onCommit={(name) => name !== '' && change((diagram) => updateFrame(diagram, frame.id, { name }))} />
      </Field>
      <Field label="Qué se cuenta aquí" hint="Se lee debajo del diagrama, también al reproducir.">
        <TextInput multiline value={frame.note} placeholder="p. ej. La base de datos pasa a la nube" onCommit={(note) => change((diagram) => updateFrame(diagram, frame.id, { note }))} />
      </Field>
    </li>
  );
}

const CleanMark = () => <FontAwesomeIcon icon={faStar} title="Cuadro limpio" className="text-[11px] text-accent" />;

/** Para lo que se olvidó poner desde el principio: evita repetir el cambio cuadro por cuadro. */
function CopySelection() {
  const selection = useDiagramStore((state) => state.selection);
  const isEmpty = selection.nodeIds.length + selection.edgeIds.length === 0;
  return (
    <div>
      <button
        type="button"
        disabled={isEmpty}
        className={ACTION}
        onClick={() => {
          change((diagram) => copyToEveryFrame(diagram, selection));
          useUiStore.getState().showNotice('Lo seleccionado quedó igual en todos los cuadros.');
        }}
      >
        <FontAwesomeIcon icon={faClone} className="text-[11px]" />
        Llevar lo seleccionado a todos los cuadros
      </button>
      {isEmpty && <p className="mt-1.5 text-[11px] leading-relaxed text-ink-400">Selecciona figuras o flechas para que queden igual en todos.</p>}
    </div>
  );
}
