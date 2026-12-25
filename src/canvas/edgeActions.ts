import {
  isEdgeFixed, isEquationLabel, latexToText, readEdgeSide, textToLatex, withEdgeSides, withLabelFormat,
  type Diagram, type DiagramEdge, type EdgeLabelFormat, type Position,
} from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { connectionPath, nodeRect } from './connectionPath';
import { insertWaypoint } from './edgePath';
import { snapPoint } from './gridStore';

/** ¿La flecha admite vértices? Los mensajes horizontales no: solo suben o bajan. */
export function acceptsWaypoints(module: DiagramModule, artifactType: string): boolean {
  return module.edgeKinds[artifactType]?.layout !== 'horizontal';
}

/**
 * Agrega un vértice a la flecha en `point` (coordenadas del lienzo), en el tramo
 * más cercano, ajustado a la cuadrícula si está visible. Es un paso de deshacer.
 */
export function addWaypointAt(module: DiagramModule, edgeId: string, point: Position): void {
  const { diagram } = useDiagramStore.getState();
  const edge = diagram?.edges.find((candidate) => candidate.id === edgeId);
  const source = diagram?.nodes.find((node) => node.id === edge?.sourceId);
  const target = diagram?.nodes.find((node) => node.id === edge?.targetId);
  if (!diagram || !edge || !source || !target || !acceptsWaypoints(module, edge.artifactType) || isEdgeFixed(diagram, edge)) return;

  const path = connectionPath(diagram, module, edge, nodeRect(diagram, source), nodeRect(diagram, target));
  // El tramo se elige con el punto exacto del clic; el vértice queda en la celda más cercana.
  const { waypoints, index } = insertWaypoint(path, edge.waypoints, point);
  waypoints[index] = snapPoint(point);
  useDiagramStore.getState().updateEdge(edgeId, { waypoints });
}

/**
 * ¿Se nota el sentido de este tipo de flecha? Los mensajes horizontales no se invierten:
 * su altura se mide desde el participante del que salen.
 */
export function hasDirection(module: DiagramModule, artifactType: string): boolean {
  const kind = module.edgeKinds[artifactType];
  return kind !== undefined && kind.layout !== 'horizontal' && (kind.arrow !== null || kind.sourceMarker !== undefined);
}

/**
 * ¿Se puede invertir la flecha? La misma regla que al conectar a mano, pero de
 * destino a origen (sin contar la propia flecha, que dejaría de existir así).
 */
export function canReverseEdge(module: DiagramModule, diagram: Diagram, edge: DiagramEdge): boolean {
  const others = { ...diagram, edges: diagram.edges.filter((other) => other.id !== edge.id) };
  return module.resolveConnection(others, edge.targetId, edge.sourceId).allowed;
}

/**
 * Invierte la flecha: el destino pasa a ser el origen y los vértices se recorren al
 * revés, así sigue pasando por los mismos puntos y saliendo de los mismos lados (en ortogonal, los codos entre ellos
 * pueden cambiar, porque salen del nuevo origen). En agregación y composición, el
 * rombo (que va en el origen) pasa a la otra clase. Es un paso de deshacer.
 */
export function reverseEdge(module: DiagramModule, edgeId: string): void {
  const { diagram } = useDiagramStore.getState();
  const edge = diagram?.edges.find((candidate) => candidate.id === edgeId);
  if (!diagram || !edge || !canReverseEdge(module, diagram, edge)) return;
  useDiagramStore.getState().updateEdge(edgeId, {
    sourceId: edge.targetId,
    targetId: edge.sourceId,
    waypoints: [...edge.waypoints].reverse(),
    props: withEdgeSides(edge.props, { source: readEdgeSide(edge, 'target'), target: readEdgeSide(edge, 'source') }),
  });
}

/** El texto de la flecha pasa a ser una ecuación, o al revés, conservando lo escrito. */
export function setEdgeLabelFormat(edgeId: string, format: EdgeLabelFormat): void {
  const { diagram, updateEdge } = useDiagramStore.getState();
  const edge = diagram?.edges.find((candidate) => candidate.id === edgeId);
  if (!edge || isEquationLabel(edge) === (format === 'equation')) return;
  const label = format === 'equation' ? textToLatex(edge.label) : latexToText(edge.label);
  updateEdge(edgeId, { label, props: withLabelFormat(edge.props, format) });
}

/** Abre el editor de ecuaciones para el texto de la flecha. */
export function editEdgeEquation(edgeId: string): void {
  setEdgeLabelFormat(edgeId, 'equation');
  useDiagramStore.getState().startEditingEdge(edgeId);
}
