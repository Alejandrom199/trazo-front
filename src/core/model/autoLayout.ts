import { isEquationLabel } from './edgeLabel';
import { packLanes } from './containerLayout';
import type { Diagram, DiagramNode, Position, Size } from './diagram';

/** Una orden de LaTeX (\frac) se dibuja como un signo: no ocupa todas sus letras. */
const LATEX_COMMAND = /\\[A-Za-z]+/g;

/**
 * Orden automático del lienzo: acomoda los nodos en capas siguiendo las flechas
 * (el método por capas de Sugiyama, en versión simple):
 *
 * 1. Las flechas que cierran un ciclo se ignoran para ordenar (no se borran).
 * 2. Cada nodo va a la capa siguiente a la más lejana de las que llegan a él.
 * 3. Dentro de cada capa se ordena por el promedio de los vecinos (baricentro),
 *    con varias pasadas, para cruzar menos flechas.
 * 4. Las capas se apilan en la dirección del diagrama, centradas.
 *
 * Se hace por grupos de hermanos, de adentro hacia afuera: primero el contenido
 * de cada contenedor (que se ajusta a lo que tiene), después el nivel de arriba.
 * Los carriles de un marco de actividad se respetan: cada nodo queda en su
 * carril y las filas se alinean entre carriles. Los nodos bloqueados no se
 * mueven, y un texto enlazado a una figura conserva su sitio respecto de ella.
 * Puro: misma entrada, mismo resultado.
 */

export type LayoutDirection = 'TB' | 'LR';

export interface AutoLayoutOptions {
  direction: LayoutDirection;
  isContainer: (node: DiagramNode) => boolean;
  /** Alto del encabezado si el nodo es un marco de carriles; null si no lo es. */
  laneFrameHeader: (node: DiagramNode) => number | null;
}

const RANK_GAP = 70;
const NODE_GAP = 40;
const PAD = { top: 44, side: 28, bottom: 28 };
const LANE_PAD = { top: 52, side: 24, bottom: 32 };
const MIN_CONTAINER: Size = { width: 160, height: 100 };
const SWEEPS = 4;

/** Flecha entre dos nodos del grupo y el ancho aproximado de su texto (para dejarle lugar). */
type Link = [source: string, target: string, labelWidth?: number];

/** Ancho aproximado de un texto de flecha en el lienzo (11 px de letra). */
const labelWidth = (text: string): number => (text.trim() ? text.trim().length * 6 + 24 : 0);

interface Unit {
  node: DiagramNode;
  size: Size;
}

export function autoLayout(diagram: Diagram, options: AutoLayoutOptions): Diagram {
  const nodesById = new Map(diagram.nodes.map((node) => [node.id, node]));
  const childrenOf = new Map<string | null, DiagramNode[]>();
  for (const node of diagram.nodes) {
    const parentNode = node.parentId ? nodesById.get(node.parentId) : undefined;
    // Hijo de algo que no es un contenedor: está enlazado a esa figura y va con ella.
    if (parentNode && !options.isContainer(parentNode)) continue;
    const parent = parentNode?.id ?? null;
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), node]);
  }

  const positions = new Map<string, Position>();
  const sizes = new Map<string, Size>();
  const sizeOf = (node: DiagramNode): Size => sizes.get(node.id) ?? node.size;
  const positionOf = (node: DiagramNode): Position => positions.get(node.id) ?? node.position;

  /** El antepasado de `id` que es uno de `members` (o él mismo). */
  const ancestorIn = (id: string, members: Set<string>): string | null => {
    let current = nodesById.get(id);
    while (current) {
      if (members.has(current.id)) return current.id;
      current = current.parentId ? nodesById.get(current.parentId) : undefined;
    }
    return null;
  };

  const liftedEdges = (members: Set<string>): Link[] => {
    const seen = new Set<string>();
    const result: Link[] = [];
    for (const edge of diagram.edges) {
      const source = ancestorIn(edge.sourceId, members);
      const target = ancestorIn(edge.targetId, members);
      if (!source || !target || source === target) continue;
      const key = `${source}>${target}`;
      const width = labelWidth([edge.guard ? `[${edge.guard}]` : '', isEquationLabel(edge) ? edge.label.replace(LATEX_COMMAND, 'x') : edge.label].join(' '));
      const existing = result.find(([from, to]) => from === source && to === target);
      if (existing) existing[2] = Math.max(existing[2] ?? 0, width);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push([source, target, width]);
    }
    return result;
  };

  const layOut = (parentId: string | null): void => {
    const children = childrenOf.get(parentId) ?? [];
    // De adentro hacia afuera: cada contenedor sabe su tamaño antes de acomodar a sus hermanos.
    for (const child of children) if (childrenOf.has(child.id)) layOut(child.id);

    const parent = parentId ? nodesById.get(parentId) : undefined;
    const header = parent ? options.laneFrameHeader(parent) : null;
    if (parent && header !== null) {
      layOutLanes(parent);
      return;
    }
    if (parent && parent.parentId && options.laneFrameHeader(nodesById.get(parent.parentId) ?? parent) !== null) return; // carril: lo acomoda su marco

    const movable = children.filter((child) => !child.locked);
    if (movable.length === 0) return;
    const units = movable.map((node) => ({ node, size: sizeOf(node) }));
    const placed = layered(units, liftedEdges(new Set(movable.map((node) => node.id))), options.direction, (node) => positionOf(node));

    if (!parent) {
      // En el nivel de arriba se conserva la esquina donde estaba el diagrama.
      const origin = {
        x: Math.min(...movable.map((node) => positionOf(node).x)),
        y: Math.min(...movable.map((node) => positionOf(node).y)),
      };
      for (const [id, position] of placed) positions.set(id, { x: origin.x + position.x, y: origin.y + position.y });
      return;
    }
    let width = 0;
    let height = 0;
    for (const unit of units) {
      const position = placed.get(unit.node.id) as Position;
      positions.set(unit.node.id, { x: PAD.side + position.x, y: PAD.top + position.y });
      width = Math.max(width, position.x + unit.size.width);
      height = Math.max(height, position.y + unit.size.height);
    }
    // Los bloqueados siguen donde estaban; el contenedor también los abarca.
    for (const child of children.filter((node) => node.locked)) {
      width = Math.max(width, child.position.x + child.size.width - PAD.side);
      height = Math.max(height, child.position.y + child.size.height - PAD.top);
    }
    if (!parent.locked) {
      sizes.set(parent.id, {
        width: Math.max(MIN_CONTAINER.width, width + PAD.side * 2),
        height: Math.max(MIN_CONTAINER.height, height + PAD.top + PAD.bottom),
      });
    }
  };

  /** Marco con carriles: cada nodo se queda en su carril; las filas (capas) se comparten. */
  const layOutLanes = (frame: DiagramNode): void => {
    const lanes = (childrenOf.get(frame.id) ?? []).filter((node) => options.isContainer(node));
    const laneOf = new Map<string, string>();
    const items: DiagramNode[] = [];
    for (const lane of lanes) {
      for (const child of childrenOf.get(lane.id) ?? []) {
        if (child.locked) continue;
        laneOf.set(child.id, lane.id);
        items.push(child);
      }
    }
    if (items.length === 0) return;
    const ids = new Set(items.map((node) => node.id));
    const edges = liftedEdges(ids);
    const ranks = rankNodes(items, edges, positionOf, 'TB');
    const rankCount = Math.max(...ranks.values()) + 1;

    const rowHeight = Array.from({ length: rankCount }, () => 0);
    for (const item of items) {
      const rank = ranks.get(item.id) ?? 0;
      rowHeight[rank] = Math.max(rowHeight[rank] ?? 0, sizeOf(item).height);
    }
    const rowTop: number[] = [];
    let y = LANE_PAD.top;
    for (const height of rowHeight) {
      rowTop.push(y);
      y += height + RANK_GAP;
    }
    const laneHeight = y - RANK_GAP + LANE_PAD.bottom;

    const order = orderWithinRanks(items, edges, ranks, positionOf, 'TB');
    const next = new Map<string, DiagramNode>();
    for (const lane of lanes) {
      const rows = new Map<number, DiagramNode[]>();
      for (const item of order.filter((node) => laneOf.get(node.id) === lane.id)) {
        const rank = ranks.get(item.id) as number;
        rows.set(rank, [...(rows.get(rank) ?? []), item]);
      }
      const rowWidths = [...rows.values()].map((row) => row.reduce((sum, node) => sum + sizeOf(node).width, 0) + NODE_GAP * (row.length - 1));
      const width = lane.locked ? sizeOf(lane).width : Math.max(sizeOf(lane).width, ...rowWidths.map((rowWidth) => rowWidth + LANE_PAD.side * 2));
      for (const [rank, row] of rows) {
        const rowWidth = row.reduce((sum, node) => sum + sizeOf(node).width, 0) + NODE_GAP * (row.length - 1);
        let x = (width - rowWidth) / 2;
        for (const node of row) {
          const size = sizeOf(node);
          positions.set(node.id, { x, y: (rowTop[rank] ?? 0) + ((rowHeight[rank] ?? 0) - size.height) / 2 });
          x += size.width + NODE_GAP;
        }
      }
      if (!lane.locked) {
        sizes.set(lane.id, { width, height: Math.max(laneHeight, MIN_CONTAINER.height) });
        next.set(lane.id, { ...lane, size: { width, height: Math.max(laneHeight, MIN_CONTAINER.height) } });
      }
    }
    // Los carriles se vuelven a poner en columnas bajo el encabezado, como al soltarlos.
    const header = options.laneFrameHeader(frame) ?? 0;
    const packed = packLanes(
      {
        ...diagram,
        nodes: diagram.nodes.map((node) => next.get(node.id) ?? (node.id === frame.id ? { ...node, size: { width: 0, height: 0 } } : node)),
      },
      frame.id,
      header,
      options.isContainer,
    );
    for (const node of packed.nodes) {
      if (node.id === frame.id && !frame.locked) sizes.set(frame.id, node.size);
      else if (next.has(node.id)) {
        positions.set(node.id, node.position);
        sizes.set(node.id, node.size);
      }
    }
  };

  layOut(null);

  const moved = new Set([...positions.keys(), ...sizes.keys()]);
  if (moved.size === 0) return diagram;
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => (moved.has(node.id) ? { ...node, position: positionOf(node), size: sizeOf(node) } : node)),
    // Los vértices viejos quedarían en el aire: las flechas de lo que se movió se trazan de nuevo.
    edges: diagram.edges.map((edge) =>
      edge.waypoints.length > 0 && (moved.has(edge.sourceId) || moved.has(edge.targetId) || isInside(edge.sourceId, moved, nodesById) || isInside(edge.targetId, moved, nodesById))
        ? { ...edge, waypoints: [] }
        : edge,
    ),
  };
}

function isInside(id: string, moved: Set<string>, nodesById: Map<string, DiagramNode>): boolean {
  let current = nodesById.get(id);
  while (current?.parentId) {
    if (moved.has(current.parentId)) return true;
    current = nodesById.get(current.parentId);
  }
  return false;
}

/** Orden de lectura según la dirección: el eje en que se reparten los nodos de una capa. */
const crossOf = (position: Position, direction: LayoutDirection) => (direction === 'TB' ? position.x : position.y);
const alongOf = (position: Position, direction: LayoutDirection) => (direction === 'TB' ? position.y : position.x);

/**
 * Capa de cada nodo: la siguiente a la más lejana de las que le llegan. Las
 * flechas de vuelta (las que cierran un ciclo, según un recorrido en el orden de
 * lectura) no cuentan. Los nodos sin ninguna flecha van en una capa final.
 */
export function rankNodes(
  nodes: DiagramNode[],
  edges: Link[],
  positionOf: (node: DiagramNode) => Position,
  direction: LayoutDirection,
): Map<string, number> {
  const reading = [...nodes].sort(
    (a, b) => alongOf(positionOf(a), direction) - alongOf(positionOf(b), direction) || crossOf(positionOf(a), direction) - crossOf(positionOf(b), direction) || a.id.localeCompare(b.id),
  );
  const outgoing = new Map<string, string[]>();
  const connected = new Set<string>();
  for (const [source, target] of edges) {
    outgoing.set(source, [...(outgoing.get(source) ?? []), target]);
    connected.add(source);
    connected.add(target);
  }

  // Recorrido en profundidad: una flecha hacia un nodo todavía en la pila cierra un ciclo.
  const state = new Map<string, 'open' | 'done'>();
  const forward: Link[] = [];
  const visit = (id: string): void => {
    state.set(id, 'open');
    for (const target of outgoing.get(id) ?? []) {
      const seen = state.get(target);
      if (seen === 'open') continue;
      forward.push([id, target]);
      if (!seen) visit(target);
    }
    state.set(id, 'done');
  };
  const incoming = new Set(edges.map(([, target]) => target));
  for (const node of reading) if (!incoming.has(node.id) && !state.has(node.id)) visit(node.id);
  for (const node of reading) if (!state.has(node.id)) visit(node.id);

  // Camino más largo en el grafo ya sin ciclos (orden topológico de Kahn).
  const rank = new Map<string, number>();
  const inDegree = new Map(nodes.map((node) => [node.id, 0]));
  const out = new Map<string, string[]>();
  for (const [source, target] of forward) {
    inDegree.set(target, (inDegree.get(target) ?? 0) + 1);
    out.set(source, [...(out.get(source) ?? []), target]);
  }
  const queue = reading.filter((node) => inDegree.get(node.id) === 0).map((node) => node.id);
  for (const id of queue) rank.set(id, 0);
  while (queue.length > 0) {
    const id = queue.shift() as string;
    for (const target of out.get(id) ?? []) {
      rank.set(target, Math.max(rank.get(target) ?? 0, (rank.get(id) ?? 0) + 1));
      inDegree.set(target, (inDegree.get(target) ?? 1) - 1);
      if (inDegree.get(target) === 0) queue.push(target);
    }
  }
  const last = Math.max(-1, ...[...rank.entries()].filter(([id]) => connected.has(id)).map(([, value]) => value));
  for (const node of nodes) if (!connected.has(node.id)) rank.set(node.id, last + 1);
  return rank;
}

/** Orden dentro de cada capa: empieza por el actual y se acerca al promedio de los vecinos. */
function orderWithinRanks(
  nodes: DiagramNode[],
  edges: Link[],
  ranks: Map<string, number>,
  positionOf: (node: DiagramNode) => Position,
  direction: LayoutDirection,
): DiagramNode[] {
  const neighbors = new Map<string, string[]>();
  for (const [source, target] of edges) {
    neighbors.set(source, [...(neighbors.get(source) ?? []), target]);
    neighbors.set(target, [...(neighbors.get(target) ?? []), source]);
  }
  const rankCount = Math.max(0, ...ranks.values()) + 1;
  const layers: DiagramNode[][] = Array.from({ length: rankCount }, () => []);
  for (const node of nodes) layers[ranks.get(node.id) ?? 0]?.push(node);
  for (const layer of layers) layer.sort((a, b) => crossOf(positionOf(a), direction) - crossOf(positionOf(b), direction) || a.id.localeCompare(b.id));

  const index = new Map<string, number>();
  const reindex = () => layers.forEach((layer) => layer.forEach((node, at) => index.set(node.id, at)));
  reindex();
  for (let sweep = 0; sweep < SWEEPS; sweep += 1) {
    const downward = sweep % 2 === 0;
    const sequence = downward ? layers.map((_, at) => at) : layers.map((_, at) => layers.length - 1 - at);
    for (const at of sequence) {
      const reference = downward ? at - 1 : at + 1;
      if (reference < 0 || reference >= layers.length) continue;
      const score = new Map<string, number>();
      const layer = layers[at] ?? [];
      for (const node of layer) {
        const near = (neighbors.get(node.id) ?? []).filter((id) => ranks.get(id) === reference).map((id) => index.get(id) as number);
        score.set(node.id, near.length > 0 ? near.reduce((sum, value) => sum + value, 0) / near.length : (index.get(node.id) as number));
      }
      layer.sort((a, b) => (score.get(a.id) as number) - (score.get(b.id) as number) || (index.get(a.id) as number) - (index.get(b.id) as number));
      reindex();
    }
  }
  return layers.flat();
}

/**
 * Posiciones relativas (desde 0,0) de un grupo de nodos hermanos, por capas.
 * Cada nodo se alinea con el promedio de sus vecinos de la capa anterior (así una
 * cadena queda recta) y luego se empuja lo justo para no encimarse. El espacio
 * entre capas deja lugar al texto más largo de las flechas que las cruzan.
 */
function layered(units: Unit[], groupEdges: Link[], direction: LayoutDirection, positionOf: (node: DiagramNode) => Position): Map<string, Position> {
  const realNodes = units.map((unit) => unit.node);
  const sizeById = new Map(units.map((unit) => [unit.node.id, unit.size]));
  let edges = groupEdges;
  const ranks = rankNodes(realNodes, edges, positionOf, direction);

  // Una flecha que salta capas reserva un lugar (invisible) en cada capa que cruza,
  // para que el orden y la posición le dejen paso en lugar de atravesar nodos.
  const nodes = [...realNodes];
  const links: Link[] = [];
  const byId = new Map(realNodes.map((node) => [node.id, node]));
  edges.forEach(([source, target, width], index) => {
    const from = ranks.get(source) ?? 0;
    const to = ranks.get(target) ?? 0;
    if (Math.abs(to - from) <= 1) {
      links.push([source, target, width]);
      return;
    }
    const step = to > from ? 1 : -1;
    let previous = source;
    const start = positionOf(byId.get(source) as DiagramNode);
    const end = positionOf(byId.get(target) as DiagramNode);
    for (let rank = from + step, k = 1; rank !== to; rank += step, k += 1) {
      const id = `__paso:${index}:${rank}`;
      const t = k / Math.abs(to - from);
      const dummy = { ...(byId.get(source) as DiagramNode), id, position: { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t } };
      nodes.push(dummy);
      byId.set(id, dummy);
      sizeById.set(id, { width: 24, height: 24 });
      ranks.set(id, rank);
      links.push([previous, id, rank === from + step ? width : 0]);
      previous = id;
    }
    links.push([previous, target, 0]);
  });
  edges = links;
  const order = orderWithinRanks(nodes, edges, ranks, (node) => (node.id.startsWith('__paso:') ? node.position : positionOf(node)), direction);
  const rankCount = Math.max(0, ...ranks.values()) + 1;
  const layers: DiagramNode[][] = Array.from({ length: rankCount }, () => []);
  for (const node of order) layers[ranks.get(node.id) ?? 0]?.push(node);

  const along = (size: Size) => (direction === 'TB' ? size.height : size.width);
  const cross = (size: Size) => (direction === 'TB' ? size.width : size.height);
  const sizeOf = (id: string) => sizeById.get(id) as Size;

  // Espacio entre capas: en horizontal el texto va a lo largo de la flecha; en vertical, a su lado.
  const gapAfter = Array.from({ length: rankCount }, () => RANK_GAP);
  const crossGap = Array.from({ length: rankCount }, () => NODE_GAP);
  for (const [source, target, width = 0] of edges) {
    const from = ranks.get(source) ?? 0;
    const to = ranks.get(target) ?? 0;
    const low = Math.min(from, to);
    if (direction === 'LR') {
      if (from !== to) gapAfter[low] = Math.max(gapAfter[low] ?? 0, width + 40);
    } else {
      if (from !== to) crossGap[Math.max(from, to)] = Math.max(crossGap[Math.max(from, to)] ?? 0, Math.min(width, 160) + 20);
      if (width > 0 && from !== to) gapAfter[low] = Math.max(gapAfter[low] ?? 0, RANK_GAP + 16);
    }
  }
  if (direction === 'LR') crossGap.fill(NODE_GAP + 30);

  const neighbors = new Map<string, string[]>();
  for (const [source, target] of edges) {
    neighbors.set(source, [...(neighbors.get(source) ?? []), target]);
    neighbors.set(target, [...(neighbors.get(target) ?? []), source]);
  }

  // Centro de cada nodo en el eje transversal.
  const center = new Map<string, number>();
  const place = (layer: DiagramNode[], at: number, reference: (id: string) => number[]) => {
    const gap = crossGap[at] ?? NODE_GAP;
    let cursor = -Infinity;
    const wanted = layer.map((node, index) => {
      const near = reference(node.id);
      return near.length > 0 ? near.reduce((sum, value) => sum + value, 0) / near.length : (center.get(node.id) ?? index * (cross(sizeOf(node.id)) + gap));
    });
    // Se empuja hacia adelante lo justo para no encimarse…
    const placed = layer.map((node, index) => {
      const half = cross(sizeOf(node.id)) / 2;
      const value = Math.max(wanted[index] ?? 0, cursor + half);
      cursor = value + half + gap;
      return value;
    });
    // …y se corre todo el grupo para que, en promedio, quede donde quería.
    const shift = placed.length > 0 ? placed.reduce((sum, value, index) => sum + ((wanted[index] ?? 0) - value), 0) / placed.length : 0;
    layer.forEach((node, index) => center.set(node.id, (placed[index] ?? 0) + shift));
  };
  const centersIn = (id: string, rank: number) => (neighbors.get(id) ?? []).filter((other) => ranks.get(other) === rank && center.has(other)).map((other) => center.get(other) as number);

  layers.forEach((layer, at) => place(layer, at, (id) => (at > 0 ? centersIn(id, at - 1) : [])));
  // Una pasada de vuelta: los nodos que no tenían a quién alinearse se acercan a los de la capa siguiente.
  for (let at = rankCount - 2; at >= 0; at -= 1) {
    const layer = layers[at] ?? [];
    place(layer, at, (id) => {
      const before = at > 0 ? centersIn(id, at - 1) : [];
      return before.length > 0 ? before : centersIn(id, at + 1);
    });
  }

  const minCross = Math.min(...realNodes.map((node) => (center.get(node.id) ?? 0) - cross(sizeOf(node.id)) / 2));
  const layerDepth = layers.map((layer) => Math.max(0, ...layer.map((node) => along(sizeOf(node.id)))));
  const result = new Map<string, Position>();
  let depth = 0;
  layers.forEach((layer, at) => {
    for (const node of layer) {
      if (node.id.startsWith('__paso:')) continue;
      const size = sizeOf(node.id);
      const a = depth + ((layerDepth[at] ?? 0) - along(size)) / 2;
      const c = (center.get(node.id) ?? 0) - cross(size) / 2 - minCross;
      result.set(node.id, direction === 'TB' ? { x: Math.round(c), y: Math.round(a) } : { x: Math.round(a), y: Math.round(c) });
    }
    depth += (layerDepth[at] ?? 0) + (gapAfter[at] ?? RANK_GAP);
  });
  return result;
}
