import type { Diagram, NodeGroup } from './diagram';
import { isLooseEnd } from './looseEnds';
import type { ElementIds } from './operations';

/**
 * Grupos: varias figuras que se eligen y se mueven como una sola pieza, con un nombre
 * y un código corto para reconocerlas. Solo organizan el dibujo: no cambian la
 * semántica del diagrama ni meten una figura dentro de otra. Una figura está, como
 * mucho, en un grupo.
 */

/** Con menos figuras que esto no hay nada que agrupar. */
export const MIN_GROUP_SIZE = 2;

/** Sin 0/O ni 1/I/L: el código se lee y se dicta sin dudas. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 4;

/** Código aleatorio de un grupo («G-7K3F»), distinto de los que ya hay en el diagrama. */
export function createGroupId(taken: readonly string[], random: () => number = Math.random): string {
  for (;;) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]).join('');
    const id = `G-${code}`;
    if (!taken.includes(id)) return id;
  }
}

export const groupOfNode = (diagram: Diagram, nodeId: string): NodeGroup | undefined => diagram.groups.find((group) => group.nodeIds.includes(nodeId));

/** Lo que entra en un grupo: las figuras elegidas y las puntas sueltas de las flechas elegidas, que si no se quedarían atrás. */
export function groupableNodeIds(diagram: Diagram, selection: ElementIds): string[] {
  const looseEnds = new Set(diagram.nodes.filter(isLooseEnd).map((node) => node.id));
  const ends = diagram.edges
    .filter((edge) => selection.edgeIds.includes(edge.id))
    .flatMap((edge) => [edge.sourceId, edge.targetId])
    .filter((id) => looseEnds.has(id));
  return [...new Set([...selection.nodeIds, ...ends])];
}

/** Agrupa esas figuras con el código dado. Las que ya estaban en otro grupo pasan al nuevo. */
export function groupNodes(diagram: Diagram, nodeIds: readonly string[], groupId: string): Diagram {
  const moved = new Set(nodeIds);
  if (moved.size < MIN_GROUP_SIZE) return diagram;
  const others = diagram.groups.map((group) => ({ ...group, nodeIds: group.nodeIds.filter((id) => !moved.has(id)) }));
  const group: NodeGroup = { id: groupId, name: nextGroupName(diagram.groups), nodeIds: [...moved] };
  return withoutBrokenGroups({ ...diagram, groups: [...others, group] });
}

function nextGroupName(groups: readonly NodeGroup[]): string {
  const names = new Set(groups.map((group) => group.name));
  let number = 1;
  while (names.has(`Grupo ${number}`)) number += 1;
  return `Grupo ${number}`;
}

/** Deshace esos grupos: sus figuras se quedan donde están. */
export function ungroup(diagram: Diagram, groupIds: readonly string[]): Diagram {
  const groups = diagram.groups.filter((group) => !groupIds.includes(group.id));
  return groups.length === diagram.groups.length ? diagram : { ...diagram, groups };
}

/** Cambia el nombre de un grupo. Un nombre vacío se ignora: el grupo conserva el suyo. */
export function renameGroup(diagram: Diagram, groupId: string, name: string): Diagram {
  const trimmed = name.trim();
  const group = diagram.groups.find((candidate) => candidate.id === groupId);
  if (!group || !trimmed || trimmed === group.name) return diagram;
  return { ...diagram, groups: diagram.groups.map((candidate) => (candidate === group ? { ...group, name: trimmed } : candidate)) };
}

/** Quita de los grupos las figuras que ya no existen, y los grupos que se quedaron con menos de dos. */
export function withoutBrokenGroups(diagram: Diagram): Diagram {
  if (diagram.groups.length === 0) return diagram;
  const existing = new Set(diagram.nodes.map((node) => node.id));
  const isWhole = (group: NodeGroup) => group.nodeIds.length >= MIN_GROUP_SIZE && group.nodeIds.every((id) => existing.has(id));
  if (diagram.groups.every(isWhole)) return diagram;
  const groups = diagram.groups
    .map((group) => ({ ...group, nodeIds: group.nodeIds.filter((id) => existing.has(id)) }))
    .filter((group) => group.nodeIds.length >= MIN_GROUP_SIZE);
  return { ...diagram, groups };
}

/** El grupo que coincide exactamente con lo elegido, si lo hay. */
export function selectedGroup(diagram: Diagram, nodeIds: readonly string[]): NodeGroup | undefined {
  const group = nodeIds[0] === undefined ? undefined : groupOfNode(diagram, nodeIds[0]);
  return group && group.nodeIds.length === nodeIds.length && group.nodeIds.every((id) => nodeIds.includes(id)) ? group : undefined;
}

/** Completa los grupos de los que hay alguna figura elegida (un recuadro o el lápiz no los parten). */
export function withWholeGroups(diagram: Diagram, nodeIds: readonly string[]): string[] {
  const touched = diagram.groups.filter((group) => group.nodeIds.some((id) => nodeIds.includes(id)));
  return [...new Set([...nodeIds, ...touched.flatMap((group) => group.nodeIds)])];
}

/**
 * Qué queda elegido al hacer clic en una figura. El primer clic toma el grupo entero;
 * otro clic, ya con el grupo elegido o con una de sus figuras, toma solo esa.
 */
export function clickedNodeIds(diagram: Diagram, selected: readonly string[], nodeId: string): string[] {
  const group = groupOfNode(diagram, nodeId);
  const isInsideGroup = group?.nodeIds.some((id) => selected.includes(id)) ?? false;
  return group && !isInsideGroup ? group.nodeIds : [nodeId];
}
