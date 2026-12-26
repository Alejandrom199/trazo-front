import { describe, expect, it } from 'vitest';
import { parseDiagram } from '@/core/persistence/diagramFormat';
import type { DiagramVariable } from './diagram';
import { diffDiagrams, diffSize } from './diagramDiff';
import { createEmptyDiagram } from './factories';
import { addVariable, decideByVariables, readGuard, removeVariable, runAssignments, updateVariable, variableNameProblem } from './variables';

const variables: DiagramVariable[] = [
  { name: 'intentos', type: 'number', initial: 0 },
  { name: 'aprobado', type: 'boolean', initial: null },
  { name: 'rol', type: 'text', initial: 'socio' },
];
const exits = (...guards: string[]) => guards.map((guard, index) => ({ edgeId: `e${index}`, guard }));

describe('variables del diagrama', () => {
  it('Un nombre inválido, reservado o repetido se explica', () => {
    expect(variableNameProblem('total_2', variables)).toBeNull();
    expect(variableNameProblem('mi total', variables)).toMatch(/sin espacios/);
    expect(variableNameProblem('y', variables)).toMatch(/palabra de las expresiones/);
    expect(variableNameProblem('Intentos', variables)).toMatch(/Ya hay/);
  });

  it('Al cambiar de tipo, el valor inicial vuelve al básico del tipo nuevo', () => {
    const diagram = updateVariable({ ...createEmptyDiagram({ diagramType: 'activity', name: 'x' }), variables }, 'rol', { type: 'number' });
    expect(diagram.variables[2]).toEqual({ name: 'rol', type: 'number', initial: 0 });
  });

  it('Las asignaciones se hacen en orden y la que falla conserva el valor anterior', () => {
    const run = runAssignments('intentos = intentos + 1\nintentos = intentos * 10\nrol = 5', variables, { intentos: 0, aprobado: null, rol: 'socio' });
    expect(run.values).toEqual({ intentos: 10, aprobado: null, rol: 'socio' });
    expect(run.changes).toEqual(['intentos pasa de 0 a 1', 'intentos pasa de 1 a 10']);
    expect(run.problems).toEqual(['no se pudo hacer «rol = 5»: «rol» es un texto y se le asigna un número.']);
  });
});

describe('guardas', () => {
  it.each([
    ['pago aprobado', 'text'],
    ['disponible', 'text'],
    ['sí', 'text'],
    ['else', 'text'],
    ['aprobado', 'condition'],
    ['no aprobado', 'condition'],
    ['intentos < 3', 'condition'],
    ['intentos', 'invalid'],
    ['intentos <', 'invalid'],
    ['intentos < tope', 'invalid'],
    ['rol = admin', 'invalid'],
  ])('[%s] se lee como %s', (guard, kind) => {
    expect(readGuard(guard, variables).kind).toBe(kind);
  });

  it('Sin variables declaradas, toda guarda es texto', () => {
    expect(readGuard('intentos < 3', []).kind).toBe('text');
  });

  it('Una decisión distingue si se cumple una salida, varias, ninguna o no se sabe', () => {
    const at = (intentos: number) => ({ intentos, aprobado: null, rol: 'socio' });
    expect(decideByVariables(exits('sí', 'no'), variables, at(0))).toBeNull();
    expect(decideByVariables(exits('intentos < 3', 'else'), variables, at(2))).toEqual({ kind: 'one', edgeId: 'e0', reason: 'intentos vale 2.' });
    expect(decideByVariables(exits('intentos < 3', 'else'), variables, at(3))).toMatchObject({ kind: 'one', edgeId: 'e1' });
    expect(decideByVariables(exits('intentos < 3', 'intentos < 5'), variables, at(1))).toMatchObject({ kind: 'several', edgeIds: ['e0', 'e1'] });
    expect(decideByVariables(exits('intentos < 3', 'intentos > 3'), variables, at(3))).toMatchObject({ kind: 'none' });
    expect(decideByVariables(exits('intentos < 3', 'el usuario cancela'), variables, at(1))).toEqual({ kind: 'open', problems: [] });
    expect(decideByVariables(exits('aprobado', 'else'), variables, at(1))).toMatchObject({ kind: 'open', problems: [expect.stringContaining('todavía no tiene valor')] });
  });
});

describe('variables guardadas', () => {
  const diagram = { ...createEmptyDiagram({ diagramType: 'activity', name: 'x' }), variables };

  it('Se conservan al guardar, y un diagrama anterior se abre sin ninguna', () => {
    expect(parseDiagram(JSON.parse(JSON.stringify(diagram)))).toEqual({ ok: true, diagram });
    const { variables: _none, ...old } = diagram;
    expect(parseDiagram({ ...old, schemaVersion: 5 })).toMatchObject({ ok: true, diagram: { variables: [] } });
  });

  it('Una mal formada se descarta sin impedir abrir el diagrama', () => {
    const raw = { ...diagram, variables: [variables[0], variables[0], { name: 'mi total', type: 'number' }, { name: 'z', type: 'fecha' }, { name: 'w', type: 'number', initial: 'tres' }, null] };
    expect(parseDiagram(raw)).toMatchObject({ ok: true, diagram: { variables: [variables[0], { name: 'w', type: 'number', initial: null }] } });
  });

  it('Agregar, quitar o cambiar una cuenta como un cambio entre versiones', () => {
    expect(addVariable(diagram).variables.at(-1)).toEqual({ name: 'variable4', type: 'number', initial: 0 });
    expect(diffSize(diffDiagrams(diagram, removeVariable(diagram, 'rol')))).toBe(1);
  });
});
