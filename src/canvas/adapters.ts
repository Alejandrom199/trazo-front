import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { containerJoints, depthOf, hasEdgeLock, isLooseEnd, protectedNodeIds, readEdgeColor, type ContainerJoints, type Diagram, type DiagramEdge, type DiagramNode, type ElementIds } from '@/core/model';
import { mergedHost, type ArrowHead, type DiagramModule, type NodeDetail } from '@/core/registry';
import { dashArrayFor } from './edgePath';
import type { CanvasPresentation } from './canvasView';

/**
 * Traducción de nuestro modelo (Diagram) a los objetos que dibuja React Flow.
 * Va en un solo sentido: el store es la fuente de verdad y React Flow solo
 * pinta y avisa de cambios (componente "controlado").
 */

export type ArtifactNodeData = { node: DiagramNode; joints?: ContainerJoints; detail?: NodeDetail };
export type ArtifactFlowNode = Node<ArtifactNodeData, 'artifact'>;

export type FlowEdgeData = { edge: DiagramEdge };
export type FlowEdge = Edge<FlowEdgeData, 'flow'>;

/** Elementos a resaltar y con qué clase CSS (según la gravedad del problema). */
export interface CanvasHighlight {
  ids: ReadonlySet<string>;
  className: string;
}

const NO_HIGHLIGHT: CanvasHighlight = { ids: new Set(), className: '' };

function classNames(...names: (string | false | undefined)[]): string | undefined {
  const joined = names.filter(Boolean).join(' ');
  return joined || undefined;
}

/** Variables CSS del tema: las flechas cambian solas entre claro y oscuro. */
const EDGE_COLOR = 'var(--color-edge)';
const EDGE_COLOR_SELECTED = 'var(--color-accent)';

/** Puntas de React Flow; la hueca es un marcador propio definido en DiagramCanvas. */
const ARROW_MARKERS: Record<Exclude<ArrowHead, 'hollow'>, MarkerType> = { filled: MarkerType.ArrowClosed, open: MarkerType.Arrow };
export const HOLLOW_TRIANGLE_MARKER = 'trazo-triangle-hollow';
/** La punta hueca de cada color: un marcador no puede tomar el color de su línea en todos los navegadores. */
/** El id del <marker> de ese color. Un color escrito a mano trae símbolos (#, paréntesis) que no caben en una referencia url(#…). */
export const hollowMarkerId = (colorId?: string) => (colorId ? `${HOLLOW_TRIANGLE_MARKER}-${colorId.replace(/[^a-z0-9]+/g, '_')}` : HOLLOW_TRIANGLE_MARKER);

/** Las flechas van en la capa 0; lo de fondo, justo debajo. */
const BEHIND_EDGES = -1;
/** Lo de delante, sobre las figuras de cualquier contenedor; por debajo de la flecha seleccionada (1000 en React Flow). */
const ABOVE_FIGURES = 500;
const LAYER_Z_INDEX = { back: BEHIND_EDGES, front: ABOVE_FIGURES };

/** Puesto en el orden de dibujo de lo que va delante, mayor que el de cualquier nivel de anidamiento. */
const FRONT_ORDER = 1000;

export function toFlowNodes(
  diagram: Diagram,
  module: DiagramModule,
  selection: ElementIds,
  highlight: CanvasHighlight = NO_HIGHLIGHT,
  presentation?: CanvasPresentation,
): ArtifactFlowNode[] {
  const selected = new Set(selection.nodeIds);
  const undeletable = protectedNodeIds(diagram);
  const details = module.describeNodes?.(diagram);
  // Las puntas de una flecha con candado: si se movieran, la flecha se movería con ellas.
  const heldEnds = new Set(diagram.edges.filter(hasEdgeLock).flatMap((edge) => [edge.sourceId, edge.targetId]));
  const isContainer = (node: DiagramNode) => module.nodeKinds[node.artifactType]?.isContainer ?? false;
  // Un texto o ecuación enlazado y encima de su figura es parte de ella: el ratón y el recuadro
  // de selección lo atraviesan. Elegido desde Propiedades o Capas se comporta como cualquier nodo.
  const isMerged = (node: DiagramNode) => !selected.has(node.id) && mergedHost(module, diagram, node) !== null;
  const layerOf = (node: DiagramNode) => module.nodeKinds[node.artifactType]?.layer;
  return [...diagram.nodes]
    .sort((a, b) => drawOrder(a, module, diagram) - drawOrder(b, module, diagram))
    .map((node) => ({
      id: node.id,
      type: 'artifact',
      className: classNames(
        (module.nodeKinds[node.artifactType]?.isContainer || module.nodeKinds[node.artifactType]?.gripOnly) && 'trazo-container',
        isMerged(node) && 'trazo-merged',
        isLooseEnd(node) && 'trazo-loose-end',
        highlight.ids.has(node.id) && highlight.className,
        presentation?.dimmedNodeIds.has(node.id) && 'trazo-dimmed',
        module.nodeKinds[node.artifactType]?.secondaryDetail && 'trazo-secondary-detail',
      ),
      position: node.position,
      width: node.size.width,
      height: node.size.height,
      // Cada cambio del diagrama crea nodos nuevos. Sin `measured`, React Flow los da por
      // no medidos, descarta sus tiradores y deja de dibujar las flechas hasta volver a
      // medirlos: parpadeaban al arrastrar un vértice. El tamaño ya lo fija el modelo.
      measured: { width: node.size.width, height: node.size.height },
      parentId: node.parentId ?? undefined,
      // React Flow dibuja las flechas antes que las figuras: sin esto, un área de color las taparía.
      ...(layerOf(node) ? { zIndex: LAYER_Z_INDEX[layerOf(node)!] } : {}),
      selected: selected.has(node.id),
      ...(isMerged(node) ? { selectable: false } : {}),
      connectable: module.nodeKinds[node.artifactType]?.connectable ?? false,
      // Bloqueado: React Flow no lo deja arrastrar; ni a él ni a su carril, borrar con Supr.
      draggable: !node.locked && !(isLooseEnd(node) && heldEnds.has(node.id)),
      deletable: !undeletable.has(node.id),
      data: { node, joints: isContainer(node) ? containerJoints(diagram, node, isContainer) : undefined, detail: details?.get(node.id) },
    }));
}

/**
 * React Flow exige que un padre aparezca antes que sus hijos, y lo que va antes
 * se dibuja debajo. Por nivel de anidamiento (los de fuera primero) y, dentro de
 * cada nivel: capa de fondo (marcos) → contenedores → el resto. Lo de delante (trazos
 * a mano) va al final de todos los niveles; no es padre de nadie.
 */
export function drawOrder(node: DiagramNode, module: DiagramModule, diagram?: Diagram): number {
  const kind = module.nodeKinds[node.artifactType];
  if (kind?.layer === 'front') return FRONT_ORDER;
  const layer = kind?.layer === 'back' ? 0 : kind?.isContainer ? 1 : 2;
  const depth = diagram ? depthOf(diagram, node) : node.parentId ? 1 : 0;
  return depth * 3 + layer;
}

export function toFlowEdges(
  diagram: Diagram,
  module: DiagramModule,
  selection: ElementIds,
  highlight: CanvasHighlight = NO_HIGHLIGHT,
  presentation?: CanvasPresentation,
): FlowEdge[] {
  const selected = new Set(selection.edgeIds);
  return diagram.edges.map((edge) => {
    const kind = module.edgeKinds[edge.artifactType];
    const isSelected = selected.has(edge.id);
    // Con color propio lo conserva al seleccionarla (si no, no se vería el que se elige) y solo se engrosa.
    const chosen = readEdgeColor(edge);
    const color = chosen?.css ?? (isSelected ? EDGE_COLOR_SELECTED : EDGE_COLOR);
    return {
      id: edge.id,
      type: 'flow',
      source: edge.sourceId,
      target: edge.targetId,
      selected: isSelected,
      deletable: !hasEdgeLock(edge),
      className: classNames(highlight.ids.has(edge.id) && highlight.className, presentation?.dimmedEdgeIds.has(edge.id) && 'trazo-dimmed', kind?.secondaryDetail && 'trazo-secondary-detail'),
      data: { edge },
      // React Flow envuelve el id con url('#…'); hay que pasar solo el id del <marker>.
      // El rombo de agregación/composición lo dibuja FlowEdgeView (no un marker-start).
      markerEnd: !kind?.arrow
        ? undefined
        : kind.arrow === 'hollow'
          ? hollowMarkerId(chosen?.id)
          : { type: ARROW_MARKERS[kind.arrow], color, width: 16, height: 16 },
      markerStart: undefined,
      style: {
        stroke: color,
        strokeWidth: chosen && isSelected ? 2 : 1.5,
        // Estilo elegido por el usuario; si no eligió, el de su tipo de conexión.
        strokeDasharray: edge.lineStyle ? dashArrayFor(edge.lineStyle) : kind?.dashed ? dashArrayFor('dashed') : undefined,
        strokeLinecap: edge.lineStyle === 'dotted' ? 'round' : undefined,
      },
    };
  });
}
