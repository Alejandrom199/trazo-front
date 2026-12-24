import { absolutePosition, findContainerAt, isLooseEnd, nodeName, reparentNode, type Diagram, type DiagramNode, type Position } from '@/core/model';
import type { DiagramModule } from './diagramModule';

/**
 * Enlazar un texto o una ecuación a una figura: al mover la figura, lo enlazado va
 * con ella. Se guarda como hijo suyo (`parentId`), igual que el contenido de un
 * contenedor, así que copiar, duplicar y borrar la figura también lo incluyen.
 *
 * A diferencia de un contenedor, el enlace no depende de dónde esté: lo enlazado
 * puede quedar al lado de la figura, y sigue enlazado hasta que se desenlaza o se
 * suelta encima de otra.
 */

export function isAttachable(module: DiagramModule, node: DiagramNode): boolean {
  return module.nodeKinds[node.artifactType]?.attachable ?? false;
}

/** Figuras que admiten enlaces: ni otro texto enlazable, ni un contenedor o marco (esos ya llevan su contenido). */
export function canHostAttachments(module: DiagramModule, node: DiagramNode): boolean {
  const kind = module.nodeKinds[node.artifactType];
  return kind !== undefined && !isLooseEnd(node) && !kind.attachable && !kind.isContainer && !kind.gripOnly;
}

/** Figura a la que está enlazado un nodo, o null si está suelto o dentro de un contenedor. */
export function attachmentHost(module: DiagramModule, diagram: Diagram, node: DiagramNode): DiagramNode | null {
  if (!node.parentId || !isAttachable(module, node)) return null;
  const parent = diagram.nodes.find((candidate) => candidate.id === node.parentId);
  return parent && canHostAttachments(module, parent) ? parent : null;
}

/** Lo que una figura lleva enlazado. */
export function attachmentsOf(module: DiagramModule, diagram: Diagram, host: DiagramNode): DiagramNode[] {
  if (!canHostAttachments(module, host)) return [];
  return diagram.nodes.filter((node) => node.parentId === host.id && isAttachable(module, node));
}

/**
 * Figura a la que se enlazaría el nodo si se soltara donde está: la que queda bajo su
 * centro. Si sigue encima de la suya, no cambia aunque haya otra debajo. Las figuras
 * de `ignoredIds` no cuentan (p. ej. las que se arrastran a la vez).
 */
export function attachTarget(module: DiagramModule, diagram: Diagram, node: DiagramNode, ignoredIds: ReadonlySet<string> = new Set()): DiagramNode | null {
  if (!isAttachable(module, node)) return null;
  const current = attachmentHost(module, diagram, node);
  if (current && covers(diagram, current, centerOf(diagram, node))) return current;
  return findContainerAt(diagram, centerOf(diagram, node), (candidate) => canHostAttachments(module, candidate) && !ignoredIds.has(candidate.id), node.id);
}

/**
 * Figura de la que el nodo es ya una parte: está enlazado a ella y encima de ella. En el
 * lienzo los dos se ven y se seleccionan como una sola pieza, la figura. Lo enlazado que
 * queda al lado no cuenta: se puede agarrar solo, para acomodarlo.
 */
export function mergedHost(module: DiagramModule, diagram: Diagram, node: DiagramNode): DiagramNode | null {
  const host = attachmentHost(module, diagram, node);
  return host && covers(diagram, host, centerOf(diagram, node)) ? host : null;
}

/** Lo que la figura lleva encima en ese punto del lienzo (p. ej. la ecuación sobre la que se hizo doble clic). */
export function mergedAttachmentAt(module: DiagramModule, diagram: Diagram, host: DiagramNode, point: Position): DiagramNode | null {
  const under = attachmentsOf(module, diagram, host).filter((node) => mergedHost(module, diagram, node) && covers(diagram, node, point));
  return under.at(-1) ?? null;
}

export function attachNodes(diagram: Diagram, nodeIds: readonly string[], hostId: string): Diagram {
  return nodeIds.reduce((current, id) => reparentNode(current, id, hostId), diagram);
}

/** Suelta los nodos de su figura sin moverlos; si la figura está en un contenedor, siguen en él. */
export function detachNodes(module: DiagramModule, diagram: Diagram, nodeIds: readonly string[]): Diagram {
  return nodeIds.reduce((current, id) => {
    const node = current.nodes.find((candidate) => candidate.id === id);
    const host = node && attachmentHost(module, current, node);
    return host ? reparentNode(current, id, host.parentId) : current;
  }, diagram);
}

export interface AttachPlan {
  host: DiagramNode;
  attachments: DiagramNode[];
  /** Si ya están todos enlazados a esa figura. */
  attached: boolean;
}

/** Qué se enlazaría a qué en una selección: hace falta una sola figura y al menos un texto o ecuación. */
export function attachPlan(module: DiagramModule, nodes: readonly DiagramNode[]): AttachPlan | null {
  const attachments = nodes.filter((node) => isAttachable(module, node));
  const others = nodes.filter((node) => !isAttachable(module, node));
  const [host] = others;
  if (attachments.length === 0 || others.length !== 1 || !host || !canHostAttachments(module, host)) return null;
  return { host, attachments, attached: attachments.every((node) => node.parentId === host.id) };
}

/** Nombre para los mensajes: su texto o, si no tiene o es LaTeX, su tipo («Círculo», «Fracción»). */
export function displayName(module: DiagramModule, node: DiagramNode): string {
  const typeName = module.artifacts.find((artifact) => artifact.type === node.artifactType)?.name;
  return module.nodeKinds[node.artifactType]?.labelEditor === 'equation' && typeName ? typeName : nodeName(node, typeName);
}

function covers(diagram: Diagram, node: DiagramNode, point: Position): boolean {
  const { x, y } = absolutePosition(diagram, node);
  return point.x >= x && point.x <= x + node.size.width && point.y >= y && point.y <= y + node.size.height;
}

function centerOf(diagram: Diagram, node: DiagramNode): Position {
  const origin = absolutePosition(diagram, node);
  return { x: origin.x + node.size.width / 2, y: origin.y + node.size.height / 2 };
}
