import { describe, expect, it } from 'vitest';
import { copySelection, createEmptyDiagram, isLooseEnd, removeElements, type Diagram, type DiagramNode } from '@/core/model';
import { createNode, createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { DeploymentArtifact as D } from '@/diagrams/deployment/artifactTypes';
import { FreeArtifact as F } from '@/diagrams/free/artifactTypes';
import { useDiagramStore } from '@/core/store/diagramStore';
import { reverseEdge } from './edgeActions';
import { addLooseEdge, allowsLooseEnds, connectableAt, connectionPointAt, looseEndSpot, moveEndToNode, moveEndToPoint } from './looseEndActions';

const registry = createRegistry();
registerDiagramModules(registry);
const free = registry.get('free');

const figure = (id: string, artifactType: string, x: number): DiagramNode => ({
  ...createNode({ artifactType, kind: free.nodeKinds[artifactType]!, position: { x, y: 0 }, parentId: null }),
  id,
  size: { width: 100, height: 100 },
});
const base: Diagram = { ...createEmptyDiagram({ diagramType: 'free', name: 'x' }), nodes: [figure('a', F.circle, 0), figure('b', F.star, 400)] };
const { diagram: loose, edgeId } = addLooseEdge(free, base, 'a', { x: 250, y: 50 }, (type) => type)!;
const looseEnds = (diagram: Diagram) => diagram.nodes.filter(isLooseEnd);
const edgeOf = (diagram: Diagram) => diagram.edges[0]!;

describe('flechas con la punta suelta', () => {
  it('nace en una figura y termina en el punto donde se soltó', () => {
    expect(edgeOf(loose)).toMatchObject({ sourceId: 'a', targetId: looseEnds(loose)[0]!.id, artifactType: F.arrow });
    expect(looseEnds(loose)[0]!.position).toEqual({ x: 242, y: 42 });
  });

  it('Dada la punta soltada sobre B, Entonces la flecha queda unida a B y no sobra ningún punto', () => {
    const joined = moveEndToNode(free, loose, edgeId, 'target', 'b');
    expect(edgeOf(joined)).toMatchObject({ id: edgeId, sourceId: 'a', targetId: 'b' });
    expect(looseEnds(joined)).toEqual([]);
  });

  it('un punto de conexión atrae solo de cerca, y sobre la figura no elige ninguno', () => {
    expect(connectionPointAt(free, loose, { x: 455, y: -10 }, 18)).toMatchObject({ nodeId: 'b', side: 'top' });
    expect(connectionPointAt(free, loose, { x: 52, y: 95 }, 18)).toMatchObject({ nodeId: 'a', side: 'bottom' });
    expect(connectionPointAt(free, loose, { x: 50, y: 50 }, 18)).toBeNull();
  });

  it('la punta queda donde se suelta, aunque la cuadrícula sea grande', () => {
    expect(looseEndSpot(free, loose, ['a'], { x: 230, y: -140 }, 8, 100)).toEqual({ x: 230, y: -140 });
  });

  it('Dada la punta casi encima del centro de la figura, Entonces se alinea con él antes que con la cuadrícula', () => {
    expect(looseEndSpot(free, loose, ['a'], { x: 54, y: -104 }, 8, 100)).toEqual({ x: 50, y: -100 });
    expect(looseEndSpot(free, loose, ['a'], { x: 54, y: -104 }, 8, 47)).toEqual({ x: 50, y: -104 });
    expect(looseEndSpot(free, loose, ['a'], { x: 54, y: -104 }, 8, null)).toEqual({ x: 50, y: -104 });
  });

  it('Un extremo cambia de punto en la misma figura, y vuelve a ser automático al soltarlo sobre ella o en el vacío', () => {
    const top = moveEndToNode(free, loose, edgeId, 'source', 'a', 'top');
    expect(edgeOf(top).props).toEqual({ sourceSide: 'top' });
    expect(edgeOf(moveEndToNode(free, top, edgeId, 'source', 'a')).props).toEqual({});
    expect(edgeOf(moveEndToPoint(free, top, edgeId, 'source', { x: 0, y: 300 })).props).toEqual({});
  });

  it('Al invertirla, cada figura conserva su punto de conexión', () => {
    useDiagramStore.setState({ diagram: moveEndToNode(free, moveEndToNode(free, loose, edgeId, 'source', 'a', 'top'), edgeId, 'target', 'b', 'left') });
    reverseEdge(free, edgeId);
    expect(edgeOf(useDiagramStore.getState().diagram!)).toMatchObject({ sourceId: 'b', targetId: 'a', props: { sourceSide: 'left', targetSide: 'top' } });
  });

  it('Dada una flecha unida a B, Entonces se puede soltar en el vacío y mover después sin crear más puntos', () => {
    const joined = moveEndToNode(free, loose, edgeId, 'target', 'b');
    const released = moveEndToPoint(free, joined, edgeId, 'target', { x: 200, y: 300 });
    const moved = moveEndToPoint(free, released, edgeId, 'target', { x: 220, y: 320 });
    expect(looseEnds(moved)).toHaveLength(1);
    expect(looseEnds(moved)[0]!.position).toEqual({ x: 212, y: 312 });
    // También el origen: la flecha entera puede quedar suelta.
    expect(looseEnds(moveEndToPoint(free, moved, edgeId, 'source', { x: 0, y: 300 }))).toHaveLength(2);
  });

  it('Al borrar la flecha o la figura de la que sale, la punta también se va', () => {
    expect(removeElements(loose, { nodeIds: [], edgeIds: [edgeId] }).nodes.map((node) => node.id)).toEqual(['a', 'b']);
    expect(removeElements(loose, { nodeIds: ['a'], edgeIds: [] }).nodes.map((node) => node.id)).toEqual(['b']);
  });

  it('Al copiar la figura con su flecha, la copia incluye la punta', () => {
    expect(copySelection(loose, { nodeIds: ['a'], edgeIds: [edgeId] })).toMatchObject({ edges: [{ id: edgeId }], nodes: [{ id: 'a' }, { label: 'punta suelta' }] });
    expect(copySelection(loose, { nodeIds: ['a'], edgeIds: [] })?.nodes).toHaveLength(1);
  });

  it('Dada una flecha suelta en un diagrama de clases, Entonces al unirse a otra clase toma el tipo de su notación', () => {
    const classes = registry.get('class');
    const classNode = (id: string, x: number): DiagramNode => ({ ...createNode({ artifactType: 'class', kind: classes.nodeKinds.class!, position: { x, y: 0 }, parentId: null }), id });
    const start: Diagram = { ...createEmptyDiagram({ diagramType: 'class', name: 'x' }), nodes: [classNode('a', 0), classNode('b', 600)] };
    const { diagram, edgeId: id } = addLooseEdge(classes, start, 'a', { x: 400, y: 50 }, (type) => type)!;
    expect(edgeOf(diagram).artifactType).toBe(F.arrow);
    const native = classes.resolveConnection(start, 'a', 'b');
    expect(edgeOf(moveEndToNode(classes, diagram, id, 'target', 'b')!).artifactType).toBe(native.allowed && native.edgeType);
  });

  it('las admiten todos menos los de mensajes horizontales, y un punto suelto no es sitio para enganchar otra', () => {
    const horizontal = registry.list().filter((module) => module.diagramType !== 'free' && Object.values(module.edgeKinds).some((kind) => kind.layout === 'horizontal'));
    expect(registry.list().filter((module) => !allowsLooseEnds(module))).toEqual(horizontal);
    expect(horizontal.map((module) => module.diagramType)).toContain('sequence');
    expect(connectableAt(free, loose, { x: 250, y: 50 }, 'a')).toBeNull();
    expect(connectableAt(free, loose, { x: 450, y: 50 }, 'a')?.id).toBe('b');
  });

  describe('soltada sobre un contenedor', () => {
    const deployment = registry.get('deployment');
    const hosted = (id: string, artifactType: string, x: number, parentId: string | null = null): DiagramNode => ({
      ...createNode({ artifactType, kind: deployment.nodeKinds[artifactType]!, position: { x, y: parentId ? 60 : 0 }, parentId }),
      id,
    });
    const servers: Diagram = {
      ...createEmptyDiagram({ diagramType: 'deployment', name: 'x' }),
      nodes: [hosted('server', D.node, 0), hosted('app', D.artifact, 20, 'server'), hosted('other', D.node, 500), hosted('inner', D.artifact, 20, 'other')],
    };

    it('Dado su sitio vacío, Entonces se une al contenedor', () => {
      expect(connectableAt(deployment, servers, { x: 750, y: 180 }, 'server')?.id).toBe('other');
    });
    it('Dada una figura dentro, Entonces se une a la figura', () => {
      expect(connectableAt(deployment, servers, { x: 560, y: 80 }, 'server')?.id).toBe('inner');
    });
    it('Dada una flecha que sale de él o de algo que lleva dentro, Entonces es sitio libre', () => {
      expect(connectableAt(deployment, servers, { x: 250, y: 180 }, 'server')).toBeNull();
      expect(connectableAt(deployment, servers, { x: 250, y: 180 }, 'app')).toBeNull();
    });
  });
});
