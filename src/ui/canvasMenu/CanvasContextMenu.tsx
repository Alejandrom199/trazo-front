import {
  faAnglesDown,
  faAnglesUp,
  faAngleDown,
  faAngleUp,
  faBezierCurve,
  faBookOpen,
  faCircleInfo,
  faClone,
  faLink,
  faLinkSlash,
  faLock,
  faLockOpen,
  faMagnifyingGlass,
  faObjectGroup,
  faObjectUngroup,
  faPen, faRightLeft, faScissors, faSquareRootVariable,
  faTrashCan,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useContextMenuStore, type CanvasContextMenu as MenuState } from '@/canvas/contextMenuStore';
import { duplicate } from '@/canvas/clipboardActions';
import { acceptsWaypoints, addWaypointAt, canReverseEdge, editEdgeEquation, hasDirection, reverseEdge } from '@/canvas/edgeActions';
import { canGroup, GROUP_SHORTCUT, groupSelection, UNGROUP_SHORTCUT } from '@/canvas/groupActions';
import { LAYER_SHORTCUTS, moveLayers } from '@/canvas/layerActions';
import { canSplitEdge, joinAt, segmentJoints, splitAt } from '@/canvas/splitEdge';
import { placeArtifact, useAddArtifactAtCenter } from '@/canvas/placeArtifact';
import { useActiveModule } from '@/canvas/useActiveModule';
import { ARTIFACT_CATEGORIES, groupOfNode, hasEdgeLock, isEdgeFixed, protectedNodeIds, setLocked, ungroup, type ArtifactDefinition, type Diagram, isEquationLabel } from '@/core/model';
import { attachmentHost, attachmentsOf, attachNodes, attachPlan, detachNodes, displayName, groupByOrigin, originOf, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { ArtifactFigure } from '@/ui/artifacts/ArtifactFigure';
import { ArtifactPopover, type PopoverAnchor } from '@/ui/explanation/ArtifactPopover';
import { searchArtifacts } from '@/ui/palette/artifactSearch';
import { useUiStore } from '@/ui/uiStore';

/**
 * Menú del clic derecho en el lienzo, en un panel de vidrio junto al puntero:
 *   - sobre el fondo: buscador de artefactos; el elegido se crea en el punto del clic.
 *   - sobre un nodo o una flecha: sus acciones (explicar, editar, bloquear, duplicar, capas, eliminar).
 * El doble clic en una flecha que se puede dividir abre el mismo menú en pequeño (brief).
 * Se maneja entero con el teclado: ↑ ↓ para moverse, Enter para elegir, Esc para cerrar.
 */
export function CanvasContextMenu() {
  const menu = useContextMenuStore((state) => state.menu);
  const close = useContextMenuStore((state) => state.close);
  const module = useActiveModule();
  const diagram = useDiagramStore((state) => state.diagram);
  if (!menu || !module || !diagram) return null;

  // key: cada apertura empieza de cero (búsqueda vacía, primera opción marcada).
  const key = `${menu.screen.x},${menu.screen.y}`;
  return menu.target.kind === 'pane' ? (
    <ArtifactPicker key={key} menu={menu} module={module} onClose={close} />
  ) : (
    <ElementActions key={key} menu={menu} module={module} diagram={diagram} onClose={close} />
  );
}

const WIDTH = 320;
const BRIEF_WIDTH = 210;
const VIEWPORT_MARGIN = 12;

/** Panel de vidrio en el punto del menú; si no cabe abajo o a la derecha, se abre hacia el otro lado. */
function MenuShell({
  menu,
  label,
  onClose,
  children,
}: {
  menu: MenuState;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const width = menu.brief ? BRIEF_WIDTH : WIDTH;
  const [position, setPosition] = useState({ left: menu.screen.x, top: menu.screen.y });

  useLayoutEffect(() => {
    const height = ref.current?.offsetHeight ?? 0;
    const { x, y } = menu.screen;
    const left = x + width + VIEWPORT_MARGIN <= window.innerWidth ? x : Math.max(VIEWPORT_MARGIN, x - width);
    const top = y + height + VIEWPORT_MARGIN <= window.innerHeight ? y : Math.max(VIEWPORT_MARGIN, y - height);
    setPosition({ left, top });
  }, [menu.screen, width]);

  useEffect(() => {
    const closeOnEscape = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && onClose();
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      // La explicación que se abre desde el menú (role=dialog) cuenta como parte de él.
      if (!ref.current?.contains(target) && !target.closest('[role="dialog"]')) onClose();
    };
    // Captura: React Flow detiene la propagación de los clics en el lienzo.
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('pointerdown', closeOnOutsideClick, true);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('pointerdown', closeOnOutsideClick, true);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      data-canvas-menu
      onContextMenu={(event) => event.preventDefault()}
      className="glass-panel fixed z-50 flex max-h-[min(460px,calc(100vh-24px))] flex-col overflow-hidden rounded-xl"
      style={{ ...position, width }}
    >
      {children}
    </div>
  );
}

// ── Fondo del lienzo: buscador de artefactos ───────────────────────────────────

interface PickerSection {
  title: string;
  artifacts: ArtifactDefinition[];
}

function ArtifactPicker({ menu, module, onClose }: { menu: MenuState; module: DiagramModule; onClose: () => void }) {
  const addAtCenter = useAddArtifactAtCenter();
  const recentTypes = useUiStore((state) => state.recentArtifacts);
  const rememberArtifact = useUiStore((state) => state.rememberArtifact);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [info, setInfo] = useState<{ artifact: ArtifactDefinition; anchor: PopoverAnchor } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Solo los artefactos que son nodos: las conexiones se crean uniendo nodos.
  const placeable = useMemo(() => module.artifacts.filter((artifact) => module.nodeKinds[artifact.type]), [module]);
  const sections = useMemo(() => buildSections(module, placeable, query, recentTypes), [module, placeable, query, recentTypes]);
  const items = sections.flatMap((section) => section.artifacts);
  const activeIndex = Math.min(active, Math.max(items.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  function add(artifact: ArtifactDefinition) {
    if (menu.flow) placeArtifact(module, artifact.type, menu.flow);
    else addAtCenter(artifact.type);
    rememberArtifact(artifact.type);
    onClose();
  }

  function toggleInfo(index: number) {
    const artifact = items[index];
    const row = listRef.current?.querySelector(`[data-index="${index}"]`);
    if (!artifact || !row) return;
    setInfo(info?.artifact.type === artifact.type ? null : { artifact, anchor: row.getBoundingClientRect() });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((activeIndex + step + items.length) % Math.max(items.length, 1));
      setInfo(null);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const artifact = items[activeIndex];
      if (artifact) add(artifact);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      toggleInfo(activeIndex);
    }
  }

  let index = -1;
  return (
    <MenuShell menu={menu} label="Agregar artefacto" onClose={onClose}>
      <div className="flex items-center gap-2.5 border-b border-line/70 px-3.5 py-2.5">
        <FontAwesomeIcon icon={faMagnifyingGlass} className="text-xs text-ink-400" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setInfo(null);
          }}
          onKeyDown={onKeyDown}
          placeholder="Buscar artefacto…"
          aria-label="Buscar artefacto"
          aria-controls="canvas-menu-results"
          aria-activedescendant={items[activeIndex] ? `canvas-menu-item-${activeIndex}` : undefined}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
        />
      </div>

      <div ref={listRef} id="canvas-menu-results" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {items.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-ink-400">Ningún artefacto coincide con «{query.trim()}».</p>
        )}
        {sections.map((section) => (
          <section key={section.title} className="mb-1 last:mb-0">
            <h3 className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">{section.title}</h3>
            {section.artifacts.map((artifact) => {
              index += 1;
              const itemIndex = index;
              const kind = module.nodeKinds[artifact.type]!;
              const isActive = itemIndex === activeIndex;
              const origin = originOf(module, artifact.type).title;
              return (
                <div
                  key={`${section.title}-${artifact.type}`}
                  id={`canvas-menu-item-${itemIndex}`}
                  data-index={itemIndex}
                  role="option"
                  aria-selected={isActive}
                  onMouseMove={() => itemIndex !== activeIndex && setActive(itemIndex)}
                  onClick={() => add(artifact)}
                  className={`group/item flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-[13px] select-none ${
                    isActive ? 'bg-accent-soft text-accent' : 'text-ink-600'
                  }`}
                >
                  <ArtifactFigure kind={kind} artifactType={artifact.type} box={{ width: 36, height: 24 }} />
                  <span className="min-w-0 flex-1 truncate">{artifact.name}</span>
                  {origin && section.title !== origin && <span className="max-w-24 shrink-0 truncate text-[11px] text-ink-400">{origin}</span>}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Qué es ${artifact.name}`}
                    title="Qué es, por qué se usa y cuándo usarlo (Tab)"
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleInfo(itemIndex);
                    }}
                    className={`flex size-11 shrink-0 items-center justify-center rounded-md transition-colors hover:text-accent ${
                      info?.artifact.type === artifact.type ? 'text-accent' : 'text-ink-400'
                    }`}
                  >
                    <FontAwesomeIcon icon={faCircleInfo} />
                  </button>
                </div>
              );
            })}
          </section>
        ))}
      </div>

      {info && (
        <ArtifactPopover
          artifact={info.artifact}
          anchor={info.anchor}
          footer="Pulsa Enter o haz clic en el artefacto para agregarlo."
          keepOpenOn={(target) => target.closest('[data-canvas-menu]') !== null}
          onClose={() => setInfo(null)}
        />
      )}
    </MenuShell>
  );
}

/**
 * Sin búsqueda: primero los recientes, luego lo propio por categoría y al final lo
 * tomado de otros diagramas, por su origen (diagrama libre).
 * Con búsqueda: una sola lista ordenada por relevancia.
 */
function buildSections(module: DiagramModule, placeable: ArtifactDefinition[], query: string, recentTypes: string[]): PickerSection[] {
  if (query.trim()) return [{ title: 'Resultados', artifacts: searchArtifacts(placeable, query) }];

  const recent = recentTypes
    .map((type) => placeable.find((artifact) => artifact.type === type))
    .filter((artifact): artifact is ArtifactDefinition => artifact !== undefined);
  const { own, borrowed } = groupByOrigin(module, placeable);
  const byCategory = ARTIFACT_CATEGORIES.map(({ category, shortTitle }) => ({
    title: shortTitle,
    artifacts: own.filter((artifact) => artifact.category === category),
  }));
  return [{ title: 'Recientes', artifacts: recent }, ...byCategory, ...borrowed].filter((section) => section.artifacts.length > 0);
}

// ── Nodo o flecha: acciones ────────────────────────────────────────────────────

interface Action {
  id: string;
  label: string;
  icon: IconDefinition;
  /** Atajo equivalente, como recordatorio. */
  shortcut?: string;
  danger?: boolean;
  /** Si no se puede, el motivo (se muestra como pista y la acción queda deshabilitada). */
  disabledReason?: string;
  run: () => void;
}

/** Lo que ofrece el doble clic en una flecha: escribir en ella o dividirla. */
const BRIEF_ACTIONS = ['edit', 'equation', 'split'];

function ElementActions({
  menu,
  module,
  diagram,
  onClose,
}: {
  menu: MenuState;
  module: DiagramModule;
  diagram: Diagram;
  onClose: () => void;
}) {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const available = menu.target.kind === 'pane' ? [] : buildActions(menu, module, diagram);
  const actions = menu.brief ? available.filter((action) => BRIEF_ACTIONS.includes(action.id)) : available;
  const enabled = actions.map((action, index) => (action.disabledReason ? -1 : index)).filter((index) => index >= 0);

  useEffect(() => ref.current?.focus(), []);

  function run(action: Action) {
    if (action.disabledReason) return;
    onClose();
    action.run();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const position = enabled.indexOf(active);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(enabled[(position + step + enabled.length) % enabled.length] ?? 0);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const action = actions[active];
      if (action) run(action);
    }
  }

  const element =
    menu.target.kind === 'node'
      ? diagram.nodes.find((node) => node.id === (menu.target as { id: string }).id)
      : diagram.edges.find((edge) => edge.id === (menu.target as { id: string }).id);
  const definition = element && module.artifacts.find((artifact) => artifact.type === element.artifactType);
  const label = element && 'label' in element ? element.label.trim() : '';

  return (
    <MenuShell menu={menu} label="Acciones del elemento" onClose={onClose}>
      {!menu.brief && (
        <header className="border-b border-line/70 px-3.5 py-2.5">
          <p className="truncate text-sm font-semibold text-ink-900">{definition?.name ?? 'Elemento'}</p>
          {label && <p className="truncate text-xs text-ink-400">«{label}»</p>}
        </header>
      )}
      <div ref={ref} tabIndex={-1} onKeyDown={onKeyDown} className="p-1.5 outline-none">
        {actions.map((action, index) => (
          <button
            key={action.id}
            type="button"
            role="menuitem"
            disabled={action.disabledReason !== undefined}
            title={action.disabledReason}
            onMouseMove={() => !action.disabledReason && setActive(index)}
            onClick={() => run(action)}
            className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] disabled:cursor-not-allowed disabled:opacity-40 ${
              index === active && !action.disabledReason
                ? action.danger
                  ? 'bg-danger-soft text-danger'
                  : 'bg-accent-soft text-accent'
                : action.danger
                  ? 'text-danger'
                  : 'text-ink-600'
            }`}
          >
            <FontAwesomeIcon icon={action.icon} className="w-3.5 text-xs" />
            <span className="flex-1">{action.label}</span>
            {action.shortcut && <span className="text-[11px] text-ink-400">{action.shortcut}</span>}
          </button>
        ))}
      </div>
    </MenuShell>
  );
}

function buildActions(menu: MenuState, module: DiagramModule, diagram: Diagram): Action[] {
  if (menu.target.kind === 'pane') return [];
  const { kind: targetKind, id } = menu.target;
  const store = useDiagramStore.getState();

  const explain: Action = {
    id: 'explain',
    label: 'Explicar qué es',
    icon: faBookOpen,
    run: () => {
      store.setSelection(targetKind === 'node' ? { nodeIds: [id], edgeIds: [] } : { nodeIds: [], edgeIds: [id] });
      useUiStore.getState().showElement('explanation');
    },
  };

  if (targetKind === 'edge') {
    const edge = diagram.edges.find((candidate) => candidate.id === id);
    if (!edge) return [];
    const edgeKind = module.edgeKinds[edge.artifactType];
    const isEquation = isEquationLabel(edge);
    const editLabel = isEquation ? 'Editar ecuación' : edgeKind?.text === 'guard' ? 'Escribir guarda' : `Escribir ${(edgeKind?.textCaption ?? 'texto').toLowerCase()}`;
    // Solo con clic derecho sobre la línea: sin ese punto no hay dónde ponerlo.
    const clicked = menu.flow;
    const isFixed = isEdgeFixed(diagram, edge);
    const isLocked = hasEdgeLock(edge);
    const splittable = canSplitEdge(module, edge) && !isFixed;
    return [
      explain,
      ...(edgeKind?.text ? [{ id: 'edit', label: editLabel, icon: faPen, shortcut: splittable ? undefined : 'Doble clic', run: () => store.startEditingEdge(id) }] : []),
      ...(edgeKind?.richText && !isEquation ? [{ id: 'equation', label: 'Escribir ecuación', icon: faSquareRootVariable, run: () => editEdgeEquation(id) }] : []),
      ...(clicked && splittable ? [{ id: 'split', label: 'Dividir aquí', icon: faScissors, run: () => splitAt(module, id, clicked) }] : []),
      ...(isFixed ? [] : segmentJoints(diagram, edge)).map(({ jointId, label }) => ({ id: `join-${jointId}`, label, icon: faLink, run: () => joinAt(module, jointId) })),
      ...(clicked && !isFixed && acceptsWaypoints(module, edge.artifactType)
        ? [{ id: 'add-vertex', label: 'Agregar vértice aquí', icon: faBezierCurve, run: () => addWaypointAt(module, id, clicked) }]
        : []),
      ...(hasDirection(module, edge.artifactType) && canReverseEdge(module, diagram, edge)
        ? [{ id: 'reverse', label: 'Invertir sentido', icon: faRightLeft, run: () => reverseEdge(module, id) }]
        : []),
      {
        id: 'lock',
        label: isLocked ? 'Desbloquear' : 'Bloquear',
        icon: isLocked ? faLockOpen : faLock,
        run: () => store.applyChange((current) => setLocked(current, { nodeIds: [], edgeIds: [id] }, !isLocked)),
      },
      {
        id: 'delete',
        label: 'Eliminar',
        icon: faTrashCan,
        shortcut: 'Supr',
        danger: true,
        disabledReason: isLocked ? 'Está bloqueada: desbloquéala para eliminarla' : undefined,
        run: () => store.removeElements({ nodeIds: [], edgeIds: [id] }),
      },
    ];
  }

  const node = diagram.nodes.find((candidate) => candidate.id === id);
  const kind = node && module.nodeKinds[node.artifactType];
  if (!node || !kind) return [];
  const isProtected = protectedNodeIds(diagram).has(id);
  const host = attachmentHost(module, diagram, node);
  // Con varios seleccionados, el clic derecho sobre uno de ellos ofrece enlazarlos.
  const selectedIds = store.selection.nodeIds;
  const plan = selectedIds.includes(id) ? attachPlan(module, diagram.nodes.filter((candidate) => selectedIds.includes(candidate.id))) : null;

  const group = groupOfNode(diagram, id);

  return [
    explain,
    ...(kind.hasLabel
      ? [{ id: 'edit', label: `Editar ${(kind.labelCaption ?? 'nombre').toLowerCase()}`, icon: faPen, shortcut: 'Doble clic', run: () => store.startEditing(id) }]
      : []),
    ...(plan && !plan.attached
      ? [{ id: 'attach', label: `Enlazar a «${displayName(module, plan.host)}»`, icon: faLink, run: () => {
            store.applyChange((current) => attachNodes(current, plan.attachments.map((item) => item.id), plan.host.id));
            store.setSelection({ nodeIds: [plan.host.id], edgeIds: [] });
          } }]
      : []),
    ...(host
      ? [{ id: 'detach', label: `Desenlazar de «${displayName(module, host)}»`, icon: faLinkSlash, run: () => store.applyChange((current) => detachNodes(module, current, [id])) }]
      : []),
    ...attachmentsOf(module, diagram, node).map((item) => ({
      id: `detach-${item.id}`,
      label: `Desenlazar «${displayName(module, item)}»`,
      icon: faLinkSlash,
      run: () => store.applyChange((current) => detachNodes(module, current, [item.id])),
    })),
    ...(selectedIds.includes(id) && canGroup(diagram, store.selection)
      ? [{ id: 'group', label: 'Agrupar lo seleccionado', icon: faObjectGroup, shortcut: GROUP_SHORTCUT, run: groupSelection }]
      : []),
    ...(group
      ? [{ id: 'ungroup', label: `Desagrupar «${group.name}»`, icon: faObjectUngroup, shortcut: UNGROUP_SHORTCUT, run: () => store.applyChange((current) => ungroup(current, [group.id])) }]
      : []),
    {
      id: 'lock',
      label: node.locked ? 'Desbloquear' : 'Bloquear',
      icon: node.locked ? faLockOpen : faLock,
      run: () => store.updateNode(id, { locked: !node.locked }),
    },
    {
      id: 'duplicate',
      label: kind.isContainer ? 'Duplicar con su contenido' : 'Duplicar',
      icon: faClone,
      shortcut: 'Ctrl+D',
      run: () => duplicate(module, { nodeIds: [id], edgeIds: [] }),
    },
    { id: 'front', label: 'Traer al frente', icon: faAnglesUp, shortcut: LAYER_SHORTCUTS.front, run: () => moveLayers(module, 'front', [id]) },
    { id: 'forward', label: 'Traer adelante', icon: faAngleUp, shortcut: LAYER_SHORTCUTS.forward, run: () => moveLayers(module, 'forward', [id]) },
    { id: 'backward', label: 'Enviar atrás', icon: faAngleDown, shortcut: LAYER_SHORTCUTS.backward, run: () => moveLayers(module, 'backward', [id]) },
    { id: 'back', label: 'Enviar al fondo', icon: faAnglesDown, shortcut: LAYER_SHORTCUTS.back, run: () => moveLayers(module, 'back', [id]) },
    {
      id: 'delete',
      label: 'Eliminar',
      icon: faTrashCan,
      shortcut: 'Supr',
      danger: true,
      disabledReason: isProtected
        ? node.locked
          ? 'Está bloqueado: desbloquéalo para eliminarlo'
          : 'Contiene un elemento bloqueado'
        : undefined,
      run: () => store.removeElements({ nodeIds: [id], edgeIds: [] }),
    },
  ];
}

