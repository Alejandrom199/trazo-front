import { absolutePosition, type Diagram, type DiagramNode, type Position, type Size } from '@/core/model';
import type { ArtifactPlace, PieceSpot } from './diagramModule';

/** Dónde se coloca una pieza que se agrega a partir de otra. */

/** Aire entre una pieza y sus vecinas o el borde de su contenedor. */
const GAP = 20;
/** Lo que ocupa el nombre de un contenedor, arriba. */
const HEADER = 50;
const STEP = 20;
/** Aire que se deja si hay sitio, para que se lean los textos de las flechas. */
const ROOMY = 60;
/** Separación con la pieza de la que sale, para que quepa el texto de la flecha. */
const LINK_GAP = 110;
/** Lo mismo hacia abajo: el texto va al lado de la flecha y hace falta menos. */
const DOWN_GAP = 60;
/** Lo que ocupa la cabeza de una línea de vida (o de un actor), arriba. */
const HEAD = 100;

type Box = Position & Size;

const parentOf = (diagram: Diagram, node: DiagramNode) => diagram.nodes.find((candidate) => candidate.id === node.parentId);
const touches = (a: Box, b: Box, gap = GAP) => a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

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

export interface SpotRequest {
  /** La pieza de la que sale. */
  source: DiagramNode;
  /** El contenedor en el que entra, o null si va suelta. */
  parent: DiagramNode | null;
  size: Size;
  spot: PieceSpot;
  /** Si va antes de `source` y no después: a su izquierda o encima. */
  isAhead: boolean;
  /** Las que forman fila, columna o capa con ella. */
  isPeer: (node: DiagramNode) => boolean;
  /** Los de una fila van pegados (p. ej. los carriles). */
  isTight: boolean;
}

/** Dónde queda la pieza nueva, relativo a su contenedor. En una fila o una columna toma además la medida de la anterior. */
export function placeFor(diagram: Diagram, { source, parent, size, spot, isAhead, isPeer, isTight }: SpotRequest): { position: Position; size: Size } {
  const siblings = diagram.nodes.filter((node) => node.parentId === (parent?.id ?? null));
  const peers = siblings.filter(isPeer);
  const gap = isTight ? 0 : LINK_GAP;
  const downFrom = (position: Position, others: readonly DiagramNode[]) => {
    const spotDown = { ...position };
    while (others.some((node) => touches({ ...spotDown, ...size }, { ...node.position, ...node.size }))) spotDown.y += STEP;
    return { position: spotDown, size };
  };

  if (spot === 'row' && peers.length > 0) {
    const last = peers.reduce((a, b) => (b.position.x + b.size.width > a.position.x + a.size.width ? b : a));
    return { position: { x: last.position.x + last.size.width + gap, y: last.position.y }, size: { width: size.width, height: last.size.height } };
  }
  if (spot === 'column' && peers.length > 0) {
    const last = peers.reduce((a, b) => (b.position.y + b.size.height > a.position.y + a.size.height ? b : a));
    return { position: { x: last.position.x, y: last.position.y + last.size.height + 2 * GAP }, size: { width: last.size.width, height: size.height } };
  }
  // El primero de una fila, a media altura: ahí está el eje de una línea de tiempo.
  if (spot === 'row' && parent) return { position: { x: GAP, y: (parent.size.height - size.height) / 2 }, size };
  if (spot === 'over') return downFrom({ x: source.position.x - GAP, y: source.position.y + HEAD }, peers);
  if (spot === 'border' && parent) return downFrom({ x: -size.width / 2, y: HEADER }, siblings);
  if (spot === 'centered' && parent) return downFrom({ x: (parent.size.width - size.width) / 2, y: HEAD }, siblings);
  if (isAhead) return { position: spotAhead(diagram, source, parent, size, spot, siblings), size };
  if (spot === 'below') return { position: spotBelow(diagram, source, parent, size, siblings), size };
  return { position: freeSpot(diagram, source, parent, size), size };
}

/** Antes de la pieza que le sigue: a su izquierda o, si se dibuja hacia abajo, encima. Dentro de algo donde no cabe, en un hueco. */
function spotAhead(diagram: Diagram, next: DiagramNode, parent: DiagramNode | null, size: Size, spot: PieceSpot, siblings: readonly DiagramNode[]): Position {
  const origin = absolutePosition(diagram, next);
  const base = parent ? absolutePosition(diagram, parent) : { x: 0, y: 0 };
  const [x, y] = [origin.x - base.x, origin.y - base.y];
  const position = spot === 'below' ? { x: x + (next.size.width - size.width) / 2, y: y - DOWN_GAP - size.height } : { x: x - LINK_GAP - size.width, y: y + (next.size.height - size.height) / 2 };
  if (parent && (position.x < GAP || position.y < HEADER)) return freeSpot(diagram, next, parent, size);
  while (siblings.some((node) => touches({ ...position, ...size }, { ...node.position, ...node.size }))) position[spot === 'below' ? 'x' : 'y'] += STEP;
  return position;
}

/** Debajo de la pieza de la que sale y centrada con ella; si hay algo, a su lado en la misma altura o más abajo. */
function spotBelow(diagram: Diagram, source: DiagramNode, parent: DiagramNode | null, size: Size, siblings: readonly DiagramNode[]): Position {
  const isFree = (spot: Position) => !siblings.some((node) => touches({ ...spot, ...size }, { ...node.position, ...node.size }));
  const origin = absolutePosition(diagram, source);
  const base = parent ? absolutePosition(diagram, parent) : { x: 0, y: 0 };
  const isInside = source.id === parent?.id;
  const lastX = parent ? Math.max(GAP, parent.size.width - GAP - size.width) : Infinity;
  const center = origin.x - base.x + (source.size.width - size.width) / 2;
  const x = parent ? Math.min(Math.max(center, GAP), lastX) : center;
  for (let y = isInside ? HEADER + GAP : Math.max(parent ? HEADER : -Infinity, origin.y - base.y + source.size.height + DOWN_GAP); ; y += STEP) {
    for (let right = x; right <= lastX; right += STEP) if (isFree({ x: right, y })) return { x: right, y };
    for (let left = x; parent && left >= GAP; left -= STEP) if (isFree({ x: left, y })) return { x: left, y };
  }
}

/**
 * Un sitio libre para una pieza de ese tamaño, relativo a su contenedor: al lado de la pieza de la
 * que sale si están juntas, o en el primer hueco. Si no cabe, queda debajo de lo demás.
 */
function freeSpot(diagram: Diagram, source: DiagramNode, parent: DiagramNode | null, size: Size): Position {
  const taken: Box[] = diagram.nodes.filter((node) => node.parentId === (parent?.id ?? null)).map((node) => ({ ...node.position, ...node.size }));
  const isFree = (spot: Position, gap = GAP) => !taken.some((box) => touches({ ...spot, ...size }, box, gap));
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
  for (const gap of [ROOMY, GAP]) {
    for (let y = HEADER; y <= last.y; y += STEP) {
      for (let x = GAP; x <= last.x; x += STEP) if (isFree({ x, y }, gap)) return { x, y };
      // Pegada a la derecha, que puede no coincidir con ningún salto.
      if (last.x >= GAP && isFree({ x: last.x, y }, gap)) return { x: last.x, y };
    }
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
