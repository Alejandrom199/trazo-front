import { describe, expect, it } from 'vitest';
import { absolutePosition, alignNodes, copySelection, createEmptyDiagram, moveNodes, pasteClipboard, removeElements, type Diagram, type DiagramNode } from '@/core/model';
import { registerDiagramModules } from '@/diagrams';
import { FreeArtifact as F } from '@/diagrams/free/artifactTypes';
import { autoLayoutWithModule } from '@/diagrams/shared/autoLayoutModule';
import { attachmentHost, attachmentsOf, attachNodes, attachPlan, attachTarget, detachNodes, displayName, mergedAttachmentAt, mergedHost } from './attachments';
import { createNode } from './nodeFactory';
import { createRegistry } from './registry';

const registry = createRegistry();
registerDiagramModules(registry);
const free = registry.get('free');

const node = (id: string, artifactType: string, x: number, y: number, width: number, height: number, parentId: string | null = null): DiagramNode => ({
  ...createNode({ artifactType, kind: free.nodeKinds[artifactType]!, position: { x, y }, parentId }),
  id,
  size: { width, height },
});
const diagramOf = (...nodes: DiagramNode[]): Diagram => ({ ...createEmptyDiagram({ diagramType: 'free', name: 'x' }), nodes });
const find = (diagram: Diagram, id: string) => diagram.nodes.find((candidate) => candidate.id === id)!;
const at = (diagram: Diagram, id: string) => absolutePosition(diagram, find(diagram, id));

/** Un círculo de 100 × 100 en (200, 200) y una ecuación de 40 × 20 al lado, fuera de él. */
const circle = node('circle', F.circle, 200, 200, 100, 100);
const equation = node('eq', F.equation, 320, 240, 40, 20);
const loose = diagramOf(circle, equation);
const linked = attachNodes(loose, ['eq'], 'circle');

describe('enlazar un texto o ecuación a una figura', () => {
  it('Dada una ecuación enlazada, Entonces no salta al enlazarla y sigue a la figura al moverla', () => {
    expect(at(linked, 'eq')).toEqual({ x: 320, y: 240 });
    const moved = moveNodes(linked, [{ id: 'circle', position: { x: 500, y: 0 } }]);
    expect(at(moved, 'eq')).toEqual({ x: 620, y: 40 });
  });

  it('Al desenlazarla queda donde estaba y deja de seguirla', () => {
    const detached = detachNodes(free, linked, ['eq']);
    expect(find(detached, 'eq')).toMatchObject({ parentId: null, position: { x: 320, y: 240 } });
  });

  it('Dada una figura dentro de un paquete, Entonces lo desenlazado sigue en el paquete', () => {
    const inside = attachNodes(diagramOf(node('pkg', 'package.package', 0, 0, 600, 600), node('circle', F.circle, 50, 50, 100, 100, 'pkg'), equation), ['eq'], 'circle');
    expect(find(detachNodes(free, inside, ['eq']), 'eq').parentId).toBe('pkg');
    expect(attachmentHost(free, inside, find(inside, 'circle'))).toBeNull();
  });

  it('Al soltarla con el centro sobre una figura, se enlaza a ella; al lado, no', () => {
    const over = moveNodes(loose, [{ id: 'eq', position: { x: 230, y: 240 } }]);
    expect(attachTarget(free, over, find(over, 'eq'))?.id).toBe('circle');
    expect(attachTarget(free, loose, equation)).toBeNull();
    // Arrastradas las dos a la vez no se enlazan solas; una figura nunca se enlaza a otra.
    expect(attachTarget(free, over, find(over, 'eq'), new Set(['circle', 'eq']))).toBeNull();
    expect(attachTarget(free, over, circle)).toBeNull();
  });

  it('Si sigue encima de su figura, no cambia a otra más pequeña que quede debajo', () => {
    const diagram = attachNodes(diagramOf(circle, node('star', F.star, 230, 230, 40, 40), node('eq', F.equation, 230, 240, 40, 20)), ['eq'], 'circle');
    expect(attachTarget(free, diagram, find(diagram, 'eq'))?.id).toBe('circle');
  });

  it('una selección se puede enlazar si tiene una sola figura y al menos un texto', () => {
    expect(attachPlan(free, [circle, equation])).toMatchObject({ host: { id: 'circle' }, attached: false });
    expect(attachPlan(free, linked.nodes)?.attached).toBe(true);
    expect(attachPlan(free, [circle, node('b', F.star, 0, 0, 10, 10), equation])).toBeNull();
    expect(attachPlan(free, [equation])).toBeNull();
    expect(attachPlan(free, [node('pkg', 'package.package', 0, 0, 10, 10), equation])).toBeNull();
  });

  it('Encima de su figura forma una sola pieza con ella; al lado, se agarra sola', () => {
    const over = moveNodes(linked, [{ id: 'eq', position: { x: 30, y: 40 } }]);
    expect(mergedHost(free, over, find(over, 'eq'))?.id).toBe('circle');
    expect(mergedHost(free, linked, find(linked, 'eq'))).toBeNull();
    // Doble clic sobre la ecuación la encuentra; en otro punto del círculo, no.
    expect(mergedAttachmentAt(free, over, circle, { x: 250, y: 250 })?.id).toBe('eq');
    expect(mergedAttachmentAt(free, over, circle, { x: 250, y: 210 })).toBeNull();
  });

  it('una figura sin texto y una ecuación se nombran por su tipo', () => {
    expect(displayName(free, { ...equation, label: 'x^2' })).toBe('Ecuación');
    expect(displayName(free, circle)).toBe('Círculo');
    expect(attachmentsOf(free, linked, circle).map((item) => item.id)).toEqual(['eq']);
  });
});

describe('lo enlazado va con su figura en las demás acciones', () => {
  it('copiar la figura copia lo enlazado, unido a la copia', () => {
    let next = 0;
    const clipboard = copySelection(linked, { nodeIds: ['circle'], edgeIds: [] })!;
    const pasted = pasteClipboard(linked, clipboard, { offset: { x: 10, y: 10 }, createId: () => `copy${(next += 1)}` });
    const copies = Object.fromEntries(pasted.nodes.map((copy) => [copy.artifactType, copy]));
    expect(copies[F.equation]!.parentId).toBe(copies[F.circle]!.id);
  });

  it('borrar la figura borra lo enlazado', () => {
    expect(removeElements(linked, { nodeIds: ['circle'], edgeIds: [] }).nodes).toEqual([]);
  });

  it('ordenar el lienzo no agranda la figura ni descoloca lo enlazado', () => {
    const arranged = autoLayoutWithModule({ ...linked, nodes: [...linked.nodes, node('other', F.rectangle, 210, 210, 150, 80)] }, free);
    expect(find(arranged, 'circle').size).toEqual(circle.size);
    expect(find(arranged, 'eq')).toEqual(find(linked, 'eq'));
  });

  it('centrar la ecuación con su figura funciona aunque la figura también se mueva', () => {
    const placements = alignNodes(linked, ['circle', 'eq'], 'centerX');
    const aligned = moveNodes(linked, placements);
    expect(at(aligned, 'circle').x + 50).toBe(at(aligned, 'eq').x + 20);
    expect(at(aligned, 'eq').y).toBe(240);
  });
});
