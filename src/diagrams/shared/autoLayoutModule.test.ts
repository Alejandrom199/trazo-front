import { describe, expect, it } from 'vitest';
import type { Diagram, DiagramNode } from '@/core/model';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { autoLayoutWithModule, canAutoLayout } from './autoLayoutModule';

const registry = createRegistry();
registerDiagramModules(registry);

const overlaps = (a: DiagramNode, b: DiagramNode) =>
  a.position.x < b.position.x + b.size.width &&
  b.position.x < a.position.x + a.size.width &&
  a.position.y < b.position.y + b.size.height &&
  b.position.y < a.position.y + a.size.height;

function problems(diagram: Diagram): string[] {
  const found: string[] = [];
  const byId = new Map(diagram.nodes.map((node) => [node.id, node]));
  for (const a of diagram.nodes) {
    for (const b of diagram.nodes) {
      if (a.id >= b.id || a.parentId !== b.parentId || a.locked || b.locked) continue;
      if (overlaps(a, b)) found.push(`${a.label || a.id} se encima con ${b.label || b.id}`);
    }
    const parent = a.parentId ? byId.get(a.parentId) : undefined;
    if (parent && (a.position.x < 0 || a.position.y < 0 || a.position.x + a.size.width > parent.size.width + 0.5 || a.position.y + a.size.height > parent.size.height + 0.5)) {
      found.push(`${a.label || a.id} se sale de ${parent.label || parent.id}`);
    }
  }
  return found;
}

describe('orden automático del lienzo', () => {
  for (const module of registry.list()) {
    if (!canAutoLayout(module)) continue;
    for (const template of module.templates) {
      it(`${module.displayName}: «${template.name}» queda sin nodos encimados ni fuera de su contenedor`, () => {
        const before = template.diagram;
        const after = autoLayoutWithModule(before, module);
        expect(problems(after)).toEqual([]);
        // Mismos nodos y flechas, mismos padres: solo cambia la geometría.
        expect(after.nodes.map((node) => [node.id, node.parentId, node.label])).toEqual(before.nodes.map((node) => [node.id, node.parentId, node.label]));
        expect(after.edges.map((edge) => [edge.id, edge.sourceId, edge.targetId])).toEqual(before.edges.map((edge) => [edge.id, edge.sourceId, edge.targetId]));
        // Ordenar otra vez sigue dando un lienzo limpio.
        expect(problems(autoLayoutWithModule(after, module))).toEqual([]);
      });
    }
  }

  it('una cadena de estados queda en orden de izquierda a derecha', () => {
    const module = registry.get('state');
    const template = module.templates.find((entry) => entry.name.includes('Préstamo'));
    if (!template) throw new Error('falta la plantilla');
    const after = autoLayoutWithModule(template.diagram, module);
    const x = (label: string) => after.nodes.find((node) => node.label === label)?.position.x ?? NaN;
    expect(x('Solicitado')).toBeLessThan(x('Activo'));
    expect(x('Activo')).toBeLessThan(x('Devuelto'));
  });

  it('secuencia y tiempos no se reordenan', () => {
    for (const type of ['sequence', 'timing'] as const) {
      const module = registry.get(type);
      expect(canAutoLayout(module)).toBe(false);
      const diagram = module.templates[0]?.diagram;
      if (diagram) expect(autoLayoutWithModule(diagram, module)).toBe(diagram);
    }
  });

  it('los nodos bloqueados no se mueven', () => {
    const module = registry.get('state');
    const template = module.templates[0];
    if (!template) throw new Error('sin plantillas');
    const locked = { ...template.diagram, nodes: template.diagram.nodes.map((node, index) => (index === 0 ? { ...node, locked: true } : node)) };
    const after = autoLayoutWithModule(locked, module);
    expect(after.nodes[0]?.position).toEqual(locked.nodes[0]?.position);
  });
});
