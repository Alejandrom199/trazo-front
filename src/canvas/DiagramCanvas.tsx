import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ConnectionMode,
  getViewportForBounds,
  ReactFlow,
  SelectionMode,
  useKeyPress,
  useStore,
  useStoreApi,
  useReactFlow,
  ViewportPortal,
  type Connection,
  type EdgeChange,
  type IsValidConnection,
  type NodeChange,
  type OnConnectEnd,
  type OnDelete,
  type OnNodeDrag,
} from '@xyflow/react';
import { absolutePosition, clickedNodeIds, findContainerAt, groupOfNode, withWholeGroups, isLooseEnd, PALETTE, readEdgeColor, snapContainerPosition, toEdgeSide, type Diagram, type DiagramNode, type EdgeSide, type EdgeSides, type NodeMove, type PaletteColor } from '@/core/model';
import { attachmentHost, attachTarget, diagramRegistry, displayName, isMagnetic, mergedHost, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { isTypingTarget } from '@/core/utils/typingTarget';
import { INSPECTOR_SHEET_QUERY } from '@/ui/useMediaQuery';
import { useUiStore } from '@/ui/uiStore';
import { hollowMarkerId, toFlowEdges, toFlowNodes, type ArtifactFlowNode, type FlowEdge } from './adapters';
import { ArtifactNodeView } from './ArtifactNodeView';
import { AttachmentMarks, useAttachTargetStore } from './AttachmentMarks';
import { ARTIFACT_DRAG_MIME } from './dragAndDrop';
import { FlowEdgeView } from './FlowEdgeView';
import { useActiveModule } from './useActiveModule';
import { useExactPointer } from './useExactPointer';
import { useContextMenuStore, type ContextMenuTarget } from './contextMenuStore';
import { adoptLanes, containersFor, magneticContainers, repackLaneFrames } from './laneFrames';
import { useGridStore, visibleGridStep } from './gridStore';
import { snapResizeToGrid } from './gridSnap';
import { useHighlightStore, type Highlight } from './highlightStore';
import { useGroupShortcuts } from './groupActions';
import { GroupMarks } from './GroupMarks';
import { GuideLines, useGuidesStore } from './GuideLines';
import { snapToGuides, type Guide } from './alignmentGuides';
import { useClipboardShortcuts } from './clipboardActions';
import { useLayerShortcuts } from './layerActions';
import { LassoLayer } from './LassoLayer';
import { EraserLayer } from './EraserLayer';
import { PenLayer } from './PenLayer';
import { addLooseEdge, ALIGN_DISTANCE, allowsLooseEnds, connectableAt, looseEndSpot, newEdge } from './looseEndActions';
import { editEdgeAt } from './editEdgeAt';
import { LockBadges } from './LockBadges';
import { keepingAlignment } from './attachmentActions';
import { centerInParent, placeArtifact } from './placeArtifact';
import { allFramesBox, canvasView, DrawnDiagramContext } from './canvasFrames';
import { canvasPresentation, stepPresentation } from './canvasView';
import { frameStripOf, pieceOf, useFrameStripStore } from './frameStrip';
import { showsDifferences, useFramePlayerStore } from './framePlayer';
import { useCanvasViewStore } from './canvasViewStore';
import { useCanvasInteractionStore } from './canvasInteractionStore';
import { chosenEdgeType } from './edgeTypeChoice';
import { boundingBox, revealViewport, type Margins } from './revealViewport';

// Fuera del componente: React Flow pide que estos objetos no cambien entre renders.
const nodeTypes = { artifact: ArtifactNodeView };
const edgeTypes = { flow: FlowEdgeView };

/** Los colores escritos a mano que usan las flechas del diagrama: cada uno necesita su propia punta hueca. */
function customEdgeColors(diagram: Diagram | null): PaletteColor[] {
  const colors = (diagram?.edges ?? []).map(readEdgeColor).filter((color) => color !== null && !PALETTE.includes(color)) as PaletteColor[];
  return [...new Map(colors.map((color) => [color.id, color])).values()];
}

const NOTICE_DURATION_MS = 3500;

const MIN_ZOOM = 0.25;

/** Paso de ajuste cuando no se muestra la cuadrícula: los nodos se alinean sin que se note. */
const FREE_SNAP_STEP = 10;

/**
 * Espacio que se deja libre al encuadrar: las barras flotantes de arriba
 * (artefactos, capas) y de abajo (herramientas, zoom). Los paneles laterales
 * van al lado del lienzo, no encima, así que a los lados basta un respiro; salvo la
 * tira de artefactos, que sí flota encima: en un lienzo ancho se le deja su sitio.
 */
const CANVAS_MARGINS: Margins = { top: 76, right: 24, bottom: 76, left: 24 };
const ARTIFACT_TOOLS_WIDTH = 168;
const WIDE_CANVAS = 900;
/** El botón que enciende la tira de cuadros. */
const STRIP_BUTTON_HEIGHT = 48;

/** Lo que ocupa abajo la tira de cuadros con su nota, o con el paso que se explica; en un teléfono, más renglones. */
function frameStripHeight(module: DiagramModule | null | undefined, diagram: Diagram, canvasWidth: number): number {
  if (diagram.frames.length === 0 && !module?.howTo) return 0;
  const { isOpen, steps } = frameStripOf(diagram, module, useFrameStripStore.getState());
  if (!isOpen) return STRIP_BUTTON_HEIGHT;
  const isNarrow = canvasWidth < 640;
  return steps ? (isNarrow ? 330 : 290) : isNarrow ? 230 : 140;
}

function marginsFor(diagram: Diagram, canvasWidth: number): Margins {
  const { bottom, left, ...rest } = CANVAS_MARGINS;
  const module = diagramRegistry.get(diagram.diagramType);
  const toolsShown = canvasWidth >= WIDE_CANVAS && useUiStore.getState().artifactToolsVisible;
  return { ...rest, bottom: bottom + frameStripHeight(module, diagram, canvasWidth), left: left + (toolsShown ? ARTIFACT_TOOLS_WIDTH : 0) };
}

const toPadding = ({ top, right, bottom, left }: Margins) => ({ top: `${top}px`, right: `${right}px`, bottom: `${bottom}px`, left: `${left}px` }) as const;

/**
 * Lienzo basado en React Flow, conectado al store mediante los adaptadores.
 * Debe estar dentro de un <ReactFlowProvider> (lo pone AppShell, para que la
 * barra superior también pueda usar el lienzo, p. ej. al exportar una imagen).
 */
export function DiagramCanvas() {
  const module = useActiveModule();
  const diagram = useDiagramStore((state) => state.diagram);
  const selection = useDiagramStore((state) => state.selection);
  const { screenToFlowPosition, getZoom } = useReactFlow();
  const exactPointer = useExactPointer();
  const { notice, showNotice } = useNotice();
  useUndoRedoShortcuts();
  useClipboardShortcuts(module);
  useLayerShortcuts(module);
  useGroupShortcuts();
  // El conector elegido en la paleta es de este tipo de diagrama: al cambiar de tipo se olvida.
  useEffect(() => useCanvasInteractionStore.getState().setNextEdgeType(null), [module?.diagramType]);
  useFitViewOnOpen(diagram?.id);
  useResetViewOnOpen(diagram?.id);
  const highlight = useHighlightStore((state) => state.highlight);
  useRevealHighlight(highlight);
  useRevealAdded();
  const motion = useFramePlayerStore((state) => state.motion);
  const isPlaying = useFramePlayerStore((state) => state.playingId !== null && state.playingId === diagram?.id);
  const stripState = useFrameStripStore();
  const strip = frameStripOf(diagram, module, stripState);
  const marksDifferences = useFramePlayerStore((state) => diagram !== null && showsDifferences(diagram, state.differences));
  const isComparing = marksDifferences && strip.isOpen && strip.steps === null;
  useRevealAllFrames(strip.isOpen ? `${strip.steps ? 'steps' : 'frames'}-${isPlaying}` : null);
  const grid = useGridStore();
  const detailMode = useCanvasViewStore((state) => state.detail);
  const focus = useCanvasViewStore((state) => state.focus);
  const chosenTool = useCanvasInteractionStore((state) => state.tool);
  // Mientras los cuadros se mueven solo se navega: lo que se editara a medio paso acabaría en otro cuadro.
  const isMoving = isPlaying || motion !== null;
  const canvasTool = isMoving ? 'hand' : chosenTool;
  const panKeyHeld = useKeyPress('Alt');
  // Zoom actual de la vista (también tras encuadrar al abrir, no solo al desplazarse).
  const zoom = useStore((state) => state.transform[2]);
  // Con cuadrícula visible, los nodos se ajustan a sus celdas; sin ella, a un paso fino.
  const snapStep = grid.visible ? grid.size : FREE_SNAP_STEP;

  const canvasHighlight = useMemo(
    () => ({
      ids: new Set([...(highlight?.nodeIds ?? []), ...(highlight?.edgeIds ?? [])]),
      className: highlight ? `trazo-highlight trazo-highlight-${highlight.tone}` : '',
    }),
    [highlight],
  );
  const view = useMemo(() => (diagram ? canvasView(diagram, motion, isComparing) : undefined), [diagram, motion, isComparing]);
  const stepPath = strip.steps?.path ?? null;
  const stepIndex = strip.steps?.index ?? null;
  const presentation = useMemo(
    () => {
      if (!view) return undefined;
      const step = stepPath && stepIndex !== null ? stepPath.steps[stepIndex] : undefined;
      return step ? stepPresentation(view.drawn, stepPath!, stepIndex!, pieceOf(step, view.drawn, stripState.piece)) : canvasPresentation(view.drawn, selection, focus);
    },
    [view, selection, focus, stepPath, stepIndex, stripState.piece],
  );
  const nodes = useMemo(
    () => (view && module ? toFlowNodes(view.drawn, module, selection, canvasHighlight, presentation, view) : []),
    [view, module, selection, canvasHighlight, presentation, canvasTool],
  );
  const edges = useMemo(
    () => (view && module ? toFlowEdges(view.drawn, module, selection, canvasHighlight, presentation, view) : []),
    [view, module, selection, canvasHighlight, presentation],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<ArtifactFlowNode>[]) => module && applyNodeChanges(module, changes, getZoom()),
    [module, getZoom],
  );
  const onEdgesChange = useCallback((changes: EdgeChange<FlowEdge>[]) => applyEdgeSelection(changes), []);

  const onNodeDragStart = useCallback<OnNodeDrag<ArtifactFlowNode>>(() => {
    store().checkpoint();
  }, []);

  const onNodeDragStop = useCallback<OnNodeDrag<ArtifactFlowNode>>(
    (_event, _node, draggedNodes) => {
      useGuidesStore.getState().setGuides([]);
      useAttachTargetStore.getState().setTargetId(null);
      if (!module) return;
      const hosts = placeIntoContainers(module, draggedNodes.map((node) => node.id));
      if (!hosts[0]) return;
      // Desde ahora son una sola pieza: queda seleccionada la figura, y en Propiedades se ve el enlace.
      store().setSelection({ nodeIds: [...new Set(hosts.map((host) => host.id))], edgeIds: [] });
      showNotice(attachedNotice(module, hosts[0]));
    },
    [module, showNotice],
  );

  /** Mientras se arrastra un solo texto o ecuación, marca la figura a la que se enlazaría. */
  const onNodeDrag = useCallback<OnNodeDrag<ArtifactFlowNode>>(
    (_event, _node, draggedNodes) => {
      const current = store().diagram;
      const node = draggedNodes.length === 1 ? current?.nodes.find((candidate) => candidate.id === draggedNodes[0]!.id) : undefined;
      useAttachTargetStore.getState().setTargetId(module && current && node ? (attachTarget(module, current, node)?.id ?? null) : null);
    },
    [module],
  );

  const isValidConnection = useCallback<IsValidConnection>(
    (connection) => {
      const current = store().diagram;
      if (!current || !module) return false;
      const { source, target } = connectionEnds(module, current, connection.source, connection.target);
      return module.resolveConnection(current, source, target).allowed;
    },
    [module],
  );

  const connectNodes = useCallback(
    (sourceId: string, targetId: string, sides: EdgeSides) => {
      const current = store().diagram;
      if (!current || !module) return;
      const { source, target } = connectionEnds(module, current, sourceId, targetId);
      const result = module.resolveConnection(current, source, target);
      if (!result.allowed) return showNotice(result.reason);
      const edgeType = chosenEdgeType(module, result.edgeType, useCanvasInteractionStore.getState().nextEdgeType);
      const edge = newEdge(module, current, edgeType, source, target, sides);
      store().connect(edge);
      showNewEdge(edge.id);
    },
    [module, showNotice],
  );
  const onConnect = useCallback(
    (connection: Connection) => {
      // En el diagrama libre la flecha queda en los puntos elegidos; en los demás busca sola el mejor lado.
      const pins = Boolean(module && allowsLooseEnds(module));
      connectNodes(connection.source, connection.target, {
        source: pins ? toEdgeSide(connection.sourceHandle) : null,
        target: pins ? toEdgeSide(connection.targetHandle) : null,
      });
    },
    [module, connectNodes],
  );

  /** Soltada lejos de todo punto de conexión: se une a la figura que haya debajo o, en el vacío, queda con la punta suelta. */
  const finishAwayFromHandles = useCallback(
    (sourceId: string, side: EdgeSide | null, screen: { x: number; y: number }) => {
      const current = store().diagram;
      if (!current || !module) return;
      // Encima de un panel no hay lienzo donde dejarla.
      if (!document.elementFromPoint(screen.x, screen.y)?.closest('.react-flow')) return;
      const point = exactPointer({ clientX: screen.x, clientY: screen.y });
      const { source } = connectionEnds(module, current, sourceId, sourceId);
      const under = connectableAt(module, current, point, source);
      if (under) {
        if (under.id !== source) connectNodes(source, under.id, { source: allowsLooseEnds(module) ? side : null, target: null });
        return;
      }
      if (!allowsLooseEnds(module)) return;
      const created = addLooseEdge(module, current, source, looseEndSpot(module, current, [source], point, ALIGN_DISTANCE / getZoom(), visibleGridStep()), (type) => chosenEdgeType(module, type, useCanvasInteractionStore.getState().nextEdgeType), side);
      if (!created) return;
      store().applyChange(() => created.diagram);
      showNewEdge(created.edgeId);
      showNotice('Flecha con la punta suelta. Arrastra la punta para moverla, o suéltala sobre una forma para unirla.');
    },
    [module, connectNodes, exactPointer, getZoom, showNotice],
  );

  /** Si se soltó sobre un nodo pero la conexión no es válida, explica por qué. */
  const onConnectEnd = useCallback<OnConnectEnd>(
    (event, connectionState) => {
      const current = store().diagram;
      const { fromNode, fromHandle, toNode, isValid } = connectionState;
      if (fromNode && !toNode) {
        const { clientX, clientY } = 'changedTouches' in event ? event.changedTouches[0]! : event;
        finishAwayFromHandles(fromNode.id, toEdgeSide(fromHandle?.id), { x: clientX, y: clientY });
        return;
      }
      if (!current || !module || !fromNode || !toNode || isValid !== false) return;
      const { source, target } = connectionEnds(module, current, fromNode.id, toNode.id);
      const result = module.resolveConnection(current, source, target);
      if (!result.allowed) showNotice(result.reason);
    },
    [module, showNotice, finishAwayFromHandles],
  );

  const onDelete = useCallback<OnDelete<ArtifactFlowNode, FlowEdge>>(({ nodes: deletedNodes, edges: deletedEdges }) => {
    store().removeElements({
      nodeIds: deletedNodes.map((node) => node.id),
      edgeIds: deletedEdges.map((edge) => edge.id),
    });
  }, []);

  const onDragOver = useCallback((event: DragEvent) => {
    if (!event.dataTransfer.types.includes(ARTIFACT_DRAG_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      const artifactType = event.dataTransfer.getData(ARTIFACT_DRAG_MIME);
      if (!artifactType || !module) return;
      event.preventDefault();
      const host = placeArtifact(module, artifactType, screenToFlowPosition({ x: event.clientX, y: event.clientY }), { attach: true });
      if (host) showNotice(attachedNotice(module, host));
    },
    [module, screenToFlowPosition, showNotice],
  );

  return (
    <DrawnDiagramContext.Provider value={view?.drawn ?? null}>
      <div
        className={`relative size-full ${(detailMode === 'compact' || (detailMode === 'auto' && zoom < 0.62)) ? 'trazo-detail-compact' : ''}`}
        // El CSS lo usa para que lo que se agarra (p. ej. los bordes de redimensionar) mida lo mismo en pantalla a cualquier zoom.
        style={{ '--trazo-zoom': zoom } as CSSProperties}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onPointerDownCapture={(event) => canvasTool === 'pointer' && pickGroupOnPress(event)}
      >
        <ReactFlow<ArtifactFlowNode, FlowEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStart={onNodeDragStart}
          onNodeDrag={onNodeDrag}
          onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          isValidConnection={isValidConnection}
          onDelete={onDelete}
          onEdgeDoubleClick={(event, edge) => module && editEdgeAt(module, edge.id, event, exactPointer)}
          // Con la mano solo se navega: un clic no abre el popup de nada.
          onNodeClick={(event, node) => canvasTool !== 'hand' && publishNodeClick(event, node.id)}
          onEdgeClick={(event, edge) => canvasTool !== 'hand' && publishEdgeClick(event, edge.id)}
          // Un recuadro no parte un grupo: si toca una de sus figuras, lo toma entero.
          onSelectionEnd={() => {
            const { diagram: current, selection: chosen } = store();
            if (current) store().setSelection({ ...chosen, nodeIds: withWholeGroups(current, chosen.nodeIds) });
          }}
          onMoveStart={(event) => {
            if (!event) return;
            useContextMenuStore.getState().close();
          }}
          onPaneContextMenu={(event) => openContextMenu(event, { kind: 'pane' }, screenToFlowPosition)}
          onNodeContextMenu={(event, node) => {
            const edgeId = edgeOfLooseEnd(node.id);
            openContextMenu(event, edgeId ? { kind: 'edge', id: edgeId } : { kind: 'node', id: node.id }, screenToFlowPosition);
          }}
          // Sobre una flecha cuenta el punto exacto de la línea, no el de la cuadrícula.
          onEdgeContextMenu={(event, edge) => openContextMenu(event, { kind: 'edge', id: edge.id }, ({ x, y }) => exactPointer({ clientX: x, clientY: y }))}
          onPaneClick={() => {
            useHighlightStore.getState().setHighlight(null);
          }}
          multiSelectionKeyCode="Shift"
          selectionKeyCode={null}
          // Puntero: arrastrar sobre el fondo traza un recuadro (solo cuenta lo que queda
          // entero dentro, así un carril no se selecciona por rozarlo); la rueda del medio desplaza.
          selectionOnDrag={canvasTool === 'pointer'}
          selectionMode={SelectionMode.Full}
          // Mantener Alt y arrastrar desplaza la vista con cualquier herramienta.
          panOnDrag={canvasTool === 'hand' ? true : [1]}
          panActivationKeyCode="Alt"
          nodesDraggable={canvasTool === 'pointer'}
          nodesConnectable={canvasTool === 'pointer'}
          elementsSelectable={canvasTool !== 'hand'}
          deleteKeyCode={isMoving ? null : ['Delete', 'Backspace']}
          connectionMode={ConnectionMode.Loose}
          connectionLineType={ConnectionLineType.SmoothStep}
          connectionLineStyle={{ stroke: 'var(--color-accent)', strokeWidth: 1.5 }}
          connectionRadius={28}
          elevateNodesOnSelect={false}
          // La flecha seleccionada se dibuja sobre los nodos: si un vértice la lleva por
          // detrás de uno, se ve todo su recorrido mientras se edita.
          elevateEdgesOnSelect
          snapToGrid
          snapGrid={[snapStep, snapStep]}
          minZoom={MIN_ZOOM}
          maxZoom={2}
          zoomOnDoubleClick={false}
        >
          {/* Dentro del viewport, que es lo que se captura al exportar: fuera, la imagen perdía las puntas huecas. */}
          <ViewportPortal>
            <svg className="pointer-events-none absolute size-0" aria-hidden>
              <defs>
                {[null, ...PALETTE, ...customEdgeColors(view?.drawn ?? null)].map((color) => (
                  <marker key={hollowMarkerId(color?.id)} id={hollowMarkerId(color?.id)} markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
                    <path d="M1 1 11 6 1 11Z" style={{ fill: 'var(--color-board)', stroke: color?.css ?? 'var(--color-edge)' }} strokeWidth="1.3" strokeLinejoin="round" />
                  </marker>
                ))}
              </defs>
            </svg>
          </ViewportPortal>
          {grid.visible ? (
            <Background variant={BackgroundVariant.Lines} gap={grid.size} lineWidth={1} color="var(--color-line)" />
          ) : (
            <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--color-dot)" />
          )}
          {/* Con Alt presionado estas capas se apartan para dejar desplazar la vista. */}
          {canvasTool === 'lasso' && !panKeyHeld && module && <LassoLayer module={module} />}
          {canvasTool === 'pen' && !panKeyHeld && module && <PenLayer module={module} />}
          {canvasTool === 'eraser' && !panKeyHeld && <EraserLayer />}
          <AttachmentMarks />
          <GroupMarks />
          <LockBadges />
          <GuideLines />
        </ReactFlow>

        {notice && (
          <div
            role="status"
            className="pointer-events-none absolute top-20 left-1/2 z-30 max-w-md -translate-x-1/2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink-600 shadow-panel"
          >
            {notice}
          </div>
        )}
      </div>
    </DrawnDiagramContext.Provider>
  );
}

const store = () => useDiagramStore.getState();

/** Deja solo la flecha nueva seleccionada para poder cambiar su tipo al instante. */
function showNewEdge(edgeId: string): void {
  store().setSelection({ nodeIds: [], edgeIds: [edgeId] });
  useUiStore.getState().showElement('properties');
}

/** La flecha de la que un nodo es la punta suelta, o undefined si no es una punta. */
function edgeOfLooseEnd(nodeId: string): string | undefined {
  const diagram = store().diagram;
  const node = diagram?.nodes.find((candidate) => candidate.id === nodeId);
  return node && isLooseEnd(node) ? diagram?.edges.find((edge) => edge.sourceId === nodeId || edge.targetId === nodeId)?.id : undefined;
}

/** Clic derecho: en vez del menú del navegador, el de Trazo, en el punto exacto del clic. */
function openContextMenu(
  event: ReactMouseEvent | MouseEvent,
  target: ContextMenuTarget,
  screenToFlowPosition: (point: { x: number; y: number }) => { x: number; y: number },
): void {
  event.preventDefault();
  const screen = { x: event.clientX, y: event.clientY };
  useContextMenuStore.getState().open({ target, screen, flow: screenToFlowPosition(screen) });
}

/** Si el toque en curso acaba de tomar un grupo: su clic no debe pasar ya a una sola figura. */
let pickedGroupOnPress = false;

/**
 * Toma el grupo entero al apretar sobre una de sus figuras, sin esperar al clic: así,
 * si lo que sigue es un arrastre, ya se mueve todo el grupo.
 */
function pickGroupOnPress(event: ReactPointerEvent): void {
  pickedGroupOnPress = false;
  if (event.button !== 0 || event.shiftKey || event.altKey) return;
  const target = event.target as Element;
  if (target.closest('.react-flow__handle, .react-flow__resize-control')) return;
  const nodeId = target.closest<HTMLElement>('.react-flow__node')?.dataset.id;
  const { diagram, selection } = store();
  if (!diagram || !nodeId || selection.nodeIds.includes(nodeId)) return;
  const nodeIds = clickedNodeIds(diagram, selection.nodeIds, nodeId);
  if (nodeIds.length === 1) return;
  store().setSelection({ nodeIds, edgeIds: [] });
  pickedGroupOnPress = true;
}

/** Con Shift, el grupo entero entra o sale de la selección junto con la figura en la que se hizo clic. */
function followGroup(nodeId: string): void {
  const { diagram, selection } = store();
  const group = diagram && groupOfNode(diagram, nodeId);
  if (!group) return;
  const others = selection.nodeIds.filter((id) => !group.nodeIds.includes(id));
  store().setSelection({ ...selection, nodeIds: selection.nodeIds.includes(nodeId) ? [...others, ...group.nodeIds] : others });
}

/**
 * Un clic simple deja solo ese elemento seleccionado (o su grupo, ver clickedNodeIds) y abre sus propiedades.
 * Sin esto, nodos y flechas pueden quedar juntos en la selección y el inspector
 * entra en modo múltiple sin el cambio de tipo de la conexión.
 * Shift conserva la selección múltiple de React Flow.
 */
function publishNodeClick(event: ReactMouseEvent, nodeId: string): void {
  // La barra de formato se dibuja fuera de la figura, pero React le hace llegar sus clics igual.
  if (!event.currentTarget.contains(event.target as Node)) return;
  if (event.shiftKey) return followGroup(nodeId);
  const edgeId = edgeOfLooseEnd(nodeId);
  if (edgeId) return publishEdgeClick(event, edgeId);
  const { diagram, selection } = store();
  if (diagram && !pickedGroupOnPress) store().setSelection({ nodeIds: clickedNodeIds(diagram, selection.nodeIds, nodeId), edgeIds: [] });
  showProperties(nodeId, event);
}

function publishEdgeClick(event: ReactMouseEvent, edgeId: string): void {
  if (event.shiftKey) return;
  store().setSelection({ nodeIds: [], edgeIds: [edgeId] });
  showProperties(edgeId, event);
}

/** Lo que se espera un segundo toque antes de tomar el primero como un clic simple. */
const DOUBLE_TAP_MS = 350;
let pendingTap: number | undefined;

/**
 * Abre las propiedades del elemento. Donde el inspector tapa el lienzo, se espera por si viene un
 * segundo toque: si no, lo recibiría el inspector y nunca se podría editar el texto.
 */
function showProperties(elementId: string, event: ReactMouseEvent): void {
  const show = () => useUiStore.getState().setInspectorTab('element');
  if (!window.matchMedia(INSPECTOR_SHEET_QUERY).matches) return show();
  window.clearTimeout(pendingTap);
  // El segundo toque edita el texto: no abre nada.
  if (event.detail > 1) return;
  pendingTap = window.setTimeout(() => {
    const { selection, editingNodeId, editingEdgeId } = store();
    const isStillSelected = [...selection.nodeIds, ...selection.edgeIds].includes(elementId);
    if (isStillSelected && editingNodeId === null && editingEdgeId === null) show();
  }, DOUBLE_TAP_MS);
}

/** Distancia en pantalla a la que una guía atrae al nodo: igual a cualquier zoom. */
const GUIDE_SCREEN_DISTANCE = 8;

/**
 * Ajusta un nodo que se arrastra a los bordes y centros de los demás (ver
 * alignmentGuides). Se compara en coordenadas absolutas con los nodos que no son
 * contenedores ni marcos, sin contar los suyos propios (sus hijos).
 */
function alignToNeighbors(module: DiagramModule, diagram: Diagram, node: DiagramNode, position: { x: number; y: number }, threshold: number) {
  const parent = node.parentId ? diagram.nodes.find((candidate) => candidate.id === node.parentId) : undefined;
  const origin = parent ? absolutePosition(diagram, parent) : { x: 0, y: 0 };
  const others = diagram.nodes
    .filter((other) => other.id !== node.id && other.parentId !== node.id)
    .filter((other) => {
      const kind = module.nodeKinds[other.artifactType];
      return kind && !kind.isContainer && !kind.gripOnly;
    })
    .map((other) => ({ ...absolutePosition(diagram, other), ...other.size }));
  const snap = snapToGuides({ x: origin.x + position.x, y: origin.y + position.y, ...node.size }, others, threshold);
  return { position: { x: snap.position.x - origin.x, y: snap.position.y - origin.y }, guides: snap.guides };
}

function applyNodeChanges(module: DiagramModule, changes: NodeChange<ArtifactFlowNode>[], zoom: number): void {
  const diagram = store().diagram;
  const gridStep = visibleGridStep();
  const moves = new Map<string, NodeMove>();
  const resizedSizes = new Map<string, { width: number; height: number }>();
  // Al redimensionar desde la izquierda o arriba también cambia la posición; el imán
  // no debe actuar ahí, o devolvería el borde a su vecino y crecería el lado opuesto.
  const resizing = new Set(changes.flatMap((change) => (change.type === 'dimensions' && change.resizing ? [change.id] : [])));
  // Las guías de alineación solo se usan al arrastrar un único nodo.
  const dragged = changes.filter((change) => change.type === 'position' && change.dragging);
  let guides: Guide[] = [];
  for (const change of changes) {
    if (change.type !== 'position' || !change.position) continue;
    const node = diagram?.nodes.find((candidate) => candidate.id === change.id);
    const kind = node && module.nodeKinds[node.artifactType];
    // Los que solo se deslizan en horizontal conservan su fila.
    const requested = kind?.dragAxis === 'x' && node ? { x: change.position.x, y: node.position.y } : change.position;
    const snapsToNeighbors = diagram && node && kind && node.parentId === null && isMagnetic(kind) && !resizing.has(change.id);
    let position = snapsToNeighbors
      ? snapContainerPosition(diagram, node.id, requested, node.size, magneticContainers(module))
      : requested;
    if (diagram && node && kind && !snapsToNeighbors && dragged.length === 1 && change.dragging) {
      const snap = alignToNeighbors(module, diagram, node, position, GUIDE_SCREEN_DISTANCE / zoom);
      position = kind.dragAxis === 'x' ? { x: snap.position.x, y: position.y } : snap.position;
      guides = snap.guides;
    }
    moves.set(change.id, { id: change.id, position });
  }
  for (const change of changes) {
    if (change.type !== 'dimensions' || !change.resizing || !change.dimensions) continue;
    let nextSize = { width: change.dimensions.width, height: change.dimensions.height };
    if (gridStep !== null && diagram) {
      const node = diagram.nodes.find((candidate) => candidate.id === change.id);
      const kind = node && module.nodeKinds[node.artifactType];
      if (node && kind) {
        const parent = node.parentId ? diagram.nodes.find((candidate) => candidate.id === node.parentId) : undefined;
        const origin = parent ? absolutePosition(diagram, parent) : { x: 0, y: 0 };
        const pendingMove = moves.get(change.id);
        const requestedRel = pendingMove?.position ?? node.position;
        const snapped = snapResizeToGrid({
          currentPos: { x: origin.x + node.position.x, y: origin.y + node.position.y },
          currentSize: node.size,
          requestedPos: { x: origin.x + requestedRel.x, y: origin.y + requestedRel.y },
          requestedSize: nextSize,
          step: gridStep,
          minSide: Math.min(kind.defaultSize.width, kind.defaultSize.height, 40),
          keepAspectRatio: kind.keepAspectRatio,
          movedLeft: pendingMove !== undefined && Math.abs(pendingMove.position.x - node.position.x) > 0.01,
          movedTop: pendingMove !== undefined && Math.abs(pendingMove.position.y - node.position.y) > 0.01,
        });
        nextSize = snapped.size;
        if (pendingMove) {
          moves.set(change.id, { id: change.id, position: { x: snapped.position.x - origin.x, y: snapped.position.y - origin.y } });
        }
      }
    }
    resizedSizes.set(change.id, nextSize);
  }
  // Solo los lotes con movimientos cambian las guías (otros lotes, como la selección, no las borran).
  if (changes.some((change) => change.type === 'position')) useGuidesStore.getState().setGuides(guides);
  const moveList = [...moves.values()];
  const apply = () => {
    for (const [id, size] of resizedSizes) store().resizeNode(id, size);
    if (moveList.length > 0) store().moveNodes(moveList);
  };
  if (resizing.size > 0) keepingAlignment(module, apply);
  else apply();

  const selectChanges = changes.filter((change) => change.type === 'select');
  if (selectChanges.length > 0) {
    const { selection } = store();
    store().setSelection({ ...selection, nodeIds: applySelect(selection.nodeIds, selectChanges) });
  }
}

function applyEdgeSelection(changes: EdgeChange<FlowEdge>[]): void {
  const selectChanges = changes.filter((change) => change.type === 'select');
  if (selectChanges.length === 0) return;
  const { selection } = store();
  store().setSelection({ ...selection, edgeIds: applySelect(selection.edgeIds, selectChanges) });
}

function applySelect(current: string[], changes: { id: string; selected: boolean }[]): string[] {
  const ids = new Set(current);
  for (const change of changes) {
    if (change.selected) ids.add(change.id);
    else ids.delete(change.id);
  }
  return [...ids];
}

/** Una flecha que llega a algo enlazado y encima de su figura se une a la figura, que es lo que se ve. */
function connectionEnds(module: DiagramModule, diagram: Diagram, sourceId: string, targetId: string) {
  const visible = (id: string) => {
    const node = diagram.nodes.find((candidate) => candidate.id === id);
    return (node && mergedHost(module, diagram, node)?.id) ?? id;
  };
  return { source: visible(sourceId), target: visible(targetId) };
}

const attachedNotice = (module: DiagramModule, host: DiagramNode) =>
  `Enlazado a «${displayName(module, host)}»: ahora son una sola pieza. Edítalo en Propiedades o suéltalo con clic derecho y «Desenlazar».`;

/**
 * Al soltar nodos tras arrastrarlos, entran en el carril que quede bajo su centro (o
 * salen de él); un texto o ecuación soltado sobre una figura se enlaza a ella.
 * Devuelve las figuras a las que se enlazó algo.
 */
function placeIntoContainers(module: DiagramModule, draggedIds: string[]): DiagramNode[] {
  const diagram = store().diagram;
  if (!diagram) return [];
  const isContainer = (node: DiagramNode) => module.nodeKinds[node.artifactType]?.isContainer ?? false;
  const dragged = new Set(draggedIds);

  // Solo los contenedores marcados como anidables entran en otro; un hijo arrastrado
  // junto con su padre ya se mueve con él.
  const placeable = (node: DiagramNode) => !isContainer(node) || (module.nodeKinds[node.artifactType]?.nestable ?? false);
  const candidates = diagram.nodes.filter(
    (node) => dragged.has(node.id) && placeable(node) && !(node.parentId && dragged.has(node.parentId)),
  );
  const touchedParents: (string | null)[] = [];
  const newHosts: DiagramNode[] = [];
  for (const node of candidates) {
    const currentHost = attachmentHost(module, diagram, node);
    const host = attachTarget(module, diagram, node, dragged) ?? currentHost;
    if (host) {
      if (host.id !== currentHost?.id) newHosts.push(host);
      store().reparentNodes([node.id], host.id);
      continue;
    }
    const container = findContainerAt(diagram, centerOf(diagram, node), containersFor(module, node.artifactType), node.id);
    touchedParents.push(node.parentId, container?.id ?? null);
    store().reparentNodes([node.id], container?.id ?? null);
    if (container && module.nodeKinds[node.artifactType]?.centerInContainer) centerInParent(node.id);
  }
  // Un carril que entra, sale o se mueve dentro de un marco reordena las columnas.
  repackLaneFrames(module, touchedParents);
  // Un marco soltado encima de carriles sueltos los adopta.
  for (const id of draggedIds) adoptLanes(module, id);
  return newHosts;
}

function centerOf(diagram: Diagram, node: DiagramNode) {
  const origin = absolutePosition(diagram, node);
  return { x: origin.x + node.size.width / 2, y: origin.y + node.size.height / 2 };
}

function useNotice() {
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { notice, showNotice };
}

/** Al abrir otro diagrama (p. ej. desde una plantilla), lo encuadra completo en pantalla. */
function useFitViewOnOpen(diagramId: string | undefined) {
  const { fitView, setViewport } = useReactFlow();
  const flowStore = useStoreApi();
  useEffect(() => {
    const diagram = store().diagram;
    if (!diagramId || !diagram) return;
    // Vacío no hay qué encuadrar: React Flow dejaría el pedido pendiente y movería la vista al aparecer la primera figura.
    if (diagram.nodes.length === 0) {
      void setViewport({ x: 0, y: 0, zoom: 1 });
      return;
    }
    // Se espera un fotograma para que React Flow ya tenga los nodos nuevos.
    const frame = window.requestAnimationFrame(() => {
      const { width, height } = flowStore.getState();
      const padding = toPadding(marginsFor(diagram, width));
      const box = diagram.frames.length > 0 ? allFramesBox(diagram) : null;
      if (box) void setViewport(getViewportForBounds(box, width, height, MIN_ZOOM, 1, padding));
      else void fitView({ padding, maxZoom: 1 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [diagramId, fitView, setViewport, flowStore]);
}

/** Aleja o desplaza la vista lo justo para que se vea esa zona del diagrama. */
function useRevealBox() {
  const { getViewport, setViewport } = useReactFlow();
  const flowStore = useStoreApi();
  return useCallback(
    (diagram: Diagram, box: ReturnType<typeof boundingBox>) => {
      const { width, height } = flowStore.getState();
      const next = box && revealViewport(box, getViewport(), { width, height }, marginsFor(diagram, width));
      if (next) void setViewport(next, { duration: 350 });
    },
    [getViewport, setViewport, flowStore],
  );
}

const boxOfNodes = (diagram: Diagram, isIncluded: (node: DiagramNode) => boolean) =>
  boundingBox(diagram.nodes.filter(isIncluded).map((node) => ({ ...absolutePosition(diagram, node), width: node.size.width, height: node.size.height })));

/** Al encender la tira o reproducir, para que se vea lo de todos los cuadros. */
function useRevealAllFrames(shown: string | null) {
  const reveal = useRevealBox();
  useEffect(() => {
    const diagram = store().diagram;
    if (shown && diagram) reveal(diagram, allFramesBox(diagram));
  }, [shown, reveal]);
}

/** Lo que se agrega junto a otra figura puede quedar fuera de la pantalla. */
function useRevealAdded() {
  const reveal = useRevealBox();
  const addedId = useCanvasInteractionStore((state) => state.addedId);
  useEffect(() => {
    const diagram = store().diagram;
    if (addedId && diagram) reveal(diagram, boxOfNodes(diagram, (node) => node.id === addedId));
  }, [addedId, reveal]);
}

function useResetViewOnOpen(diagramId: string | undefined) {
  useEffect(() => {
    if (diagramId) useCanvasViewStore.getState().reset();
  }, [diagramId]);
}

/**
 * Al resaltar algo (un problema, el paso del recorrido), lo muestra moviendo la
 * vista lo menos posible (ver revealViewport): si ya se ve no se mueve, y nunca
 * se acerca. El mismo resaltado repetido (p. ej. el panel que lo emite se volvió
 * a montar al cambiar el ancho de la ventana) no mueve la vista.
 * Sin elementos concretos (p. ej. "falta el nodo inicial") tampoco.
 */
function useRevealHighlight(highlight: Highlight | null) {
  const reveal = useRevealBox();
  const lastShown = useRef('');
  useEffect(() => {
    const diagram = store().diagram;
    if (!highlight || !diagram) {
      lastShown.current = '';
      return;
    }
    const edgeEnds = diagram.edges
      .filter((edge) => highlight.edgeIds.includes(edge.id))
      .flatMap((edge) => [edge.sourceId, edge.targetId]);
    const ids = [...new Set([...highlight.nodeIds, ...edgeEnds])].sort();
    const key = `${diagram.id}:${ids.join(',')}`;
    if (ids.length === 0 || key === lastShown.current) return;
    lastShown.current = key;
    reveal(diagram, boxOfNodes(diagram, (node) => ids.includes(node.id)));
  }, [highlight, reveal]);
}

/** Ctrl+Z deshace; Ctrl+Y o Ctrl+Mayús+Z rehace. No interfiere al escribir texto. */
function useUndoRedoShortcuts() {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (isTypingTarget(target)) return;
      if (!(event.ctrlKey || event.metaKey)) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        store().undo();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        store().redo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
