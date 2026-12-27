import { absolutePosition, type Diagram, type DiagramNode, type Position, type Size } from '@/core/model';
import type { ArtifactPlace } from './diagramModule';

/** Dónde se coloca una pieza que se agrega a partir de otra. */

/** Aire entre una pieza y sus vecinas o el borde de su contenedor. */
const GAP = 20;
/** Lo que ocupa el nombre de un contenedor, arriba. */
const HEADER = 50;
const STEP = 20;
/** Separación con la pieza de la que sale, para que quepa el texto de la flecha. */
const LINK_GAP = 110;

type Box = Position & Size;

const parentOf = (diagram: Diagram, node: DiagramNode) => diagram.nodes.find((candidate) => candidate.id === node.parentId);
const touches = (a: Box, b: Box) => a.x < b.x + b.width + GAP && b.x < a.x + a.width + GAP && a.y < b.y + b.height + GAP && b.y < a.y + a.height + GAP;

/** El contenedor en el que entra la pieza nueva, o null si va suelta. */
export function homeFor(diagram: Diagram, source: DiagramNode, place: ArtifactPlace | undefined, sourceIsContainer: boolean): DiagramNode | null {
  const beside = sourceIsContainer ? source : (parentOf(diagram, source) ?? null);
  const home = place?.home;
  if (home === undefined) return beside;
  if (home === null) return null;
  const around: DiagramNode[] = [];
  for (let node: DiagramNode | undefined = source; node; node = parentOf(diagram, node)) around.push(node);
  // Primero lo que ya la rodea; después, el resto del diagrama.
  const ofType = [...around, ...diagram.nodes].filter((node) => node.artifactType === home.type);
  const fits = (node: DiagramNode) => Object.entries(home.props ?? {}).every(([key, value]) => node.props[key] === value);
  return ofType.find(fits) ?? ofType[0] ?? parentOf(diagram, source) ?? null;
}

/**
 * Un sitio libre para una pieza de ese tamaño, relativo a su contenedor: al lado de la pieza de la
 * que sale si están juntas, o en el primer hueco. Si no cabe, queda debajo de lo demás.
 */
export function freeSpot(diagram: Diagram, source: DiagramNode, parent: DiagramNode | null, size: Size): Position {
  const taken: Box[] = diagram.nodes.filter((node) => node.parentId === (parent?.id ?? null)).map((node) => ({ ...node.position, ...node.size }));
  const isFree = (spot: Position) => !taken.some((box) => touches({ ...spot, ...size }, box));
  const origin = absolutePosition(diagram, source);
  const base = parent ? absolutePosition(diagram, parent) : { x: 0, y: 0 };
  const beside = { x: origin.x - base.x + source.size.width + LINK_GAP, y: origin.y - base.y + (source.size.height - size.height) / 2 };

  if (!parent) {
    const spot = { ...beside };
    while (!isFree(spot)) spot.y += STEP;
    return spot;
  }
  const last = { x: parent.size.width - GAP - size.width, y: parent.size.height - GAP - size.height };
  if (beside.x >= GAP && beside.y >= HEADER && beside.x <= last.x && beside.y <= last.y && isFree(beside)) return beside;
  for (let y = HEADER; y <= last.y; y += STEP) {
    for (let x = GAP; x <= last.x; x += STEP) if (isFree({ x, y })) return { x, y };
  }
  return { x: GAP, y: Math.max(HEADER, ...taken.map((box) => box.y + box.height + GAP)) };
}

/**
 * Agranda los contenedores de una figura, de dentro hacia fuera, hasta que quepa. Lo que cada
 * contenedor tenía debajo o a su derecha se corre lo mismo que él creció, para que no se encimen.
 */
export function growToFit(diagram: Diagram, nodeId: string): Diagram {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  const parent = node && parentOf(diagram, node);
  if (!parent) return diagram;
  const children = diagram.nodes.filter((candidate) => candidate.parentId === parent.id);
  const size = {
    width: Math.max(parent.size.width, ...children.map(({ position, size: { width } }) => position.x + width + GAP)),
    height: Math.max(parent.size.height, ...children.map(({ position, size: { height } }) => position.y + height + GAP)),
  };
  const grew = { x: size.width - parent.size.width, y: size.height - parent.size.height };
  if (grew.x === 0 && grew.y === 0) return diagram;
  const [right, bottom] = [parent.position.x + parent.size.width, parent.position.y + parent.size.height];
  const nodes = diagram.nodes.map((candidate) => {
    if (candidate === parent) return { ...parent, size };
    if (candidate.parentId !== parent.parentId) return candidate;
    const { x, y } = candidate.position;
    return { ...candidate, position: { x: x >= right ? x + grew.x : x, y: y >= bottom ? y + grew.y : y } };
  });
  return growToFit({ ...diagram, nodes }, parent.id);
}
