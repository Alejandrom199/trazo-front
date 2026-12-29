import { BaseEdge, EdgeLabelRenderer, useInternalNode, useReactFlow, type EdgeProps, type InternalNode } from '@xyflow/react';
import { faLock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { absolutePosition, EDGE_OFFSET_KEY, hasEdgeLock, isEdgeFixed, isEquationLabel, isLooseEnd, LABEL_OFFSET_KEY, LOOSE_END_SIZE, readEdgeColor, readLabelOffset, readMovingDot, type DiagramEdge, type DotDirection, type EdgeEnd, type Position } from '@/core/model';
import type { EdgeDetail, EdgeTextKind } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { Equation } from '@/diagrams/shared/Equation';
import { centeredSpacingStyle } from '@/diagrams/shared/letterSpacing';
import type { FlowEdge } from './adapters';
import { useDrawnDiagram } from './canvasFrames';
import { connectionPath } from './connectionPath';
import { EditableText } from './EditableText';
import type { Rect } from './edgeGeometry';
import { sourceDiamondPath } from './edgeMarkers';
import { moveOrthogonalSegment, nearestSegment, type EdgePath } from './edgePath';
import { editEdgeAt } from './editEdgeAt';
import { ALIGN_DISTANCE, allowsLooseEnds, CONNECTION_POINT_DISTANCE, connectionPointAt, looseEndSpot, moveEndToNode, moveEndToPoint, moveLooseEnd } from './looseEndActions';
import { joinAt, jointAt, segmentsAt, straightJointSpot, straightWaypointSpot } from './splitEdge';
import { snapPoint, useGridStore, visibleGridStep } from './gridStore';
import { useMediaQuery } from '@/ui/useMediaQuery';
import { VariableChip } from '@/ui/variables/VariableFields';
import { useCanvasInteractionStore } from './canvasInteractionStore';
import { useCanvasViewStore } from './canvasViewStore';
import { useActiveModule } from './useActiveModule';
import { useExactPointer } from './useExactPointer';

function rectOf(node: InternalNode): Rect {
  return {
    ...node.internals.positionAbsolute,
    width: node.measured.width ?? node.width ?? 0,
    height: node.measured.height ?? node.height ?? 0,
  };
}

/**
 * Conexión entre dos nodos, con el recorrido que declara su tipo y su texto
 * (guarda [condición] o etiqueta libre). Seleccionada:
 *   - recorrido libre: arrastrar un tramo de la línea lo desplaza (sin crear
 *     vértices); los vértices se agregan con clic derecho, y cada uno ● se arrastra
 *     y con doble clic se quita.
 *   - doble clic sobre la línea escribe su texto o, donde se puede dividir, pregunta qué hacer.
 *   - horizontal (mensaje): un tirador en su origen que la sube o la baja.
 * Bloqueada (core/model/edgeLock) no se mueve nada de esto; su texto se puede seguir escribiendo.
 */
export function FlowEdgeView({ id, source, target, data, style, markerEnd, selected }: EdgeProps<FlowEdge>) {
  const module = useActiveModule();
  const diagram = useDrawnDiagram();
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  const isEditing = useDiagramStore((state) => state.editingEdgeId === id);
  const startDrag = useWaypointDrag(id);
  const startLineDrag = useLineDrag(id);
  const exactPointer = useExactPointer();
  const startJointDrag = useJointDrag();
  const startHeightDrag = useHeightDrag(id);
  const startLabelDrag = useLabelDrag();
  const reconnect = useReconnect(id);
  const pointerTool = useCanvasInteractionStore((state) => state.tool === 'pointer');
  const showLocks = useCanvasViewStore((state) => state.showLocks);

  if (!sourceNode || !targetNode || !data || !module || !diagram) return null;

  const { edge, opacity, detail } = data;
  const dotDirection = readMovingDot(edge);
  const kind = module.edgeKinds[edge.artifactType];
  const path = connectionPath(diagram, module, edge, rectOf(sourceNode), rectOf(targetNode));
  const isHorizontal = kind?.layout === 'horizontal';
  const isFixed = isEdgeFixed(diagram, edge);
  const isLooseAt = (end: EdgeEnd) => diagram.nodes.some((node) => node.id === (end === 'source' ? source : target) && isLooseEnd(node));
  const labelOffset = readLabelOffset(edge);
  const start = path.controlPoints[0];
  const toward = path.sourceHeading;
  const stroke = typeof style?.stroke === 'string' ? style.stroke : 'var(--color-edge)';

  return (
    <>
      <BaseEdge
        id={id}
        path={path.d}
        style={{ ...style, opacity: reconnect.preview ? 0.35 : opacity }}
        markerEnd={markerEnd}
        interactionWidth={16}
      />
      {selected && !isHorizontal && !reconnect.preview && (
        // Franja invisible sobre la línea seleccionada: arrastrarla desplaza el tramo;
        // doble clic: ver editEdgeAt.
        <path
          d={path.d}
          className="nodrag nopan"
          style={{ fill: 'none', stroke: 'transparent', strokeWidth: 16, cursor: isFixed ? 'default' : 'move', pointerEvents: 'stroke' }}
          onPointerDown={isFixed ? undefined : (event) => startLineDrag(event, edge, path)}
          onDoubleClick={(event) => {
            event.stopPropagation();
            editEdgeAt(module, id, event, exactPointer);
          }}
        />
      )}
      {kind?.sourceMarker && start && toward && !reconnect.preview && (
        <path
          d={sourceDiamondPath(start, toward)}
          fill={kind.sourceMarker === 'diamond-filled' ? stroke : 'var(--color-shape-fill)'}
          stroke={stroke}
          strokeWidth={1.2}
          strokeLinejoin="round"
          style={{ pointerEvents: 'none', opacity }}
        />
      )}
      {dotDirection && <MovingDot path={path} direction={dotDirection} color={readEdgeColor(edge)?.css ?? 'var(--color-accent)'} opacity={opacity} />}
      {reconnect.preview && (
        // Vista previa mientras se arrastra un extremo hacia otro nodo.
        <path
          d={`M${reconnect.preview.from.x},${reconnect.preview.from.y} L${reconnect.preview.to.x},${reconnect.preview.to.y}`}
          // Sin eventos: al soltar, lo que está bajo el puntero debe ser el nodo, no esta línea.
          style={{ fill: 'none', stroke: 'var(--color-accent)', pointerEvents: 'none' }}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
      )}
      {reconnect.preview?.onConnectionPoint && (
        // El punto de conexión en el que quedaría fijo.
        <circle cx={reconnect.preview.to.x} cy={reconnect.preview.to.y} r={7} style={{ fill: 'var(--color-accent)', fillOpacity: 0.35, stroke: 'var(--color-accent)', pointerEvents: 'none' }} strokeWidth={1.5} />
      )}
      <EdgeLabelRenderer>
        {kind?.text && (
          <EdgeText
            edge={edge}
            detail={detail}
            textKind={kind.text}
            at={{ x: path.label.x + labelOffset.x, y: path.label.y + labelOffset.y }}
            above={isHorizontal}
            opacity={opacity}
            isEditing={isEditing && !isEquationLabel(edge)}
            isFixed={isFixed}
            onDragStart={(event) => startLabelDrag(event, edge)}
          />
        )}
        {module.variables && (
          <VariableChip elementId={id} className="top-0 left-0" style={{ transform: `translate(-50%, -50%) translate(${path.label.x + labelOffset.x}px, ${path.label.y + labelOffset.y + (edge.guard ? 20 : 0)}px)`, zIndex: 1000 }} />
        )}
        {showLocks && hasEdgeLock(edge) && <EdgeLockBadge at={{ x: path.label.x + labelOffset.x, y: path.label.y + labelOffset.y }} hasText={Boolean(kind?.text === 'guard' ? edge.guard : edge.label)} />}

        {selected && isHorizontal && !isFixed && (
          <Handle
            point={path.controlPoints[0]!}
            kind="height"
            title="Arrastra para subir o bajar el mensaje"
            onPointerDown={(event) => startHeightDrag(event, edge)}
          />
        )}
        {/* Extremos: se arrastran a otro nodo para reconectar la flecha. En un mensaje
            horizontal, el origen ya es el tirador de altura: solo se reconecta el destino.
            Una punta suelta se agarra igual sin seleccionar su flecha, con un tirador que aparece
            al pasar el ratón; también el punto que une dos tramos, que los mueve a los dos. */}
        {pointerTool &&
          !isFixed &&
          (['source', 'target'] as const)
            .filter((end) => (selected ? !(isHorizontal && end === 'source') : isLooseAt(end)))
            .map((end) => {
              const point = end === 'source' ? path.controlPoints[0]! : path.controlPoints.at(-1)!;
              const fixed = end === 'source' ? path.controlPoints.at(-1)! : path.controlPoints[0]!;
              const jointId = jointAt(diagram, edge, end);
              if (jointId) {
                // El punto de unión mueve los dos tramos: si el otro está fijo, no se puede.
                if (segmentsAt(diagram, jointId)?.some((segment) => isEdgeFixed(diagram, segment))) return null;
                return (
                  <Handle
                    key={end}
                    point={point}
                    kind={selected ? 'vertex' : 'loose'}
                    title="Arrastra para mover la unión; con Shift, la flecha queda recta. Doble clic para volver a unir los dos tramos"
                    onPointerDown={(event) => startJointDrag(event, jointId)}
                    onDoubleClick={() => joinAt(module, jointId)}
                  />
                );
              }
              return (
                <Handle
                  key={end}
                  point={point}
                  kind={selected ? 'end' : 'loose'}
                  title="Arrastra este extremo a otro nodo para reconectar la flecha"
                  onPointerDown={(event) => reconnect.start(event, end, fixed)}
                />
              );
            })}
        {selected &&
          !isHorizontal &&
          !isFixed &&
          edge.waypoints.map((point, index) => (
            <Handle
              key={`vertex-${index}`}
              point={point}
              kind="vertex"
              title="Arrastra para mover el vértice; con Shift, la línea queda recta. Doble clic para quitarlo"
              onPointerDown={(event) => startDrag(event, edge, index)}
              onDoubleClick={() =>
                useDiagramStore.getState().updateEdge(id, { waypoints: edge.waypoints.filter((_, i) => i !== index) })
              }
            />
          ))}
      </EdgeLabelRenderer>
    </>
  );
}

/** Todos los puntos tardan lo mismo en su flecha: los que salen a la vez llegan a la vez. */
const DOT_TRAVEL_TIME = '1.6s';

/** Punto que recorre la flecha sin parar (ver core/model/edgeMotion). Con menos movimiento, quieto en el medio. */
function MovingDot({ path, direction, color, opacity }: { path: EdgePath; direction: DotDirection; color: string; opacity: number | undefined }) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <circle data-moving-dot data-export-ignore r={5} cx={isStill ? path.label.x : 0} cy={isStill ? path.label.y : 0} style={{ fill: color, pointerEvents: 'none', opacity }}>
      {!isStill && <animateMotion dur={DOT_TRAVEL_TIME} repeatCount="indefinite" path={path.d} calcMode="linear" keyTimes="0;1" keyPoints={direction === 'forward' ? '0;1' : '1;0'} />}
    </circle>
  );
}

/** Candado de una flecha: junto a su texto o, sin él, en su punto medio. No sale al exportar. */
function EdgeLockBadge({ at, hasText }: { at: Position; hasText: boolean }) {
  return (
    <span
      data-export-ignore
      data-edge-lock
      title="Bloqueada: no se puede mover ni borrar"
      className="pointer-events-none absolute flex size-[18px] items-center justify-center rounded-full border border-line bg-surface text-[9px] text-ink-600 shadow-panel"
      style={{ transform: `translate(-50%, -50%) translate(${at.x}px, ${at.y - (hasText ? 20 : 0)}px)`, zIndex: 1000 }}
    >
      <FontAwesomeIcon icon={faLock} />
    </span>
  );
}

interface EdgeTextProps {
  edge: DiagramEdge;
  detail: EdgeDetail | undefined;
  textKind: EdgeTextKind;
  at: Position;
  /** Encima de la línea (mensajes) en vez de centrado sobre ella. */
  above: boolean;
  opacity: number | undefined;
  isEditing: boolean;
  /** Flecha bloqueada: el texto se puede escribir, pero no mover. */
  isFixed: boolean;
  /** Empieza a arrastrar el texto a otra posición. */
  onDragStart: (event: ReactPointerEvent) => void;
}

const store = () => useDiagramStore.getState();

/**
 * Texto de la conexión: la guarda entre corchetes, la ecuación dibujada o la etiqueta tal cual.
 * Doble clic para escribirlo; la ecuación, en su propio editor (EquationEditorHost).
 */
function EdgeText({ edge, detail, textKind, at, above, opacity, isEditing, isFixed, onDragStart }: EdgeTextProps) {
  const isGuard = textKind === 'guard';
  const isEquation = !isGuard && isEquationLabel(edge);
  const value = isGuard ? (edge.guard ?? '') : edge.label;
  if (!isEditing && !value) return null;

  const commit = (text: string) => {
    if (isGuard) store().setEdgeGuard(edge.id, text === '' ? null : text);
    else store().updateEdge(edge.id, { label: text });
    store().startEditingEdge(null);
  };

  return (
    <div
      title={isEditing ? undefined : isFixed ? 'Está bloqueado: no se puede mover. Doble clic para editarlo' : 'Arrastra para mover el texto. Doble clic para editarlo'}
      onPointerDown={isEditing || isFixed ? undefined : onDragStart}
      className={`trazo-edge-label nodrag nopan pointer-events-auto absolute rounded-md px-1.5 py-0.5 whitespace-nowrap ${detail?.note ? 'text-center' : ''} ${isEquation ? 'text-[17px]' : 'text-xs'} ${
        isEditing ? '' : isFixed ? 'cursor-default ' : 'cursor-move '
      }${
        above ? 'text-ink-900' : 'bg-board text-ink-600'
      }`}
      // zIndex: las flechas entre nodos de un carril se elevan sobre él; el texto debe quedar encima de ellas.
      style={{
        transform: `translate(-50%, ${above ? '-100%' : '-50%'}) translate(${at.x}px, ${at.y - (above ? 2 : 0)}px)`,
        zIndex: 1000,
        opacity,
      }}
      data-edge-label={edge.id}
      onDoubleClick={() => store().startEditingEdge(edge.id)}
    >
      {isEditing ? (
        <span className="flex items-center">
          {isGuard && '['}
          <EditableText
            initialValue={value}
            multiline={false}
            placeholder={isGuard ? 'condición' : 'mensaje'}
            className="min-w-16"
            onCommit={commit}
            onCancel={() => store().startEditingEdge(null)}
          />
          {isGuard && ']'}
        </span>
      ) : isGuard ? (
        `[${value}]`
      ) : isEquation ? (
        <Equation latex={value} owner={edge} />
      ) : (
        <>
          {detail?.symbol && <><span className="text-[14px]"><Equation latex={detail.symbol} owner={edge} inline /></span> = </>}
          <span className="inline-block" style={centeredSpacingStyle(edge)}>{value}</span>
        </>
      )}
      {!isEditing && detail?.note && <span className={`block text-[11px] leading-tight font-semibold tabular-nums ${detail.note.tone === 'danger' ? 'text-danger' : 'text-accent'}`}>{detail.note.text}</span>}
    </div>
  );
}

interface HandleProps {
  point: Position;
  kind: 'vertex' | 'height' | 'end' | 'loose';
  title: string;
  onPointerDown: (event: ReactPointerEvent) => void;
  onDoubleClick?: () => void;
}

const HANDLE_SIZE = 11;

/**
 * Tirador de edición del recorrido, en coordenadas del lienzo. La posición va en
 * un contenedor sin tamaño y el agrandado al pasar el ratón en el tirador: si
 * `scale` y la traslación compartieran elemento, el escalado multiplicaría también
 * la traslación y el tirador saltaría lejos de su punto.
 */
function Handle({ point, kind, title, onPointerDown, onDoubleClick }: HandleProps) {
  const size = kind === 'loose' ? LOOSE_END_SIZE : HANDLE_SIZE;
  return (
    <div className="absolute" style={{ transform: `translate(${point.x}px, ${point.y}px)`, zIndex: 1001 }}>
      <div
        title={title}
        onPointerDown={onPointerDown}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onDoubleClick?.();
        }}
        className={`nodrag nopan pointer-events-auto absolute border-[1.5px] border-accent transition-transform hover:scale-125 ${kind === 'loose' ? 'opacity-0 hover:opacity-100' : ''} ${
          kind === 'end' ? 'rounded-[2px] bg-surface' : 'rounded-full bg-accent'
        } ${kind === 'height' ? 'cursor-ns-resize' : 'cursor-move'}`}
        style={{ width: size, height: size, left: -size / 2, top: -size / 2 }}
      />
    </div>
  );
}

/** Ajuste a la cuadrícula: al tamaño de la celda si se ve; si no, píxel a píxel. */
function useSnap() {
  const grid = useGridStore();
  const step = grid.visible ? grid.size : 1;
  return (value: number) => Math.round(value / step) * step;
}

/**
 * Arrastre de un vértice existente. Al empezar se guarda un checkpoint (todo el
 * gesto se deshace de una vez). Con la cuadrícula visible, se ajusta a sus celdas; con
 * Shift, se queda en la recta entre los puntos que tiene a cada lado.
 */
function useWaypointDrag(edgeId: string) {
  const { screenToFlowPosition } = useReactFlow();
  const exactPointer = useExactPointer();
  const module = useActiveModule();

  return (event: ReactPointerEvent, edge: DiagramEdge, index: number) => {
    const diagram = store().diagram;
    if (!diagram || !module) return;
    event.stopPropagation();
    event.preventDefault();
    store().checkpoint();
    let points = [...edge.waypoints];

    followPointer((moveEvent, straighten) => {
      const position = straighten
        ? straightWaypointSpot(module, diagram, edge, index, exactPointer(moveEvent))
        : snapPoint(screenToFlowPosition({ x: moveEvent.clientX, y: moveEvent.clientY }));
      points = points.map((point, i) => (i === index ? position : point));
      store().setEdgeWaypoints(edgeId, points);
    });
  };
}

/**
 * Arrastre de un tramo de la línea: lo desplaza, sin crear vértices por sí solo.
 *   - ortogonal: el tramo agarrado se mueve perpendicular a sí mismo (uno
 *     horizontal sube o baja); junto a un nodo se agrega un codo corto.
 *   - recta y curva: se mueven los vértices que limitan el tramo; un tramo de
 *     nodo a nodo, sin vértices, no se mueve (doble clic para agregar uno).
 * Un clic sin arrastrar no cambia nada. Todo el gesto es un paso de deshacer.
 */
function useLineDrag(edgeId: string) {
  const { screenToFlowPosition } = useReactFlow();

  return (event: ReactPointerEvent, edge: DiagramEdge, path: EdgePath) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const origin = { x: event.clientX, y: event.clientY };
    const grabbed = screenToFlowPosition(origin);
    const orthogonal = edge.routing === 'orthogonal';
    const segment = nearestSegment(path.points, grabbed);
    // En recta y curva, los vértices que limitan el tramo (índices en edge.waypoints).
    const bounding = [segment - 1, segment].filter((index) => index >= 0 && index < edge.waypoints.length);
    if (!orthogonal && bounding.length === 0) return;
    let started = false;

    followPointer((moveEvent) => {
      if (!started) {
        if (Math.hypot(moveEvent.clientX - origin.x, moveEvent.clientY - origin.y) < DRAG_THRESHOLD) return;
        store().checkpoint();
        started = true;
      }
      const pointer = snapPoint(screenToFlowPosition({ x: moveEvent.clientX, y: moveEvent.clientY }));
      if (orthogonal) {
        store().setEdgeWaypoints(edgeId, moveOrthogonalSegment(path.points, segment, pointer));
        return;
      }
      const delta = { x: pointer.x - grabbed.x, y: pointer.y - grabbed.y };
      store().setEdgeWaypoints(
        edgeId,
        edge.waypoints.map((point, index) => (bounding.includes(index) ? snapPoint({ x: point.x + delta.x, y: point.y + delta.y }) : point)),
      );
    });
  };
}

/**
 * Arrastre vertical de una conexión horizontal: cambia su altura, que se guarda
 * medida desde el borde superior del nodo de origen (core/model/horizontalEdge).
 */
function useHeightDrag(edgeId: string) {
  const { screenToFlowPosition } = useReactFlow();
  const snapValue = useSnap();

  return (event: ReactPointerEvent, edge: DiagramEdge) => {
    event.stopPropagation();
    event.preventDefault();
    const diagram = store().diagram;
    const source = diagram?.nodes.find((node) => node.id === edge.sourceId);
    if (!diagram || !source) return;
    store().checkpoint();
    const top = absolutePosition(diagram, source).y;

    followPointer((moveEvent) => {
      const y = screenToFlowPosition({ x: moveEvent.clientX, y: moveEvent.clientY }).y;
      // No sube por encima del borde superior del participante.
      const offset = Math.max(0, snapValue(y - top));
      store().setEdgeProps(edgeId, { ...edge.props, [EDGE_OFFSET_KEY]: offset });
    });
  };
}

/** Pasado este recorrido (en píxeles de pantalla) un clic se vuelve arrastre: así el doble clic sigue editando. */
const DRAG_THRESHOLD = 3;

/**
 * Arrastre del texto de una flecha: guarda su desplazamiento respecto del punto
 * medio (core/model/edgeLabel). Todo el gesto es un solo paso de deshacer.
 */
function useLabelDrag() {
  const { getZoom } = useReactFlow();

  return (event: ReactPointerEvent, edge: DiagramEdge) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const origin = { x: event.clientX, y: event.clientY };
    const base = readLabelOffset(edge);
    let dragging = false;

    followPointer((moveEvent) => {
      const zoom = getZoom();
      const dx = (moveEvent.clientX - origin.x) / zoom;
      const dy = (moveEvent.clientY - origin.y) / zoom;
      if (!dragging) {
        if (Math.hypot(moveEvent.clientX - origin.x, moveEvent.clientY - origin.y) < DRAG_THRESHOLD) return;
        dragging = true;
        store().checkpoint();
      }
      const offset = { x: Math.round(base.x + dx), y: Math.round(base.y + dy) };
      store().setEdgeProps(edge.id, { ...edge.props, [LABEL_OFFSET_KEY]: offset });
    });
  };
}

/**
 * Reconectar: se arrastra un extremo de la flecha y se suelta sobre otro nodo. Si
 * la conexión es válida (la misma regla del editor), la flecha pasa a ese nodo y
 * conserva su tipo si sigue valiendo; si no, vuelve a como estaba. En el diagrama libre,
 * soltado en un punto de conexión queda fijo en él (también si es de la misma figura), y
 * en el vacío, suelto.
 */
function useReconnect(edgeId: string) {
  const { getZoom } = useReactFlow();
  const exactPointer = useExactPointer();
  const module = useActiveModule();
  const [preview, setPreview] = useState<{ from: Position; to: Position; onConnectionPoint: boolean } | null>(null);

  const connectionPointUnder = (point: Position) => {
    const diagram = store().diagram;
    return diagram && module && allowsLooseEnds(module) ? connectionPointAt(module, diagram, point, CONNECTION_POINT_DISTANCE / getZoom()) : null;
  };

  /** Dónde quedaría la punta si se soltara en el vacío. */
  const spotFor = (point: Position, end: EdgeEnd) => {
    const diagram = store().diagram;
    const edge = diagram?.edges.find((candidate) => candidate.id === edgeId);
    if (!diagram || !edge || !module || !allowsLooseEnds(module)) return point;
    return looseEndSpot(module, diagram, [end === 'source' ? edge.targetId : edge.sourceId], point, ALIGN_DISTANCE / getZoom(), visibleGridStep());
  };

  const start = (event: ReactPointerEvent, end: EdgeEnd, fixed: Position) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const origin = { x: event.clientX, y: event.clientY };
    const move = (moveEvent: PointerEvent) => {
      const pointer = exactPointer(moveEvent);
      const anchor = connectionPointUnder(pointer);
      setPreview({ from: fixed, to: anchor?.point ?? spotFor(pointer, end), onConnectionPoint: anchor !== null });
    };
    const finish = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      setPreview(null);
      if (Math.hypot(upEvent.clientX - origin.x, upEvent.clientY - origin.y) < DRAG_THRESHOLD) return;
      const dropped = document.elementFromPoint(upEvent.clientX, upEvent.clientY)?.closest<HTMLElement>('.react-flow__node')?.dataset.id;
      const diagram = store().diagram;
      if (!diagram || !module) return;
      const point = exactPointer(upEvent);
      // La punta suelta se agarra sin haber elegido antes su flecha.
      store().setSelection({ nodeIds: [], edgeIds: [edgeId] });
      const anchor = connectionPointUnder(point);
      if (anchor) {
        store().applyChange((current) => moveEndToNode(module, current, edgeId, end, anchor.nodeId, anchor.side));
        return;
      }
      const droppedNode = diagram.nodes.find((node) => node.id === dropped);
      if (droppedNode && !isLooseEnd(droppedNode)) {
        store().applyChange((current) => moveEndToNode(module, current, edgeId, end, droppedNode.id));
        return;
      }
      if (!allowsLooseEnds(module)) return;
      store().applyChange((current) => moveEndToPoint(module, current, edgeId, end, spotFor(point, end)));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
  };

  return { preview, start };
}

/**
 * Arrastre del punto que une dos tramos: los dos lo siguen en vivo. Con Shift solo se
 * desliza por la recta entre sus extremos. Todo el gesto es un paso de deshacer.
 */
function useJointDrag() {
  const { getZoom } = useReactFlow();
  const exactPointer = useExactPointer();
  const module = useActiveModule();

  return (event: ReactPointerEvent, jointId: string) => {
    const diagram = store().diagram;
    if (event.button !== 0 || !module || !diagram) return;
    event.stopPropagation();
    event.preventDefault();
    const origin = { x: event.clientX, y: event.clientY };
    const neighborIds = (segmentsAt(diagram, jointId) ?? []).map((edge) => (edge.sourceId === jointId ? edge.targetId : edge.sourceId));
    let dragging = false;

    followPointer((moveEvent, straighten) => {
      if (!dragging) {
        if (Math.hypot(moveEvent.clientX - origin.x, moveEvent.clientY - origin.y) < DRAG_THRESHOLD) return;
        dragging = true;
        store().checkpoint();
      }
      const point = exactPointer(moveEvent);
      const spot = straighten
        ? straightJointSpot(module, diagram, jointId, point)
        : looseEndSpot(module, diagram, neighborIds, point, ALIGN_DISTANCE / getZoom(), visibleGridStep());
      store().adjustLayout((current) => moveLooseEnd(current, jointId, spot));
    });
  };
}

/**
 * Sigue el puntero hasta que se suelta el botón. El segundo dato dice si Shift está pulsado;
 * pulsarlo o soltarlo a mitad del arrastre se nota sin tener que mover el ratón.
 */
function followPointer(onMove: (event: PointerEvent, shiftHeld: boolean) => void): void {
  let last: PointerEvent | null = null;
  const move = (event: PointerEvent) => {
    last = event;
    onMove(event, event.shiftKey);
  };
  const toggleShift = (event: KeyboardEvent) => {
    if (event.key === 'Shift' && !event.repeat && last) onMove(last, event.type === 'keydown');
  };
  const stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('keydown', toggleShift);
    window.removeEventListener('keyup', toggleShift);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('keydown', toggleShift);
  window.addEventListener('keyup', toggleShift);
}
