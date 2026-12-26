import { describe, expect, it } from 'vitest';
import { createEmptyDiagram } from '@/core/model';
import { parseDiagram } from './diagramFormat';

/** Un diagrama guardado con el formato anterior: las acciones llevan lo que asignan. */
function open(variables: [name: string, type: string][], assignments: string[], notes = '') {
  const node = (text: string, index: number) => ({
    id: `a${index}`, artifactType: 'action', label: '', notes, position: { x: 0, y: 0 }, size: { width: 1, height: 1 }, parentId: null, locked: false, zIndex: 0, props: { otra: 1, assignments: text },
  });
  const result = parseDiagram({
    ...createEmptyDiagram({ diagramType: 'activity', name: 'x' }),
    schemaVersion: 6,
    variables: variables.map(([name, type]) => ({ name, type, initial: null })),
    nodes: assignments.map(node),
  });
  if (!result.ok) throw new Error('No se pudo abrir');
  return result.diagram;
}

describe('diagramas con asignaciones en las acciones', () => {
  it.each([
    ['intentos = intentos + 1', { do: 'add', value: '1' }],
    ['Intentos := intentos - paso', { do: 'subtract', value: 'paso' }],
    ['intentos = 0', { do: 'set', value: '0' }],
    ['intentos = intentos + 1 * 2', { do: 'set', value: 'intentos + 1 * 2' }],
    ['intentos = paso + 1', { do: 'set', value: 'paso + 1' }],
  ])('«%s» pasa a ser un cambio de la variable', (line, then) => {
    const diagram = open([['intentos', 'number'], ['paso', 'number']], [line]);
    expect(diagram.variables[0]!.changes).toEqual([{ when: { on: 'node', nodeId: 'a0' }, then }]);
    expect(diagram.nodes[0]!.props).toEqual({ otra: 1 });
  });

  it('«activo = no activo» pasa a cambiar entre sí y no', () => {
    expect(open([['activo', 'boolean']], ['activo = no activo']).variables[0]!.changes[0]!.then).toEqual({ do: 'toggle' });
  });

  it('Cada variable reúne sus cambios de todas las acciones, en orden', () => {
    const [a, b] = open([['a', 'number'], ['b', 'number']], ['a = 1\nb = 2', 'a = a + 1']).variables;
    expect(a!.changes.map(({ when }) => when)).toEqual([{ on: 'node', nodeId: 'a0' }, { on: 'node', nodeId: 'a1' }]);
    expect(b!.changes).toHaveLength(1);
  });

  it('Si una se calculaba con otra asignada antes, las variables se ordenan para dar lo mismo', () => {
    expect(open([['total', 'number'], ['suelta', 'number'], ['precio', 'number']], ['precio = 5\ntotal = precio * 2']).variables.map(({ name }) => name)).toEqual(['suelta', 'precio', 'total']);
  });

  it('Lo que no se puede convertir queda en el comentario de la acción', () => {
    const diagram = open([['a', 'number']], ['fantasma = 1\na = 2\nsuelto'], 'Revisar');
    expect(diagram.nodes[0]!.notes).toBe('Revisar\nCambio de variable sin convertir: fantasma = 1; suelto');
    expect(diagram.variables[0]!.changes).toHaveLength(1);
  });
});
