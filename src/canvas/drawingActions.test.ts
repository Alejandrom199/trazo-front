import { describe, expect, it } from 'vitest';
import { absolutePosition, addNode, DRAWING_TYPE } from '@/core/model';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { toFlowNodes } from './adapters';
import { createDrawing, drawingsTouched, erasableDrawings, insideItsContainer, passesOver } from './drawingActions';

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

describe('borrador', () => {
  const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];

  it('toca un trazo si lo cruza o le pasa cerca, también de un salto entre dos eventos', () => {
    expect(passesOver(line, { x: 50, y: -80 }, { x: 50, y: 80 }, 2)).toBe(true);
    expect(passesOver(line, { x: 20, y: 5 }, { x: 80, y: 5 }, 5)).toBe(true);
    expect(passesOver(line, { x: 20, y: 6 }, { x: 80, y: 6 }, 5)).toBe(false);
    expect(passesOver(line, { x: 110, y: 0 }, { x: 110, y: 0 }, 9)).toBe(false);
    expect(passesOver([{ x: 7, y: 7 }], { x: 7, y: 9 }, { x: 7, y: 9 }, 2)).toBe(true);
  });

  it('Dado un trazo en un carril, uno grueso, uno con candado y una figura, Entonces solo quita la tinta que toca', () => {
    const template = activity.templates.map((item) => item.diagram).find(({ nodes }) => nodes.some((node) => node.parentId))!;
    const figure = template.nodes.find((node) => node.parentId && !activity.nodeKinds[node.artifactType]?.isContainer)!;
    const { x, y } = absolutePosition(template, figure);
    const across = (dy: number) => [{ x, y: y + dy }, { x: x + 60, y: y + dy }];
    const thin = insideItsContainer(activity, template, createDrawing(activity, across(0), 'pen', STYLE)!);
    const thick = createDrawing(activity, across(30), 'marker', { stroke: 'yellow', strokeWidth: 32 })!;
    const locked = { ...createDrawing(activity, across(0), 'pen', STYLE)!, locked: true };
    const diagram = [thin, thick, locked].reduce(addNode, template);

    expect(thin.parentId).not.toBeNull();
    expect(erasableDrawings(diagram).map((node) => node.id)).toEqual([thin.id, thick.id]);
    expect(drawingsTouched(diagram, { x: x + 30, y: y - 5 }, { x: x + 30, y: y + 5 }, 1)).toEqual([thin.id]);
    // El grueso llega hasta 16 de su centro.
    expect(drawingsTouched(diagram, { x: x + 30, y: y - 5 }, { x: x + 30, y: y + 15 }, 1)).toEqual([thin.id, thick.id]);
    expect(drawingsTouched(diagram, { x: x + 200, y }, { x: x + 200, y }, 1)).toEqual([]);
  });
});
