import { describe, expect, it } from 'vitest';
import { addNode, createEmptyDiagram, type Diagram } from '@/core/model';
import { createNode, createRegistry, originOf, withOwnArtifacts } from '@/core/registry';
import { canSwitchEdgeTo, chosenEdgeType, edgeTypeOptions } from '@/canvas/edgeTypeChoice';
import { registerDiagramModules } from '@/diagrams';
import { renderLatex } from '@/core/utils/latex';
import { FreeArtifact as F } from './artifactTypes';

const registry = createRegistry();
registerDiagramModules(registry);
const free = registry.get('free');

/** Diagrama libre con un nodo de cada tipo indicado; el id de cada nodo es su posición en la lista. */
function diagramWith(...types: string[]): Diagram {
  return types.reduce(
    (diagram, artifactType, index) =>
      addNode(diagram, { ...createNode({ artifactType, kind: free.nodeKinds[artifactType]!, position: { x: index * 300, y: 0 }, parentId: null }), id: String(index) }),
    createEmptyDiagram({ diagramType: 'free', name: 'Prueba' }),
  );
}
const connect = (...types: string[]) => free.resolveConnection(diagramWith(...types), '0', '1');

describe('herramientas de otros diagramas', () => {
  it('ofrece las figuras y conexiones de todos los demás, salvo notas y anclajes', () => {
    for (const module of registry.list().filter((entry) => entry !== free).map(withOwnArtifacts)) {
      const expected = module.artifacts.filter((artifact) => !(module.nodeKinds[artifact.type] ?? module.edgeKinds[artifact.type])?.secondaryDetail);
      const group = free.borrowedTools!.find((entry) => entry.diagramType === module.diagramType)!;
      expect(group.tools.map((tool) => tool.originalType)).toEqual(expected.map((artifact) => artifact.type));
      for (const tool of group.tools) expect(free.nodeKinds[tool.type] ?? free.edgeKinds[tool.type]).toBeDefined();
    }
  });

  it('sabe de qué diagrama viene cada una, y Aprender solo muestra las propias', () => {
    expect(originOf(free, 'class.interface')).toEqual({ diagramType: 'class', artifactType: 'interface', title: 'Clases' });
    expect(originOf(free, F.circle)).toEqual({ diagramType: 'free', artifactType: F.circle, title: null });
    expect(withOwnArtifacts(free).artifacts.every((artifact) => artifact.type.startsWith('free.'))).toBe(true);
  });
});

describe('conexiones', () => {
  it('Dadas piezas de distinto origen, Entonces una flecha', () => {
    expect(connect(F.circle, F.equation)).toEqual({ allowed: true, edgeType: F.arrow });
    expect(connect('usecase.actor', 'class.class')).toEqual({ allowed: true, edgeType: F.arrow });
  });

  it('Dadas piezas del mismo diagrama, Entonces la conexión de ese diagrama', () => {
    expect(connect('class.class', 'class.interface')).toEqual({ allowed: true, edgeType: 'class.association' });
    expect(connect('sequence.lifeline', 'sequence.lifeline')).toEqual({ allowed: true, edgeType: 'sequence.syncMessage' });
  });

  it('Dada una unión que su diagrama prohíbe, Entonces aquí se permite con una flecha', () => {
    expect(connect('state.finalState', 'state.state')).toEqual({ allowed: true, edgeType: F.arrow });
  });

  it('Dada una nota, Entonces una línea discontinua', () => {
    expect(connect(F.note, F.star)).toEqual({ allowed: true, edgeType: F.dashedLine });
  });

  it('una flecha cambia a cualquier conexión salvo un mensaje de secuencia, que solo va entre líneas de vida', () => {
    expect(chosenEdgeType(free, F.arrow, 'class.composition')).toBe('class.composition');
    expect(canSwitchEdgeTo(free, F.arrow, 'sequence.syncMessage')).toBe(false);
    expect(edgeTypeOptions(free, F.arrow).some((artifact) => artifact.type.startsWith('sequence.'))).toBe(false);
    expect(edgeTypeOptions(free, 'sequence.syncMessage').every((artifact) => artifact.type.startsWith('sequence.'))).toBe(true);
  });

  it('una conexión tomada de otro diagrama nace con su estereotipo', () => {
    expect(free.initialEdge!(diagramWith(F.circle, F.star), 'usecase.include', '0', '1').label).toBe('«include»');
  });
});

describe('ecuaciones', () => {
  const equations = Object.entries(free.nodeKinds).filter(([, kind]) => kind.labelCaption === 'Ecuación (LaTeX)');
  it.each(equations)('%s: su fórmula inicial es LaTeX válido', (_type, kind) => {
    expect(() => renderLatex(kind.defaultLabel, { strict: true })).not.toThrow();
  });
});

describe('ventana', () => {
  it('separa título, colores y texto de la barra respecto a la pantalla interior', () => {
    const kind = free.nodeKinds[F.window]!;
    expect(kind.labelCaption).toBe('Contenido de la pantalla');
    expect(kind.defaultProps.windowTitle).toBe('Ventana');
    const keys = kind.properties.map((property) => property.key);
    expect(keys).toEqual(expect.arrayContaining([
      'windowTitle',
      'barFill',
      'barTextColor',
      'titleFontSize',
      'titleAlign',
      'fill',
      'textColor',
      'fontSize',
      'align',
      'verticalAlign',
    ]));
  });
});
