import { describe, expect, it } from 'vitest';
import { DEFAULT_EDGE_SHAPE, type Diagram, type DiagramNode } from './diagram';
import { createDiagramFromTemplate, createEmptyDiagram } from './factories';
import { activeFrame, addFrame, atCleanFrame, atFrame, chooseCleanFrame, cleanFrame, contentsOf, copyToEveryFrame, elementIdsOf, moveFrame, removeFrame, startFrames, updateFrame } from './frames';
import { tweenDiagrams } from './frameTween';
import { absolutePosition, moveNodes, removeElements, updateNode } from './operations';

const node = (id: string, x = 0, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id, artifactType: 'node', label: id, position: { x, y: 0 }, size: { width: 100, height: 50 }, parentId: null, props: {}, notes: '', locked: false, ...extra,
});
const edge = (id: string, sourceId: string, targetId: string) => ({ id, artifactType: 'path', sourceId, targetId, guard: null, label: '', ...DEFAULT_EDGE_SHAPE, waypoints: [], props: {} });

const base = (): Diagram => ({ ...createEmptyDiagram({ diagramType: 'deployment', name: 'Tienda' }), nodes: [node('a'), node('b', 200)], edges: [edge('ab', 'a', 'b')] });
const names = (diagram: Diagram) => diagram.frames.map((frame) => frame.name);
const idsIn = (diagram: Diagram) => contentsOf(diagram).map((content) => content.nodes.map(({ id }) => id));
/** Con cuadros recién empezados: AS IS guardado y TO BE a la vista. */
const compared = () => startFrames(base(), 'comparison');
const firstId = (diagram: Diagram) => diagram.frames[0]!.id;

describe('cuadros de un diagrama', () => {
  it('Dado un diagrama ya hecho, Entonces lo que hay es AS IS y el que se edita, TO BE, empieza igual', () => {
    const diagram = compared();
    expect(names(diagram)).toEqual(['AS IS', 'TO BE']);
    expect(activeFrame(diagram)?.name).toBe('TO BE');
    expect(idsIn(diagram)).toEqual([['a', 'b'], ['a', 'b']]);
  });

  it('Dado un diagrama sin cuadro elegido, Entonces el limpio es el primero; al elegir otro, se abre en ese y solo en ese', () => {
    const diagram = compared();
    expect(cleanFrame(diagram)?.name).toBe('AS IS');
    expect(activeFrame(atCleanFrame(diagram))?.name).toBe('AS IS');

    const chosen = chooseCleanFrame(chooseCleanFrame(diagram, firstId(diagram)), diagram.frames[1]!.id);
    expect(chosen.frames.map((frame) => frame.isClean)).toEqual([undefined, true]);
    expect(activeFrame(atCleanFrame(atFrame(chosen, firstId(chosen))))?.name).toBe('TO BE');
    // Sigue siéndolo al cambiar de puesto, y si se quita vuelve a serlo el primero.
    expect(cleanFrame(moveFrame(chosen, chosen.frames[1]!.id, -1))?.name).toBe('TO BE');
    const three = addFrame(chosen);
    expect(cleanFrame(removeFrame(three, chosen.frames[1]!.id))?.name).toBe('AS IS');
  });

  it('Dado un cambio en TO BE, Entonces AS IS se queda como estaba y se vuelve a ver al ir a él', () => {
    const changed = moveNodes(removeElements(compared(), { nodeIds: ['b'], edgeIds: [] }), [{ id: 'a', position: { x: 500, y: 0 } }]);
    const back = atFrame(changed, firstId(changed));
    expect(back.nodes.map(({ id, position }) => [id, position.x])).toEqual([['a', 0], ['b', 200]]);
    expect(back.edges).toHaveLength(1);
    const again = atFrame(back, back.frames[1]!.id);
    expect(again.nodes.map(({ id, position }) => [id, position.x])).toEqual([['a', 500]]);
  });

  it('un cuadro nuevo nace igual al que se ve, justo después, con un nombre que no se repite', () => {
    const first = atFrame(startFrames(base(), 'animation'), '');
    const three = addFrame(atFrame(first, firstId(first)));
    expect(names(three)).toEqual(['Cuadro 1', 'Cuadro 3', 'Cuadro 2']);
    expect(activeFrame(three)?.name).toBe('Cuadro 3');
  });

  it('se renombran, se anotan y se reordenan sin cambiar cuál se ve', () => {
    const diagram = compared();
    const noted = updateFrame(diagram, firstId(diagram), { name: 'Hoy', note: 'Dos servidores' });
    expect(noted.frames[0]).toMatchObject({ name: 'Hoy', note: 'Dos servidores' });
    const moved = moveFrame(noted, firstId(noted), 1);
    expect(names(moved)).toEqual(['TO BE', 'Hoy']);
    expect(activeFrame(moved)?.name).toBe('TO BE');
    expect(moveFrame(moved, moved.frames[0]!.id, -1)).toBe(moved);
  });

  it('al quitar el que se ve se pasa al vecino, y con uno solo el diagrama deja de tener cuadros', () => {
    const changed = removeElements(compared(), { nodeIds: ['b'], edgeIds: [] });
    const left = removeFrame(changed, activeFrame(changed)!.id);
    expect(left.frames).toEqual([]);
    expect(left.nodes.map(({ id }) => id)).toEqual(['a', 'b']);
    const kept = removeFrame(changed, firstId(changed));
    expect(kept.frames).toEqual([]);
    expect(kept.nodes.map(({ id }) => id)).toEqual(['a']);
  });

  it('lleva lo elegido a los demás: actualiza lo que estaba, agrega lo que faltaba y no deja flechas sueltas', () => {
    const renamed = updateNode(compared(), 'a', { label: 'Nueva' });
    const withNew: Diagram = { ...renamed, nodes: [...renamed.nodes, node('c', 400), node('d', 600)], edges: [...renamed.edges, edge('bc', 'b', 'c'), edge('cd', 'c', 'd')] };
    const copied = copyToEveryFrame(withNew, { nodeIds: ['a', 'c'], edgeIds: ['bc', 'cd'] });
    const [asIs] = contentsOf(copied);
    expect(asIs!.nodes.map(({ id, label }) => [id, label])).toEqual([['a', 'Nueva'], ['b', 'b'], ['c', 'c']]);
    expect(asIs!.edges.map(({ id }) => id)).toEqual(['ab', 'bc']);
  });

  it('si su contenedor no está en el otro cuadro, la figura queda suelta en el mismo sitio', () => {
    const diagram = compared();
    const nested: Diagram = { ...diagram, nodes: [...diagram.nodes, node('caja', 300), node('dentro', 20, { parentId: 'caja' })] };
    const [asIs] = contentsOf(copyToEveryFrame(nested, { nodeIds: ['dentro'], edgeIds: [] }));
    expect(asIs!.nodes.at(-1)).toMatchObject({ id: 'dentro', parentId: null, position: { x: 320, y: 0 } });
  });

  it('un ejemplo con cuadros estrena ids, y una figura tiene el mismo en todos', () => {
    const diagram = compared();
    const template = { id: 't', name: 'T', description: '', difficulty: 'básico' as const, learningGoals: [], diagramType: diagram.diagramType, diagram };
    const copy = createDiagramFromTemplate(template);
    const [asIs, toBe] = idsIn(copy);
    expect(asIs).toEqual(toBe);
    expect(asIs).not.toContain('a');
    expect(copy.frames[0]!.id).not.toBe(firstId(diagram));
    expect(elementIdsOf(copy).nodeIds.size).toBe(2);
  });
});

describe('de un cuadro a otro', () => {
  const ENDS = { enterFrom: 0, leaveTo: 0.5 };

  it('a mitad de camino, lo que sigue va por la mitad, lo nuevo aparece y lo retirado se desvanece', () => {
    const before = base();
    const after: Diagram = { ...before, nodes: [node('a', 100, { size: { width: 200, height: 50 } }), node('c', 300)], edges: [] };
    const { diagram, opacity } = tweenDiagrams(before, after, 0.5, ENDS);
    expect(diagram.nodes.map(({ id, position, size }) => [id, position.x, size.width])).toEqual([['a', 50, 150], ['c', 300, 100], ['b', 200, 100]]);
    expect([...opacity]).toEqual([['c', 0.5], ['b', 0.75], ['ab', 0.75]]);
  });

  it('una figura que cambia de contenedor va en línea recta por el lienzo', () => {
    const inside = (parentId: string) => node('x', 10, { parentId });
    const before: Diagram = { ...base(), nodes: [node('uno', 0), node('dos', 1000), inside('uno')], edges: [] };
    const after: Diagram = { ...before, nodes: [node('uno', 0), node('dos', 1000), inside('dos')] };
    const { diagram } = tweenDiagrams(before, after, 0.5, ENDS);
    expect(absolutePosition(diagram, diagram.nodes.find(({ id }) => id === 'x')!).x).toBe(510);
  });
});
