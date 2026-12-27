import { createId } from '@/core/utils/id';
import type { Diagram, DiagramEdge, DiagramFrame, DiagramNode, FrameContent } from './diagram';
import { absolutePosition, type ElementIds } from './operations';

/**
 * Cuadros de un diagrama: el mismo dibujo en momentos distintos (AS IS y TO BE, los pasos
 * de una animación). El cuadro que se ve tiene su contenido en el propio diagrama, así que
 * todo lo demás (editar, exportar, validar, narrar) trabaja con él sin saber de cuadros; los
 * otros llevan el suyo guardado. Una figura conserva su id de un cuadro a otro: por eso se
 * puede mover sola del uno al otro y saber qué cambió.
 */

export type FrameKind = 'comparison' | 'animation';

/** Cómo nacen los dos primeros cuadros de cada uso. */
const FIRST_NAMES: Record<FrameKind, [string, string]> = {
  comparison: ['AS IS', 'TO BE'],
  animation: ['Cuadro 1', 'Cuadro 2'],
};

export const contentOf = ({ nodes, edges, groups, variables }: Diagram): FrameContent => ({ nodes, edges, groups, variables });

/** Puesto del cuadro que se ve, o -1 si el diagrama no tiene cuadros. */
export const activeFrameIndex = (diagram: Diagram): number => diagram.frames.findIndex((frame) => frame.content === null);

export const activeFrame = (diagram: Diagram): DiagramFrame | undefined => diagram.frames[activeFrameIndex(diagram)];

/** El diagrama con otro cuadro a la vista. */
export function atFrame(diagram: Diagram, frameId: string): Diagram {
  const target = diagram.frames.find((frame) => frame.id === frameId);
  if (!target?.content) return diagram;
  const frames = diagram.frames.map((frame) => {
    if (frame === target) return { ...frame, content: null };
    return frame.content === null ? { ...frame, content: contentOf(diagram) } : frame;
  });
  return { ...diagram, ...target.content, frames };
}

/** El cuadro que se ve al abrir el diagrama, sin nada más encima: el elegido o, sin elegir, el primero. */
export const cleanFrame = (diagram: Diagram): DiagramFrame | undefined => diagram.frames.find((frame) => frame.isClean) ?? diagram.frames[0];

/** El diagrama con su cuadro limpio a la vista. */
export const atCleanFrame = (diagram: Diagram): Diagram => atFrame(diagram, cleanFrame(diagram)?.id ?? '');

/** Hace de ese cuadro el limpio, en lugar del que lo era. */
export function chooseCleanFrame(diagram: Diagram, frameId: string): Diagram {
  return { ...diagram, frames: diagram.frames.map(({ isClean: _previous, ...frame }) => (frame.id === frameId ? { ...frame, isClean: true } : frame)) };
}

/** Empieza a usar cuadros: lo que hay es el primero y el segundo, que queda a la vista, nace igual. */
export function startFrames(diagram: Diagram, kind: FrameKind): Diagram {
  if (diagram.frames.length > 0) return diagram;
  const [first, second] = FIRST_NAMES[kind];
  return {
    ...diagram,
    frames: [
      { id: createId(), name: first, note: '', content: contentOf(diagram) },
      { id: createId(), name: second, note: '', content: null },
    ],
  };
}

/** Un cuadro por armar: su nombre, qué se cuenta en él y lo que hay dibujado. */
export type FrameScene = Pick<DiagramFrame, 'name' | 'note'> & { content: FrameContent };

/** Reparte el diagrama en esos cuadros y deja a la vista el primero. */
export function withScenes(diagram: Diagram, scenes: readonly FrameScene[]): Diagram {
  const [first] = scenes;
  if (!first) return diagram;
  return { ...diagram, ...first.content, frames: scenes.map((scene, index) => ({ ...scene, id: createId(), content: index === 0 ? null : scene.content })) };
}

/** Agrega, después del que se ve, un cuadro igual a él, y pasa a verlo. */
export function addFrame(diagram: Diagram): Diagram {
  const index = activeFrameIndex(diagram);
  if (index < 0) return diagram;
  const frames = diagram.frames.map((frame) => (frame.content === null ? { ...frame, content: contentOf(diagram) } : frame));
  frames.splice(index + 1, 0, { id: createId(), name: freeName(diagram.frames), note: '', content: null });
  return { ...diagram, frames };
}

function freeName(frames: readonly DiagramFrame[]): string {
  const taken = new Set(frames.map((frame) => frame.name));
  let number = frames.length + 1;
  while (taken.has(`Cuadro ${number}`)) number += 1;
  return `Cuadro ${number}`;
}

export function updateFrame(diagram: Diagram, frameId: string, patch: Partial<Pick<DiagramFrame, 'name' | 'note'>>): Diagram {
  return { ...diagram, frames: diagram.frames.map((frame) => (frame.id === frameId ? { ...frame, ...patch } : frame)) };
}

/** Adelanta (-1) o atrasa (1) un cuadro un puesto. */
export function moveFrame(diagram: Diagram, frameId: string, step: -1 | 1): Diagram {
  const from = diagram.frames.findIndex((frame) => frame.id === frameId);
  const to = from + step;
  if (from < 0 || to < 0 || to >= diagram.frames.length) return diagram;
  const frames = [...diagram.frames];
  [frames[from], frames[to]] = [frames[to]!, frames[from]!];
  return { ...diagram, frames };
}

/** Quita un cuadro. Si era el que se veía, se pasa al anterior; si solo queda uno, el diagrama deja de tener cuadros. */
export function removeFrame(diagram: Diagram, frameId: string): Diagram {
  const index = diagram.frames.findIndex((frame) => frame.id === frameId);
  if (index < 0) return diagram;
  const neighbor = diagram.frames[index - 1] ?? diagram.frames[index + 1];
  const shown = diagram.frames[index]!.content === null && neighbor ? atFrame(diagram, neighbor.id) : diagram;
  const frames = shown.frames.filter((frame) => frame.id !== frameId);
  return { ...shown, frames: frames.length > 1 ? frames : [] };
}

/** Lo de todos los cuadros, en orden; sin cuadros, solo lo del diagrama. */
export function contentsOf(diagram: Diagram): FrameContent[] {
  return diagram.frames.length === 0 ? [contentOf(diagram)] : diagram.frames.map((frame) => frame.content ?? contentOf(diagram));
}

/** Aplica un mismo cambio a lo que hay en todos los cuadros. */
export function mapContents(diagram: Diagram, change: (content: FrameContent) => FrameContent): Diagram {
  return {
    ...diagram,
    ...change(contentOf(diagram)),
    frames: diagram.frames.map((frame) => (frame.content ? { ...frame, content: change(frame.content) } : frame)),
  };
}

/** Ids de las figuras y flechas que existen en algún cuadro. */
export function elementIdsOf(diagram: Diagram): { nodeIds: ReadonlySet<string>; edgeIds: ReadonlySet<string> } {
  const contents = contentsOf(diagram);
  return {
    nodeIds: new Set(contents.flatMap(({ nodes }) => nodes.map((node) => node.id))),
    edgeIds: new Set(contents.flatMap(({ edges }) => edges.map((edge) => edge.id))),
  };
}

/**
 * Lleva unas figuras y flechas, como están en el cuadro que se ve, a todos los demás: donde
 * ya estaban se actualizan y donde faltaban aparecen. Una flecha no llega a un cuadro en el
 * que falta alguna de las figuras que une.
 */
export function copyToEveryFrame(diagram: Diagram, { nodeIds, edgeIds }: ElementIds): Diagram {
  const nodes = diagram.nodes.filter((node) => nodeIds.includes(node.id));
  const edges = diagram.edges.filter((edge) => edgeIds.includes(edge.id));
  if (nodes.length + edges.length === 0) return diagram;
  return {
    ...diagram,
    frames: diagram.frames.map((frame) => (frame.content ? { ...frame, content: withElements(frame.content, diagram, nodes, edges) } : frame)),
  };
}

function withElements(content: FrameContent, from: Diagram, nodes: readonly DiagramNode[], edges: readonly DiagramEdge[]): FrameContent {
  const present = new Set([...content.nodes, ...nodes].map((node) => node.id));
  // Si su contenedor no está en ese cuadro, la figura queda suelta en el mismo sitio.
  const placed = nodes.map((node) => (node.parentId && !present.has(node.parentId) ? { ...node, parentId: null, position: absolutePosition(from, node) } : node));
  const joined = edges.filter((edge) => present.has(edge.sourceId) && present.has(edge.targetId));
  return { ...content, nodes: upsert(content.nodes, placed), edges: upsert(content.edges, joined) };
}

function upsert<T extends { id: string }>(items: readonly T[], incoming: readonly T[]): T[] {
  const byId = new Map(incoming.map((item) => [item.id, item]));
  const known = new Set(items.map((item) => item.id));
  return [...items.map((item) => byId.get(item.id) ?? item), ...incoming.filter((item) => !known.has(item.id))];
}
