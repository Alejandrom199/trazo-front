import { describe, expect, it } from 'vitest';
import { createEmptyDiagram, type Diagram, type DiagramNode } from './index';
import { requirementDefaults, type Requirement } from './requirements';
import { searchProject } from './projectSearch';

const node = (id: string, label: string, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  artifactType: 'class',
  label,
  position: { x: 0, y: 0 },
  size: { width: 100, height: 60 },
  parentId: null,
  props: {},
  notes: '',
  locked: false,
  ...extra,
});

const classes: Diagram = {
  ...createEmptyDiagram({ diagramType: 'class', name: 'Biblioteca' }, new Date(0)),
  id: 'd1',
  nodes: [
    node('n1', 'Préstamo', { props: { attributes: ['-fechaDevolución: Date'], color: '#ffffff' } }),
    node('n2', 'Socio', { notes: 'Puede pedir hasta tres libros' }),
    node('n3', '', { artifactType: 'initial' }),
  ],
  edges: [{ id: 'e1', artifactType: 'association', sourceId: 'n2', targetId: 'n1', guard: null, label: 'solicita', routing: 'orthogonal', waypoints: [], lineStyle: null, props: {} }],
};
const states: Diagram = { ...createEmptyDiagram({ diagramType: 'state', name: 'Ciclo del préstamo' }, new Date(0)), id: 'd2', nodes: [node('s1', 'Vencido')], edges: [] };
const requirement: Requirement = { ...requirementDefaults(), id: 'r1', code: 'RF-03', title: 'Registrar préstamos', kind: 'funcional', description: 'El sistema deberá registrar la fecha de devolución.', createdAt: '' };

const search = (query: string) => searchProject({ diagrams: [classes, states], requirements: [requirement], artifactName: () => 'Estado inicial' }, query);

describe('búsqueda en todo el proyecto', () => {
  it('encuentra sin importar acentos ni mayúsculas, en nombres de varios diagramas y requisitos', () => {
    const hits = search('PRESTAMO');
    expect(hits.map((hit) => [hit.kind, hit.title])).toEqual([
      ['node', 'Préstamo'],
      ['diagram', 'Ciclo del préstamo'],
      ['requirement', 'RF-03 Registrar préstamos'],
    ]);
    expect(hits[0]).toMatchObject({ diagramId: 'd1', elementId: 'n1', field: 'nombre' });
  });

  it('busca dentro de notas, propiedades (atributos) y textos de flechas', () => {
    expect(search('tres libros')[0]).toMatchObject({ kind: 'node', title: 'Socio', field: 'nota' });
    expect(search('fechaDevolucion')[0]).toMatchObject({ kind: 'node', title: 'Préstamo', field: 'atributos' });
    expect(search('solicita')[0]).toMatchObject({ kind: 'edge', title: 'De Socio a Préstamo', field: 'texto' });
  });

  it('todas las palabras deben estar en el mismo elemento', () => {
    expect(search('socio libros')).toHaveLength(1);
    expect(search('socio vencido')).toHaveLength(0);
  });

  it('no busca colores ni consultas de una letra', () => {
    expect(search('ffffff')).toEqual([]);
    expect(search('a')).toEqual([]);
  });

  it('el fragmento muestra la coincidencia', () => {
    const [hit] = search('devolución').filter((entry) => entry.kind === 'requirement');
    expect(hit?.snippet).toContain('fecha de devolución');
  });
});
