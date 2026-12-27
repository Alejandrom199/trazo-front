import { describe, expect, it } from 'vitest';
import { absolutePosition, readLabelOffset, type Diagram, type Position, type Template } from '@/core/model';
import { createRegistry, type DiagramModule } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { connectionPath } from './connectionPath';
import type { Rect } from './edgeGeometry';
import { noteHeight } from '@/diagrams/shared/noteHeight';
import { NoteShape } from '@/diagrams/shared/NoteShape';

/**
 * Las plantillas enseñan: deben leerse sin esfuerzo. Se dibujan con el mismo
 * recorrido que el lienzo y se comprueba que no haya nodos encimados ni textos
 * de flechas uno sobre otro.
 */

const registry = createRegistry();
registerDiagramModules(registry);
const cases = registry.list().flatMap((module) => module.templates.map((template) => ({ name: `${module.displayName}: ${template.name}`, module, template })));

/** Tamaño aproximado de un texto de flecha (12 px de alto, ~6 px por letra). */
const textBox = (text: string, at: { x: number; y: number }): Rect => ({ x: at.x - (text.length * 6) / 2, y: at.y - 8, width: text.length * 6, height: 16 });

/** Separación mínima entre dos nodos: menos que esto se lee como «pegados». */
const MIN_GAP = 30;
const inflate = (rect: Rect): Rect => ({ x: rect.x - MIN_GAP / 2, y: rect.y - MIN_GAP / 2, width: rect.width + MIN_GAP, height: rect.height + MIN_GAP });

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

function rectsOf(diagram: Diagram): Map<string, Rect> {
  return new Map(diagram.nodes.map((node) => [node.id, { ...absolutePosition(diagram, node), ...node.size }]));
}

function edgeTexts(module: DiagramModule, template: Template) {
  const { diagram } = template;
  const rects = rectsOf(diagram);
  return diagram.edges.flatMap((edge) => {
    const text = module.edgeKinds[edge.artifactType]?.text === 'guard' ? edge.guard && `[${edge.guard}]` : edge.label;
    const source = rects.get(edge.sourceId);
    const target = rects.get(edge.targetId);
    if (!text || !source || !target) return [];
    const { label } = connectionPath(diagram, module, edge, source, target);
    const offset = readLabelOffset(edge);
    return [{ text, box: textBox(text, { x: label.x + offset.x, y: label.y + offset.y }) }];
  });
}

interface Leg {
  from: Position;
  to: Position;
}

/** Lo que dos flechas pueden recorrer juntas sin que se confundan: poco más que el redondeo de una esquina. */
const MAX_SHARED = 14;

/** Largo del trecho que dos tramos horizontales, o dos verticales, recorren uno encima del otro. */
function sharedLength(a: Leg, b: Leg): number {
  const along = (axis: 'x' | 'y', across: 'x' | 'y') => {
    const straight = [a, b].every((leg) => Math.abs(leg.from[across] - leg.to[across]) < 1);
    if (!straight || Math.abs(a.from[across] - b.from[across]) >= 2) return 0;
    const start = Math.max(Math.min(a.from[axis], a.to[axis]), Math.min(b.from[axis], b.to[axis]));
    const end = Math.min(Math.max(a.from[axis], a.to[axis]), Math.max(b.from[axis], b.to[axis]));
    return Math.max(0, end - start);
  };
  return Math.max(along('x', 'y'), along('y', 'x'));
}

describe('plantillas legibles', () => {
  it.each(cases)('$name: las notas muestran todo su texto', ({ module, template }) => {
    const cut = template.diagram.nodes.filter((node) => module.nodeKinds[node.artifactType]?.component === NoteShape && noteHeight(node.label, node.size.width) > node.size.height);
    expect(cut.map((node) => `${node.label} (pide ${noteHeight(node.label, node.size.width)}, tiene ${node.size.height})`)).toEqual([]);
  });

  it.each(cases)('$name: los textos de las flechas no se enciman', ({ module, template }) => {
    const texts = edgeTexts(module, template);
    const clashes = texts.flatMap((a, i) => texts.slice(i + 1).filter((b) => overlaps(a.box, b.box)).map((b) => `${a.text} / ${b.text}`));
    expect(clashes).toEqual([]);
  });

  it.each(cases)('$name: dos flechas de un mismo nodo no salen del mismo punto', ({ module, template }) => {
    const { diagram } = template;
    const rects = rectsOf(diagram);
    const starts = diagram.edges.flatMap((edge) => {
      const source = rects.get(edge.sourceId);
      const target = rects.get(edge.targetId);
      if (!source || !target) return [];
      const start = connectionPath(diagram, module, edge, source, target).controlPoints[0]!;
      return [{ key: `${edge.sourceId}@${Math.round(start.x)},${Math.round(start.y)}`, edge }];
    });
    const shared = starts.filter((a, i) => starts.some((b, j) => i !== j && a.key === b.key)).map((entry) => entry.key);
    expect(shared).toEqual([]);
  });

  it.each(cases)('$name: las notas no tapan ninguna figura', ({ module, template }) => {
    const { diagram } = template;
    const rects = rectsOf(diagram);
    const isNote = (node: Diagram['nodes'][number]) => module.nodeKinds[node.artifactType]?.component === NoteShape;
    const figures = diagram.nodes.filter((node) => !isNote(node) && !module.nodeKinds[node.artifactType]?.isContainer && module.nodeKinds[node.artifactType]?.layer !== 'back');
    const covered = diagram.nodes.filter(isNote).flatMap((note) => figures.filter((figure) => overlaps(rects.get(note.id)!, rects.get(figure.id)!)).map((figure) => `${note.label} / ${figure.label || figure.artifactType}`));
    expect(covered).toEqual([]);
  });

  it.each(cases)('$name: ninguna flecha va encima de otra (salvo las que llegan juntas al mismo nodo)', ({ module, template }) => {
    const { diagram } = template;
    const rects = rectsOf(diagram);
    const legs = diagram.edges.flatMap((edge) => {
      const source = rects.get(edge.sourceId);
      const target = rects.get(edge.targetId);
      if (!source || !target || edge.routing !== 'orthogonal') return [];
      const { points } = connectionPath(diagram, module, edge, source, target);
      return points.slice(1).map((to, index) => ({ edge, from: points[index]!, to }));
    });
    const clashes = legs.flatMap((a, i) =>
      legs.slice(i + 1).filter((b) => a.edge !== b.edge && a.edge.targetId !== b.edge.targetId && sharedLength(a, b) > MAX_SHARED).map((b) => `${a.edge.label || a.edge.id} / ${b.edge.label || b.edge.id}`),
    );
    expect(clashes).toEqual([]);
  });

  it.each(cases)('$name: los nodos dejan aire entre sí (al menos MIN_GAP px; salvo contenedores y marcos)', ({ module, template }) => {
    const { diagram } = template;
    const rects = rectsOf(diagram);
    const solid = diagram.nodes.filter((node) => {
      const kind = module.nodeKinds[node.artifactType];
      return kind && kind.layer !== 'back' && !kind.isContainer && !kind.gripOnly && !kind.centerInContainer;
    });
    const clashes = solid.flatMap((a, i) =>
      solid.slice(i + 1).filter((b) => overlaps(inflate(rects.get(a.id)!), inflate(rects.get(b.id)!))).map((b) => `${a.label || a.artifactType} / ${b.label || b.artifactType}`),
    );
    expect(clashes).toEqual([]);
  });
});
