import { describe, expect, it } from 'vitest';
import { pieceSource, withPiece } from '@/canvas/addPiece';
import { absolutePosition, addNode, createEmptyDiagram, LOOSE_END_TYPE, type Diagram, type DiagramNode } from '@/core/model';
import { createNode, diagramRegistry, exampleFor, firstStep, howToScenes, pathFor, pendingAt, piecesOf, type DiagramModule, type HowToPath } from '@/core/registry';
import { registerDiagramModules } from '.';

/** Lo que cumple «Cómo se hace» en todos los tipos de diagrama. Lo propio de cada uno, en su carpeta. */
registerDiagramModules(diagramRegistry);
const modules = diagramRegistry.list();
const blank = ({ diagramType }: DiagramModule) => createEmptyDiagram({ diagramType, name: 'x' });

/** Ni las notas ni lo que comparten todos los tipos (texto, trazos, puntas sueltas) se explican en un paso. */
const COMMON: ReadonlySet<string> = new Set(['note', 'annotationLink', LOOSE_END_TYPE]);
const ownTypes = ({ diagramType, nodeKinds, edgeKinds }: DiagramModule) =>
  [...Object.keys(nodeKinds), ...Object.keys(edgeKinds)].filter((type) => (diagramType === 'free' || !type.startsWith('free.')) && !COMMON.has(type));
const typesOf = (path: HowToPath) => path.steps.flatMap((step) => step.artifactTypes);

describe.each(modules.map((module) => [module.displayName, module] as const))('cómo se hace: %s', (_, module) => {
  const howTo = module.howTo!;

  it('cada pieza entra en un paso de algún camino, y solo en uno de cada camino', () => {
    const all = new Set(howTo.paths.flatMap(typesOf));
    expect(ownTypes(module).filter((type) => !all.has(type))).toEqual([]);
    for (const path of howTo.paths) {
      const inPath = typesOf(path);
      expect(inPath.filter((type) => !module.nodeKinds[type] && !module.edgeKinds[type]), path.name).toEqual([]);
      expect(inPath.filter((type, index) => inPath.indexOf(type) !== index), path.name).toEqual([]);
      for (const step of path.steps) expect((step.suggested ?? []).filter((type) => !step.artifactTypes.includes(type)), step.title).toEqual([]);
      expect(piecesOf(path.steps[firstStep(path, blank(module))]!, blank(module)).length).toBeGreaterThan(0);
    }
  });

  it('lo que va antes y después existe, y se dice igual desde los dos lados', () => {
    for (const [type, { before, after, home }] of Object.entries(howTo.places)) {
      for (const other of [type, ...before, ...after, ...(home ? [home.type] : [])]) expect(module.nodeKinds[other], `${type}: ${other}`).toBeDefined();
      if (module.diagramType === 'deployment') continue; // El suyo compara solo los servicios.
      for (const next of after) expect(howTo.places[next]!.before, `${type} va antes de ${next}`).toContain(type);
      for (const previous of before) expect(howTo.places[previous]!.after, `${type} va después de ${previous}`).toContain(type);
    }
  });

  it('en cada ejemplo, los pasos van de poco a todo y nada aparece sin lo que lo contiene', () => {
    for (const { name, diagram } of module.templates) {
      const path = pathFor(howTo, diagram);
      const last = pendingAt(path, diagram, path.steps.length - 1);
      expect([last.nodeIds.size, last.edgeIds.size], name).toEqual([0, 0]);
      const byId = new Map(diagram.nodes.map((node) => [node.id, node]));
      const stepOf = (node: DiagramNode) => path.steps.findIndex((step) => step.artifactTypes.includes(node.artifactType));
      const late = diagram.nodes.filter((node) => node.parentId && stepOf(node) >= 0 && stepOf(byId.get(node.parentId)!) > stepOf(node));
      expect(late.map((node) => node.label), `${name}: su contenedor llega después`).toEqual([]);
      expect(howToScenes(path, diagram).length, name).toBeGreaterThan(2);
    }
  });

  it('cada camino tiene un ejemplo con el que contarlo en Aprender', () => {
    for (const path of howTo.paths) {
      const example = exampleFor(module, path);
      expect(example && howToScenes(path, example.diagram).length, path.name).toBeGreaterThan(2);
    }
  });

  it('agregando las piezas en orden desde un lienzo en blanco, ninguna queda encima de otra', () => {
    for (const path of howTo.paths) {
      let diagram = blank(module);
      for (const type of path.steps.flatMap((step) => step.suggested ?? step.artifactTypes)) {
        if (!module.nodeKinds[type]) continue;
        diagram = add(module, add(module, diagram, type), type);
      }
      expect(overlaps(module, diagram), path.name).toEqual([]);
      expect(outside(module, diagram), path.name).toEqual([]);
    }
  });
});

describe('las piezas se agregan en su sitio y unidas como corresponde', () => {
  const build = (diagramType: string, types: readonly string[]) => {
    const module = modules.find((candidate) => candidate.diagramType === diagramType)!;
    return types.reduce((diagram, type) => add(module, diagram, type), blank(module));
  };
  const links = ({ nodes, edges }: Diagram) => {
    const typeOf = (id: string) => nodes.find((node) => node.id === id)!.artifactType;
    return edges.map((edge) => `${typeOf(edge.sourceId)} ${edge.artifactType} ${typeOf(edge.targetId)}`);
  };

  it('un proceso baja dentro de su carril, y a una unión que ya tiene su salida no se le inventa una entrada', () => {
    const diagram = build('activity', ['activityFrame', 'partition', 'partition', 'initialNode', 'action', 'action', 'decision', 'activityFinal']);
    expect(links(diagram)).toEqual(['initialNode controlFlow action', 'action controlFlow action', 'action controlFlow decision', 'decision controlFlow activityFinal']);
    const [first, second] = diagram.nodes.filter((node) => node.artifactType === 'partition');
    expect([second!.position.x, second!.size.height]).toEqual([first!.position.x + first!.size.width, first!.size.height]);
    const flow = diagram.nodes.filter((node) => node.artifactType !== 'partition' && node.parentId).slice(1);
    expect(flow.map((node) => node.position.y)).toEqual([...flow.map((node) => node.position.y)].sort((a, b) => a - b));

    const module = modules.find((candidate) => candidate.diagramType === 'activity')!;
    const closed = build('activity', ['action', 'join', 'action']);
    expect(links(withPiece(module, closed, 'action', closed.nodes[1]!).diagram)).toEqual(['action controlFlow join', 'join controlFlow action']);
  });

  it('los participantes de una secuencia comparten fila, sin mensajes inventados, y su barra va centrada', () => {
    const { nodes, edges } = build('sequence', ['actor', 'lifeline', 'activation']);
    const [actor, lifeline, activation] = nodes as [DiagramNode, DiagramNode, DiagramNode];
    expect([lifeline.position.y, lifeline.size.height]).toEqual([actor.position.y, actor.size.height]);
    expect(activation.parentId).toBe(lifeline.id);
    expect(activation.position.x).toBe((lifeline.size.width - activation.size.width) / 2);
    expect(edges).toEqual([]);
  });

  it('la herencia apunta a la clase abstracta, se agregue antes o después', () => {
    const types = ['class', 'abstractClass', 'class', 'interface'];
    expect(links(build('class', types))).toEqual(['class generalization abstractClass', 'class generalization abstractClass', 'abstractClass realization interface']);
    const module = modules.find((candidate) => candidate.diagramType === 'class')!;
    const start = build('class', ['class', 'abstractClass']);
    expect(links(withPiece(module, start, 'class', start.nodes[1]!).diagram)).toEqual(['class generalization abstractClass', 'class generalization abstractClass']);
  });

  it('entre entidades va una relación, el estereotipo apunta a la metaclase y el puerto queda en el borde', () => {
    expect(links(build('er', ['entity', 'relationship', 'entity', 'keyAttribute']))).toEqual(['entity participation relationship', 'relationship participation entity', 'entity attributeLink keyAttribute']);
    expect(links(build('profile', ['profile', 'metaclass', 'stereotype']))).toEqual(['stereotype extension metaclass']);
    const composite = build('composite', ['structuredClassifier', 'port', 'part']);
    expect(links(composite)).toEqual(['port delegationConnector part']);
    expect(composite.nodes[1]!.position.x).toBe(-composite.nodes[1]!.size.width / 2);
  });
});

describe('sin la pieza que va antes', () => {
  const module = modules.find((candidate) => candidate.diagramType === 'state')!;
  const state = add(module, blank(module), 'state');

  it('la que va delante queda a la izquierda de la que le sigue, y unida a ella', () => {
    const { nodes, edges } = add(module, state, 'initialState');
    const [first, initial] = nodes as [DiagramNode, DiagramNode];
    expect(initial.position.x + initial.size.width).toBeLessThan(first.position.x);
    expect(edges).toMatchObject([{ sourceId: initial.id, targetId: first.id }]);
  });

  it('las demás quedan junto a lo último, sin una flecha que no corresponde', () => {
    const network = modules.find((candidate) => candidate.diagramType === 'neural')!;
    const { nodes, edges } = add(network, add(network, blank(network), 'input'), 'output');
    expect(nodes[1]!.position.x).toBeGreaterThan(nodes[0]!.position.x + nodes[0]!.size.width);
    expect(edges).toEqual([]);
    expect(pieceSource(module, blank(module), 'state')).toBeUndefined();
  });
});

describe('por dónde se empieza y qué se ofrece', () => {
  const module = modules.find((candidate) => candidate.diagramType === 'activity')!;
  const [process] = module.howTo!.paths as [HowToPath];

  it('un paso que no siempre hace falta solo es el primero si ya está dibujado', () => {
    expect(process.steps[firstStep(process, blank(module))]!.title).toBe('Dónde empieza');
    expect(process.steps[firstStep(process, add(module, blank(module), 'partition'))]!.title).toBe('Quién participa');
  });

  it('en el lienzo libre se ofrecen unas pocas y, además, las que ya se dibujaron', () => {
    const free = modules.find((candidate) => candidate.diagramType === 'free')!;
    const step = free.howTo!.paths[0]!.steps[1]!;
    expect(piecesOf(step, blank(free))).toEqual(step.suggested);
    const drawn = add(free, blank(free), 'deployment.awsLambda');
    expect(piecesOf(step, drawn)).toEqual([...step.suggested!, 'deployment.awsLambda']);
  });
});

/** Como el botón «Agregar»: desde la pieza que va antes o, si no hay, suelta donde haya sitio. */
function add(module: DiagramModule, diagram: Diagram, artifactType: string): Diagram {
  const source = pieceSource(module, diagram, artifactType);
  if (source) return withPiece(module, diagram, artifactType, source).diagram;
  const x = Math.max(0, ...diagram.nodes.filter((node) => !node.parentId).map((node) => node.position.x + node.size.width + 40));
  return addNode(diagram, createNode({ artifactType, kind: module.nodeKinds[artifactType]!, position: { x, y: 0 }, parentId: null }));
}

const spotOf = (module: DiagramModule, node: DiagramNode) => module.howTo!.places[node.artifactType]?.spot;

function overlaps(module: DiagramModule, diagram: Diagram): string[] {
  const boxes = diagram.nodes.filter((node) => spotOf(module, node) !== 'over').map((node) => ({ node, ...absolutePosition(diagram, node), ...node.size }));
  return boxes.flatMap((a, index) =>
    boxes
      .slice(index + 1)
      .filter((b) => a.node.parentId === b.node.parentId && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height)
      .map((b) => `${a.node.artifactType} y ${b.node.artifactType}`),
  );
}

function outside(module: DiagramModule, diagram: Diagram): string[] {
  const byId = new Map(diagram.nodes.map((node) => [node.id, node]));
  return diagram.nodes.flatMap((node) => {
    const parent = byId.get(node.parentId ?? '');
    if (!parent || spotOf(module, node) === 'border') return [];
    const { position, size } = node;
    const fits = position.x >= 0 && position.y >= 0 && position.x + size.width <= parent.size.width && position.y + size.height <= parent.size.height;
    return fits ? [] : [`${node.artifactType} en ${parent.artifactType}`];
  });
}
