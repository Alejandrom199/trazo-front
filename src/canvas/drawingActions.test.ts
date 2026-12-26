import { describe, expect, it } from 'vitest';
import { absolutePosition, addNode, DRAWING_TYPE } from '@/core/model';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { toFlowNodes } from './adapters';
import { createDrawing, insideItsContainer } from './drawingActions';

const registry = createRegistry();
registerDiagramModules(registry);
const STYLE = { stroke: 'red', strokeWidth: 4 };
const activity = registry.get('activity');

describe('dibujar a mano', () => {
  it.each(registry.list().map((module) => ({ name: module.diagramType, module })))('se puede en $name', ({ module }) => {
    const drawing = createDrawing(module, [{ x: 0, y: 0 }, { x: 20, y: 20 }], 'marker', STYLE)!;
    expect(drawing).toMatchObject({ artifactType: DRAWING_TYPE, parentId: null, props: { tip: 'marker', stroke: 'red', strokeWidth: 4 } });
  });

  it('Dado un trazo dentro de un contenedor, Entonces queda en él sin moverse y delante de sus figuras', () => {
    const isContainer = (type: string) => activity.nodeKinds[type]?.isContainer ?? false;
    const diagram = activity.templates.map((template) => template.diagram).find(({ nodes }) => nodes.some((node) => isContainer(node.artifactType)))!;
    const figure = diagram.nodes.find((node) => node.parentId && !isContainer(node.artifactType))!;
    const { x, y } = absolutePosition(diagram, figure);
    const drawn = [{ x, y }, { x: x + figure.size.width, y: y + figure.size.height }];
    const loose = createDrawing(activity, drawn, 'pen', STYLE)!;
    const drawing = insideItsContainer(activity, diagram, loose);

    expect(drawing.parentId).not.toBeNull();
    const next = addNode(diagram, drawing);
    expect(absolutePosition(next, drawing)).toEqual(loose.position);
    const flow = toFlowNodes(next, activity, { nodeIds: [], edgeIds: [] });
    expect(flow.at(-1)!.id).toBe(drawing.id);
    expect(flow.at(-1)!.zIndex).toBeGreaterThan(Math.max(...flow.slice(0, -1).map((node) => node.zIndex ?? 0)));
  });
});
