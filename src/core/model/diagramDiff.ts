import type { Diagram, DiagramEdge, DiagramNode, NodeGroup } from './diagram';
import { activeFrame, atFrame } from './frames';

/**
 * Qué cambió entre dos versiones de un diagrama, por id de cada elemento:
 * agregados, quitados, con cambios de contenido (nombre, propiedades, notas,
 * guarda…) y movidos (solo posición o tamaño). También los grupos, que se
 * reconocen por su código. Con cuadros se compara el que está a la vista en la segunda; de los
 * demás solo se dice si cambiaron.
 */
export interface DiagramDiff {
  addedNodes: DiagramNode[];
  removedNodes: DiagramNode[];
  changedNodes: Array<{ before: DiagramNode; after: DiagramNode; fields: string[] }>;
  movedNodes: DiagramNode[];
  addedEdges: DiagramEdge[];
  removedEdges: DiagramEdge[];
  changedEdges: Array<{ before: DiagramEdge; after: DiagramEdge; fields: string[] }>;
  addedGroups: NodeGroup[];
  removedGroups: NodeGroup[];
  changedGroups: Array<{ before: NodeGroup; after: NodeGroup }>;
  /** Las variables o sus valores iniciales. */
  variablesChanged: boolean;
  /** Los otros cuadros, o el nombre, la nota o el orden de cualquiera. */
  framesChanged: boolean;
  renamed: boolean;
}

const NODE_FIELDS: Array<[keyof DiagramNode, string]> = [
  ['label', 'nombre'],
  ['artifactType', 'tipo'],
  ['props', 'propiedades'],
  ['notes', 'notas'],
  ['parentId', 'contenedor'],
  ['locked', 'bloqueo'],
];
const EDGE_FIELDS: Array<[keyof DiagramEdge, string]> = [
  ['label', 'texto'],
  ['guard', 'guarda'],
  ['artifactType', 'tipo'],
  ['sourceId', 'origen'],
  ['targetId', 'destino'],
  ['props', 'propiedades'],
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function diffDiagrams(earlier: Diagram, after: Diagram): DiagramDiff {
  const before = atFrame(earlier, activeFrame(after)?.id ?? '');
  const oldNodes = new Map(before.nodes.map((node) => [node.id, node]));
  const newNodes = new Map(after.nodes.map((node) => [node.id, node]));
  const oldEdges = new Map(before.edges.map((edge) => [edge.id, edge]));
  const newEdges = new Map(after.edges.map((edge) => [edge.id, edge]));

  const diff: DiagramDiff = {
    addedNodes: after.nodes.filter((node) => !oldNodes.has(node.id)),
    removedNodes: before.nodes.filter((node) => !newNodes.has(node.id)),
    changedNodes: [],
    movedNodes: [],
    addedEdges: after.edges.filter((edge) => !oldEdges.has(edge.id)),
    removedEdges: before.edges.filter((edge) => !newEdges.has(edge.id)),
    changedEdges: [],
    addedGroups: after.groups.filter((group) => !before.groups.some((old) => old.id === group.id)),
    removedGroups: before.groups.filter((old) => !after.groups.some((group) => group.id === old.id)),
    changedGroups: after.groups.flatMap((group) => {
      const old = before.groups.find((candidate) => candidate.id === group.id);
      return old && !same(old, group) ? [{ before: old, after: group }] : [];
    }),
    variablesChanged: !same(before.variables, after.variables),
    framesChanged: !same(before.frames, after.frames),
    renamed: before.name !== after.name,
  };
  for (const node of after.nodes) {
    const old = oldNodes.get(node.id);
    if (!old) continue;
    const fields = NODE_FIELDS.filter(([key]) => !same(old[key], node[key])).map(([, name]) => name);
    if (fields.length > 0) diff.changedNodes.push({ before: old, after: node, fields });
    else if (!same(old.position, node.position) || !same(old.size, node.size)) diff.movedNodes.push(node);
  }
  for (const edge of after.edges) {
    const old = oldEdges.get(edge.id);
    if (!old) continue;
    const fields = EDGE_FIELDS.filter(([key]) => !same(old[key], edge[key])).map(([, name]) => name);
    if (fields.length > 0) diff.changedEdges.push({ before: old, after: edge, fields });
  }
  return diff;
}

/** Cuántos cambios hay en total (los movimientos cuentan como uno por nodo). */
export function diffSize(diff: DiagramDiff): number {
  return (
    diff.addedNodes.length +
    diff.removedNodes.length +
    diff.changedNodes.length +
    diff.movedNodes.length +
    diff.addedEdges.length +
    diff.removedEdges.length +
    diff.changedEdges.length +
    diff.addedGroups.length +
    diff.removedGroups.length +
    diff.changedGroups.length +
    (diff.variablesChanged ? 1 : 0) +
    (diff.framesChanged ? 1 : 0) +
    (diff.renamed ? 1 : 0)
  );
}
