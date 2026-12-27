import {
  faArrowLeft,
  faArrowRightLong,
  faBolt,
  faCircleDot,
  faCircleInfo,
  faCircleNodes,
  faChevronRight,
  faCloud,
  faCodeBranch,
  faCube,
  faFileCode,
  faFont,
  faLayerGroup,
  faMagnifyingGlass,
  faNoteSticky,
  faObjectGroup,
  faPlug,
  faPlus,
  faPuzzlePiece,
  faServer,
  faShapes,
  faSquare,
  faSquareRootVariable,
  faTableColumns,
  faTimeline,
  faUser,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ARTIFACT_CATEGORIES, type ArtifactCategory, type ArtifactDefinition } from '@/core/model';
import { groupByOrigin, type EdgeKind, type NodeKind } from '@/core/registry';
import { useCanvasInteractionStore } from '@/canvas/canvasInteractionStore';
import { useContextMenuStore } from '@/canvas/contextMenuStore';
import { ARTIFACT_DRAG_MIME } from '@/canvas/dragAndDrop';
import { edgeTypeChangePatch } from '@/canvas/applyEdgeType';
import { switchableSelectedEdges } from '@/canvas/edgeTypeChoice';
import { useAddArtifactAtCenter } from '@/canvas/placeArtifact';
import { useActiveModule } from '@/canvas/useActiveModule';
import { useDiagramStore } from '@/core/store/diagramStore';
import { ArtifactFigure } from '@/ui/artifacts/ArtifactFigure';
import { EdgeFigure } from '@/ui/artifacts/EdgeFigure';
import { ArtifactPopover } from '@/ui/explanation/ArtifactPopover';
import { PHONE_QUERY, useMediaQuery } from '@/ui/useMediaQuery';
import { useUiStore } from '@/ui/uiStore';

/** Icono de cada categoría en la tira de herramientas; las que no estén aquí usan uno genérico. */
const CATEGORY_ICONS: Partial<Record<ArtifactCategory, IconDefinition>> = {
  'nodo de control': faCodeBranch,
  'nodo ejecutable': faBolt,
  'nodo de objeto': faCube,
  agrupación: faTableColumns,
  anotación: faNoteSticky,
  participante: faUser,
  ocurrencia: faTimeline,
  'fragmento combinado': faObjectGroup,
  componente: faPuzzlePiece,
  interfaz: faPlug,
  infraestructura: faServer,
  'artefacto desplegable': faFileCode,
  'servicio en la nube': faCloud,
  neurona: faCircleNodes,
  estado: faSquare,
  pseudoestado: faCircleDot,
  forma: faShapes,
  texto: faFont,
  ecuación: faSquareRootVariable,
};

const TIP_SEEN_KEY = 'trazo.contextMenuTipSeen';

/** Clave del desplegable de conexiones (no es una categoría de nodos). */
const CONNECTORS = 'conexiones';
/** Clave del desplegable con las herramientas de otros diagramas (diagrama libre). */
const BORROWED = 'otros diagramas';
/** Origen de las herramientas generales: van en su propia sección, separadas de las del diagrama. */
const GENERAL_ORIGIN = 'free';

/** Qué despliega un botón: una sección (las herramientas del diagrama o las generales) y una de sus categorías. */
interface FlyoutTarget {
  section: 'own' | 'general';
  key: ArtifactCategory | typeof CONNECTORS | typeof BORROWED;
}

/** Herramientas de una sección, separadas en categorías de nodos y conexiones. */
interface ToolSection {
  id: FlyoutTarget['section'];
  nodes: ArtifactDefinition[];
  connectors: ArtifactDefinition[];
  categories: (typeof ARTIFACT_CATEGORIES)[number][];
}

/**
 * Herramientas de dibujo del módulo activo: una tira vertical que flota sobre el
 * lienzo, con un icono por categoría y otro para las conexiones. Cada uno
 * despliega sus artefactos con su figura, su nombre y la (i) que los explica;
 * clic o arrastrar agrega el artefacto. Tras una línea van las herramientas generales,
 * iguales en todos los diagramas. En el diagrama libre, otro botón reúne las herramientas
 * de los demás diagramas, agrupadas por su origen. La lupa abre el buscador del lienzo, el
 * mismo del clic derecho. Así el lienzo conserva todo el ancho.
 */
export function PalettePanel() {
  const module = useActiveModule();
  const addAtCenter = useAddArtifactAtCenter();
  const [opened, setOpened] = useState<HintState | null>(null);
  const [flyout, setFlyout] = useState<(FlyoutTarget & { anchor: DOMRect }) | null>(null);
  const rememberArtifact = useUiStore((state) => state.rememberArtifact);
  const nextEdgeType = useCanvasInteractionStore((state) => state.nextEdgeType);
  const setNextEdgeType = useCanvasInteractionStore((state) => state.setNextEdgeType);
  useContextMenuTip();
  if (!module) return null;

  function toggleExplanation(artifact: ArtifactDefinition, anchor: DOMRect) {
    setOpened(opened?.artifact.type === artifact.type ? null : { artifact, anchor });
  }

  const sectionOf = (id: ToolSection['id'], artifacts: readonly ArtifactDefinition[]): ToolSection => {
    const nodes = artifacts.filter((artifact) => module.nodeKinds[artifact.type]);
    return {
      id,
      nodes,
      connectors: artifacts.filter((artifact) => module.edgeKinds[artifact.type]),
      categories: ARTIFACT_CATEGORIES.filter(({ category }) => nodes.some((artifact) => artifact.category === category)),
    };
  };
  const { own, borrowed } = groupByOrigin(module, module.artifacts);
  const general = borrowed.find((group) => group.diagramType === GENERAL_ORIGIN);
  const fromOtherDiagrams = borrowed.filter((group) => group !== general);
  const sections = [sectionOf('own', own), ...(general ? [sectionOf('general', general.artifacts)] : [])];
  const openSection = sections.find((section) => section.id === flyout?.section);
  // Un conector de otro diagrama no está en ninguna sección: se muestra en el botón de las propias.
  const borrowedConnector = fromOtherDiagrams.flatMap((group) => group.artifacts).find((artifact) => artifact.type === nextEdgeType);

  function add(artifactType: string) {
    addAtCenter(artifactType);
    rememberArtifact(artifactType);
  }

  /** La lupa abre el buscador del lienzo junto a ella; lo elegido va al centro de la vista. */
  function openSearch(anchor: DOMRect) {
    setFlyout(null);
    useContextMenuStore.getState().open({ target: { kind: 'pane' }, screen: { x: anchor.right + 8, y: anchor.top }, flow: null });
  }

  const nodeItem = (artifact: ArtifactDefinition) => {
    const kind = module.nodeKinds[artifact.type];
    return kind ? (
      <PaletteItem
        key={artifact.type}
        artifact={artifact}
        kind={kind}
        isOpen={opened?.artifact.type === artifact.type}
        onHover={undefined}
        onLeave={() => undefined}
        onAdd={() => {
          add(artifact.type);
          setFlyout(null);
        }}
        onDragEnd={() => setFlyout(null)}
        onInfo={toggleExplanation}
      />
    ) : null;
  };

  /** Artefactos de una categoría: primero los botones destacados, luego los sueltos y al final los grupos, si los tiene. */
  const categoryContent = (section: ToolSection, category: ArtifactCategory) => {
    const artifacts = section.nodes.filter((artifact) => artifact.category === category);
    const quick = (module.quickTools ?? []).filter((tool) => artifacts.some((artifact) => artifact.type === tool.artifactType));
    const listed = artifacts.filter((artifact) => !quick.some((tool) => tool.artifactType === artifact.type));
    const subgroups = [...new Set(listed.flatMap((artifact) => artifact.subgroup ?? []))];
    return (
      <>
        {quick.map(({ artifactType, label }) => (
          <button
            key={artifactType}
            type="button"
            draggable
            onDragStart={(event) => startArtifactDrag(event, artifactType)}
            onDragEnd={() => setFlyout(null)}
            onClick={() => {
              add(artifactType);
              setFlyout(null);
            }}
            title="Clic para agregarla en blanco, o arrástrala encima de una forma para enlazarla"
            className="mb-1 flex h-9 w-full items-center gap-2 rounded-md bg-accent-soft px-2 text-[13px] font-medium text-accent hover:ring-1 hover:ring-accent/40"
          >
            <FontAwesomeIcon icon={faPlus} className="w-3 text-[11px]" />
            {label}
          </button>
        ))}
        {listed.filter((artifact) => !artifact.subgroup).map(nodeItem)}
        {subgroups.map((title, index) => (
          <FlyoutGroup key={title} title={title} name="category-tools" startsOpen={index === 0}>
            {listed.filter((artifact) => artifact.subgroup === title).map(nodeItem)}
          </FlyoutGroup>
        ))}
      </>
    );
  };

  /** Elige el tipo para las próximas flechas (otro clic lo suelta) y lo aplica a las seleccionadas que lo admitan. */
  function chooseConnector(edgeType: string) {
    if (!module) return;
    const { diagram, selection } = useDiagramStore.getState();
    const targets = diagram ? switchableSelectedEdges(module, diagram.edges, selection.edgeIds, selection.nodeIds, edgeType) : [];
    if (diagram && targets.length > 0) {
      useDiagramStore.getState().updateEdges(targets.map((edge) => ({ id: edge.id, patch: edgeTypeChangePatch(module, diagram, edge, edgeType) })));
    }
    setNextEdgeType(nextEdgeType === edgeType ? null : edgeType);
  }

  const connectorItem = (artifact: ArtifactDefinition) => (
    <ConnectorItem
      key={artifact.type}
      artifact={artifact}
      kind={module.edgeKinds[artifact.type]}
      chosen={nextEdgeType === artifact.type}
      isOpen={opened?.artifact.type === artifact.type}
      onChoose={() => chooseConnector(artifact.type)}
      onInfo={toggleExplanation}
    />
  );

  const toolButton = ({ section, key }: FlyoutTarget, title: string, icon: IconDefinition, active = false) => {
    const isOpen = flyout?.section === section && flyout.key === key;
    return (
      <button
        key={`${section}:${key}`}
        type="button"
        data-palette-category
        onClick={(event) => setFlyout(isOpen ? null : { section, key, anchor: event.currentTarget.closest('aside')!.getBoundingClientRect() })}
        aria-expanded={isOpen}
        className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors ${
          isOpen || active ? 'bg-accent-soft font-medium text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'
        }`}
      >
        <span className="flex w-4 shrink-0 justify-center text-xs">
          <FontAwesomeIcon icon={icon} />
        </span>
        <span className="min-w-0 flex-1 truncate">{title}</span>
      </button>
    );
  };

  const connectorsButton = ({ id, connectors }: ToolSection) => {
    const chosen = connectors.find((artifact) => artifact.type === nextEdgeType) ?? (id === 'own' ? borrowedConnector : undefined);
    return toolButton({ section: id, key: CONNECTORS }, chosen?.name ?? CONNECTORS_TITLE[id], faArrowRightLong, chosen !== undefined);
  };

  return (
    // glass-panel desenfoca en una capa propia: los desplegables (position: fixed) siguen ubicándose respecto a la pantalla.
    <aside aria-label="Artefactos" data-canvas-panel className="glass-panel relative flex max-h-[calc(100dvh-8.5rem-var(--bottom-bars,3.5rem))] w-40 flex-col rounded-xl p-1 max-md:max-h-[calc(100dvh-10.5rem-var(--bottom-bars,8rem))]">
      {/* Si no cabe sobre las barras de abajo, se desplaza el interior (ver CategoryFlyout). */}
      <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.id} role="group" aria-label={section.id === 'general' ? 'Herramientas generales' : 'Herramientas del diagrama'} className="flex flex-col gap-0.5">
            {section.id === 'general' && (
              <>
                <Separator />
                <span className="px-2.5 pt-0.5 text-[10px] font-semibold tracking-wider text-ink-400 uppercase">Generales</span>
              </>
            )}
            {section.categories.map(({ category, shortTitle }) => toolButton({ section: section.id, key: category }, shortTitle, CATEGORY_ICONS[category] ?? faShapes))}
            {section.connectors.length > 0 && connectorsButton(section)}
          </div>
        ))}
        {fromOtherDiagrams.length > 0 && toolButton({ section: 'own', key: BORROWED }, 'Otros diagramas', faLayerGroup)}
        <Separator />
        <button
          type="button"
          onClick={(event) => openSearch(event.currentTarget.closest('aside')!.getBoundingClientRect())}
          title="También con clic derecho en el lienzo"
          className="flex h-9 w-full shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-ink-600 hover:bg-raised hover:text-ink-900"
        >
          <span className="flex w-4 shrink-0 justify-center text-xs">
            <FontAwesomeIcon icon={faMagnifyingGlass} />
          </span>
          Buscar
        </button>
      </div>

      {flyout && openSection && flyout.key !== CONNECTORS && flyout.key !== BORROWED && (
        <CategoryFlyout title={openSection.categories.find((entry) => entry.category === flyout.key)?.shortTitle ?? ''} anchor={flyout.anchor} onClose={() => setFlyout(null)}>
          {categoryContent(openSection, flyout.key)}
        </CategoryFlyout>
      )}
      {flyout?.key === CONNECTORS && openSection && (
        <CategoryFlyout title={CONNECTORS_TITLE[openSection.id]} anchor={flyout.anchor} onClose={() => setFlyout(null)}>
          <p className="px-2 pb-2 text-xs leading-relaxed text-ink-400">
            Arrastra desde un punto de un nodo hasta otro. Elige aquí el tipo para la flecha seleccionada o para las próximas; si no eliges, se deduce solo.
          </p>
          {openSection.connectors.map(connectorItem)}
        </CategoryFlyout>
      )}
      {flyout?.key === BORROWED && (
        <CategoryFlyout title="De otros diagramas" anchor={flyout.anchor} onClose={() => setFlyout(null)}>
          {fromOtherDiagrams.map((group) => (
            <FlyoutGroup key={group.diagramType} title={group.title} name="borrowed-tools">
              {group.artifacts.map((artifact) => (module.nodeKinds[artifact.type] ? nodeItem(artifact) : connectorItem(artifact)))}
            </FlyoutGroup>
          ))}
        </CategoryFlyout>
      )}
      {opened && (
        <ArtifactPopover
          artifact={opened.artifact}
          anchor={opened.anchor}
          footer="Haz clic en el artefacto o arrástralo para agregarlo al lienzo."
          keepOpenOn={isPaletteInfo}
          onClose={() => setOpened(null)}
        />
      )}
    </aside>
  );
}

const CONNECTORS_TITLE: Record<ToolSection['id'], string> = { own: 'Conexiones', general: 'Líneas y flechas' };

const Separator = () => <span className="mx-2 my-0.5 h-px shrink-0 bg-line" aria-hidden />;

/** Un clic en otra (i) de la paleta cambia de explicación (o la cierra) en vez de cerrarla desde fuera. */
const isPaletteInfo = (target: HTMLElement) => target.closest('[data-palette-info]') !== null;

interface HintState {
  artifact: ArtifactDefinition;
  anchor: DOMRect;
}

function startArtifactDrag(event: DragEvent, artifactType: string) {
  event.dataTransfer.setData(ARTIFACT_DRAG_MIME, artifactType);
  event.dataTransfer.effectAllowed = 'move';
}

/** Caja de la miniatura en cada fila de la paleta. */
const PREVIEW = { width: 44, height: 30 };

interface PaletteItemProps {
  artifact: ArtifactDefinition;
  kind: NodeKind;
  isOpen: boolean;
  /** Versión plegada: solo la miniatura, sin nombre ni (i). */
  compact?: boolean;
  /** undefined mientras hay un popup abierto: no se mezclan pista y popup. */
  onHover: ((artifact: ArtifactDefinition, anchor: DOMRect) => void) | undefined;
  onLeave: () => void;
  /** Agrega el artefacto al lienzo. */
  onAdd: () => void;
  /** Abre (o cierra) su explicación, junto a la fila. */
  onInfo: (artifact: ArtifactDefinition, anchor: DOMRect) => void;
  onDragEnd?: () => void;
}

function PaletteItem({ artifact, kind, isOpen, compact = false, onHover, onLeave, onAdd, onInfo, onDragEnd }: PaletteItemProps) {
  function handleDragStart(event: DragEvent) {
    onLeave();
    startArtifactDrag(event, artifact.type);
  }

  return (
    <div
      draggable
      data-palette-item
      role="button"
      tabIndex={0}
      aria-label={`Agregar ${artifact.name} al lienzo`}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      onMouseEnter={(event) => onHover?.(artifact, event.currentTarget.getBoundingClientRect())}
      onMouseLeave={onLeave}
      onClick={onAdd}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onAdd();
      }}
      className={`group/item relative flex cursor-grab items-center rounded-md text-[13px] select-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none ${
        compact ? 'w-full justify-center py-2' : 'gap-3 px-2 py-1.5'
      } ${isOpen ? 'bg-accent-soft font-medium text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'}`}
    >
      <ArtifactFigure kind={kind} artifactType={artifact.type} box={PREVIEW} />
      {!compact && <span className="min-w-0 flex-1 truncate">{artifact.name}</span>}
      {!compact && (
        <button
          type="button"
          draggable={false}
          data-palette-info
          aria-label={`Qué es ${artifact.name}`}
          aria-expanded={isOpen}
          title="Qué es, por qué se usa y cuándo usarlo"
          onClick={(event) => {
            // Que el clic en la (i) no agregue el artefacto.
            event.stopPropagation();
            const row = event.currentTarget.closest('[data-palette-item]');
            if (row) onInfo(artifact, row.getBoundingClientRect());
          }}
          onKeyDown={(event) => event.stopPropagation()}
          className={`flex size-11 shrink-0 items-center justify-center rounded-md text-[13px] transition-colors ${
            isOpen ? 'text-accent' : 'text-ink-400 hover:bg-surface hover:text-accent'
          }`}
        >
          <FontAwesomeIcon icon={faCircleInfo} />
        </button>
      )}
    </div>
  );
}

/** Grupo plegable de un desplegable. Con el mismo `name`, abrir uno cierra los demás. */
function FlyoutGroup({ title, name, startsOpen = false, children }: { title: string; name: string; startsOpen?: boolean; children: ReactNode }) {
  return (
    <details name={name} open={startsOpen} className="group/origin">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md px-2 text-[13px] text-ink-600 select-none group-open/origin:font-medium group-open/origin:text-ink-900 hover:bg-raised hover:text-ink-900 focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none">
        <FontAwesomeIcon icon={faChevronRight} className="w-3 text-[10px] transition-transform group-open/origin:rotate-90" />
        {title}
      </summary>
      {children}
    </details>
  );
}

/** Alto que se deja libre abajo: ahí flota la barra de herramientas del lienzo, que taparía el final de la lista. */
const TOOLBAR_CLEARANCE = 76;
/** En un teléfono esa barra ocupa dos filas. */
const PHONE_TOOLBAR_CLEARANCE = 144;
/** Ancho del desplegable (w-72) y aire hasta el borde de la pantalla. */
const FLYOUT_WIDTH = 288;
const FLYOUT_MARGIN = 8;

/**
 * Desplegable de una categoría junto al riel plegado, en vidrio. Se cierra con
 * Escape, al hacer clic fuera o al agregar un artefacto.
 */
function CategoryFlyout({ title, anchor, onClose, children }: { title: string; anchor: DOMRect; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      // Otro icono del riel cambia de categoría; la (i) abre su explicación sin cerrar esto.
      if (ref.current?.contains(target) || target.closest('[data-palette-category], [role="dialog"]')) return;
      onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('pointerdown', closeOnOutsideClick, true);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('pointerdown', closeOnOutsideClick, true);
    };
  }, [onClose]);

  const top = Math.max(12, Math.min(anchor.top, window.innerHeight - 360));
  const isPhone = useMediaQuery(PHONE_QUERY);
  const maxHeight = `calc(100dvh - ${top + (isPhone ? PHONE_TOOLBAR_CLEARANCE : TOOLBAR_CLEARANCE)}px)`;
  // En un teléfono no cabe al lado: se corre sobre la tira de categorías y lleva un botón para volver a ella.
  const left = Math.max(FLYOUT_MARGIN, Math.min(anchor.right + FLYOUT_MARGIN, window.innerWidth - FLYOUT_WIDTH - FLYOUT_MARGIN));
  return (
    <div
      ref={ref}
      role="group"
      aria-label={title}
      className="glass-panel fixed z-40 flex w-72 flex-col rounded-xl p-1.5 max-md:bg-surface!"
      // Las categorías largas se desplazan por dentro en vez de salirse de la ventana.
      style={{ left, top, maxHeight }}
    >
      <div className="flex items-center">
        {isPhone && (
          <button type="button" onClick={onClose} aria-label="Volver a las categorías" className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-600 hover:bg-raised">
            <FontAwesomeIcon icon={faArrowLeft} className="text-sm" />
          </button>
        )}
        <h3 className="px-2 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-400 max-md:p-0">{title}</h3>
      </div>
      {/* Se desplaza el interior y no el panel: al desplazarse, el vidrio perdería su desenfoque. */}
      <div className="min-h-0 overflow-y-auto">{children}</div>
    </div>
  );
}

/** La primera vez que se abre el editor, cuenta que también se puede agregar con clic derecho. */
function useContextMenuTip() {
  const showNotice = useUiStore((state) => state.showNotice);
  useEffect(() => {
    try {
      if (localStorage.getItem(TIP_SEEN_KEY)) return;
      localStorage.setItem(TIP_SEEN_KEY, 'true');
    } catch {
      // Sin almacenamiento no se puede recordar: mejor no repetir el aviso en cada visita.
      return;
    }
    const timer = window.setTimeout(() => showNotice('Consejo: haz clic derecho en el lienzo para buscar y agregar artefactos.'), 1500);
    return () => window.clearTimeout(timer);
  }, [showNotice]);
}

/**
 * Un conector en la paleta: su figura real (punta, rombo, trazo), su nombre y su
 * (i). Clic lo elige para las próximas flechas (otro clic lo suelta).
 */
function ConnectorItem({
  artifact,
  kind,
  chosen,
  isOpen,
  onChoose,
  onInfo,
}: {
  artifact: ArtifactDefinition;
  kind: EdgeKind | undefined;
  chosen: boolean;
  isOpen: boolean;
  onChoose: () => void;
  onInfo: (artifact: ArtifactDefinition, anchor: DOMRect) => void;
}) {
  return (
    <div
      data-palette-item
      role="button"
      tabIndex={0}
      aria-pressed={chosen}
      title={chosen ? 'Elegido para las próximas flechas. Clic para volver a deducirlo solo' : 'Usar este tipo en las próximas flechas'}
      onClick={onChoose}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onChoose();
      }}
      className={`group/item relative flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-[13px] select-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none ${
        chosen || isOpen ? 'bg-accent-soft font-medium text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'
      }`}
    >
      <span className="trazo-figure flex w-10 justify-center">
        <EdgeFigure kind={kind} box={{ width: 40, height: 18 }} />
      </span>
      <span className="min-w-0 flex-1 truncate">{artifact.name}</span>
      <button
        type="button"
        data-palette-info
        aria-label={`Qué es ${artifact.name}`}
        aria-expanded={isOpen}
        title="Qué es, por qué se usa y cuándo usarlo"
        onClick={(event) => {
          event.stopPropagation();
          const row = event.currentTarget.closest('[data-palette-item]');
          if (row) onInfo(artifact, row.getBoundingClientRect());
        }}
        onKeyDown={(event) => event.stopPropagation()}
        className={`flex size-11 shrink-0 items-center justify-center rounded-md text-[13px] transition-colors ${
          isOpen ? 'text-accent' : 'text-ink-400 hover:bg-surface hover:text-accent'
        }`}
      >
        <FontAwesomeIcon icon={faCircleInfo} />
      </button>
    </div>
  );
}
