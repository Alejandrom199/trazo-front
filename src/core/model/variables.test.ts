import { describe, expect, it } from 'vitest';
import { parseDiagram } from '@/core/persistence/diagramFormat';
import { diffDiagrams, diffSize } from './diagramDiff';
import { createEmptyDiagram } from './factories';
import type { DiagramEdge, DiagramNode, DiagramVariable } from './diagram';
import { removeVariable } from './variableUses';
import { decideByVariables, decidingVariable, linkDecision, readCase, readGuard, writeCase, type DecisionLink } from './decisionLinks';
import { describeEffect, effectsAt, inputToValue, runChanges, valueToInput, type ChangeEffect, type VariableChange } from './variableChanges';
import { renameVariable, variableElements } from './variableUses';
import { addVariable, updateVariable, valuesOver, variableNameProblem } from './variables';

const variables: DiagramVariable[] = [
  { name: 'intentos', type: 'number', initial: 0, changes: [] },
  { name: 'aprobado', type: 'boolean', initial: null, changes: [] },
  { name: 'rol', type: 'text', initial: 'socio', changes: [] },
];
const [intentos, aprobado, rol] = variables as [DiagramVariable, DiagramVariable, DiagramVariable];
const exits = (...guards: string[]) => guards.map((guard, index) => ({ edgeId: `e${index}`, guard }));
const onNode = (nodeId: string, then: ChangeEffect): VariableChange => ({ when: { on: 'node', nodeId }, then });
const everything = () => true;

describe('variables del diagrama', () => {
  it('Un nombre inválido, reservado o repetido se explica', () => {
    expect(variableNameProblem('total_2', variables)).toBeNull();
    expect(variableNameProblem('mi total', variables)).toMatch(/sin espacios/);
    expect(variableNameProblem('y', variables)).toMatch(/palabra de las expresiones/);
    expect(variableNameProblem('Intentos', variables)).toMatch(/Ya hay/);
  });

  it('Al cambiar de tipo, el valor inicial y los cambios que ya no valen vuelven a los básicos del tipo nuevo', () => {
    const changing = [{ ...rol, changes: [onNode('a', { do: 'set', value: '"admin"' }), onNode('b', { do: 'reset' })] }];
    const diagram = updateVariable({ ...createEmptyDiagram({ diagramType: 'activity', name: 'x' }), variables: changing }, 'rol', { type: 'number' });
    expect(diagram.variables[0]).toEqual({ name: 'rol', type: 'number', initial: 0, changes: [onNode('a', { do: 'add', value: '1' }), onNode('b', { do: 'reset' })] });
  });

  it('Dice por qué valores pasó, sin repetir los que no cambiaron', () => {
    expect(valuesOver([{ intentos: 0 }, { intentos: 0 }, { intentos: 1 }, { intentos: 0 }], 'Intentos')).toEqual([0, 1, 0]);
  });
});

describe('cuándo cambia una variable', () => {
  it.each<[string, DiagramVariable, ChangeEffect, unknown, unknown]>([
    ['suma', intentos, { do: 'add', value: '2' }, 1, 3],
    ['resta', intentos, { do: 'subtract', value: '2' }, 1, -1],
    ['pasa a valer un cálculo', intentos, { do: 'set', value: 'intentos * 10' }, 2, 20],
    ['cambia entre sí y no', aprobado, { do: 'toggle' }, true, false],
    ['vuelve a su valor inicial', rol, { do: 'reset' }, 'admin', 'socio'],
    ['vuelve a no tener valor', aprobado, { do: 'reset' }, true, null],
  ])('Una variable %s', (_case, variable, effect, before, after) => {
    const key = variable.name;
    const run = runChanges([{ ...variable, changes: [onNode('a', effect)] }], everything, { [key]: before as never });
    expect(run).toMatchObject({ values: { [key]: after }, problems: [], applied: [`${key}:0`] });
  });

  it('Los cambios de un mismo momento van en el orden de la lista y el que falla deja la variable como estaba', () => {
    const run = runChanges([
      { ...intentos, changes: [onNode('a', { do: 'add', value: '1' }), onNode('a', { do: 'set', value: 'intentos * 10' })] },
      { ...rol, changes: [onNode('a', { do: 'set', value: '5' })] },
    ], everything, { intentos: 0, rol: 'socio' });
    expect(run.values).toEqual({ intentos: 10, rol: 'socio' });
    expect(run.changes).toEqual(['intentos pasa de 0 a 1', 'intentos pasa de 1 a 10']);
    expect(run.problems).toEqual(['no se pudo hacer «rol pasa a valer 5»: «rol» es un texto y recibiría un número.']);
    expect(run.applied).toEqual(['intentos:0', 'intentos:1']);
  });

  it('Solo se hacen los cambios de lo que acaba de pasar', () => {
    const counter = [{ ...intentos, changes: [onNode('a', { do: 'add', value: '1' }), { when: { on: 'edge', edgeId: 'a' }, then: { do: 'add', value: '5' } } as VariableChange] }];
    expect(runChanges(counter, (when) => when.on === 'node' && when.nodeId === 'a', { intentos: 0 }).values).toEqual({ intentos: 1 });
  });

  it('Un texto se escribe sin comillas y se guarda como expresión', () => {
    expect(inputToValue('en revisión', 'text', variables)).toBe('"en revisión"');
    expect(valueToInput('"en revisión"')).toBe('en revisión');
    // El nombre de otra variable de texto es esa variable, no la palabra.
    expect(inputToValue('rol', 'text', variables)).toBe('rol');
    expect(inputToValue('2,5', 'number', variables)).toBe('2.5');
  });

  it('Junto a una figura se lee qué cambia y cuándo', () => {
    const counter = [{ ...intentos, changes: [onNode('a', { do: 'add', value: '1' }), { when: { on: 'outcome', nodeId: 'a', outcome: 'rechazado' }, then: { do: 'reset' } } as VariableChange] }];
    expect(effectsAt(counter, 'a')).toEqual(['intentos suma 1', 'si termina en «rechazado», intentos vuelve a su valor inicial']);
    expect(describeEffect('aprobado', { do: 'toggle' })).toBe('aprobado cambia entre sí y no');
  });
});

describe('enlazar una decisión', () => {
  const diagram = (guards: (string | null)[], link?: DecisionLink) => ({
    ...createEmptyDiagram({ diagramType: 'activity', name: 'x' }),
    variables,
    nodes: [{ id: 'd', artifactType: 'decision', label: 'd', props: link === undefined ? {} : { decidesBy: link } } as unknown as DiagramNode],
    edges: guards.map((guard, index) => ({ id: `e${index}`, artifactType: 'flujo', sourceId: 'd', targetId: 'x', guard }) as unknown as DiagramEdge),
  });
  const guardsAfter = (guards: (string | null)[], name: string | null) => linkDecision(diagram(guards), 'd', name, ['flujo']).edges.map((edge) => edge.guard);

  it.each<[string, string | null, (string | null)[], (string | null)[]]>([
    ['de sí o no, sus dos caminos se arman solos', 'aprobado', [null, null], ['sí', 'no']],
    ['de sí o no, se respeta el que ya estaba escrito', 'aprobado', ['no', null], ['no', 'sí']],
    ['un número, propone una comparación y el resto', 'intentos', [null, null], ['intentos > 0', 'else']],
    ['ya estaba escrito, no se toca', 'intentos', ['intentos < 3', 'else'], ['intentos < 3', 'else']],
    ['es de texto, lo que decían sus salidas pasa a ser el valor que tiene que tener', 'rol', ['aprobado del todo', 'else'], ['rol = "aprobado del todo"', 'else']],
    ['se elige «elijo yo», no se toca', null, ['intentos < 3', null], ['intentos < 3', null]],
  ])('Si %s', (_case, name, before, after) => {
    expect(guardsAfter(before, name)).toEqual(after);
  });

  it('La línea que une una nota no es una salida', () => {
    const withNote = diagram([null, null]);
    withNote.edges[0]!.artifactType = 'nota';
    expect(linkDecision(withNote, 'd', 'intentos', ['flujo']).edges.map((edge) => edge.guard)).toEqual([null, 'intentos > 0']);
  });

  it('Decide según la enlazada; sin enlace, según la que nombran sus salidas; con «elijo yo», según ninguna', () => {
    const node = (link?: DecisionLink) => diagram(['intentos < 3', 'else'], link);
    expect([undefined, 'rol', null].map((link) => decidingVariable(node(link), node(link).nodes[0]!))).toEqual(['intentos', 'rol', null]);
  });

  it.each<[string, DiagramVariable, unknown]>([
    ['intentos >= 3', intentos, { kind: 'compare', operator: '>=', value: '3' }],
    ['rol = "admin"', rol, { kind: 'compare', operator: '=', value: '"admin"' }],
    ['sí', aprobado, { kind: 'compare', operator: '=', value: 'sí' }],
    ['no aprobado', aprobado, { kind: 'compare', operator: '=', value: 'no' }],
    ['else', intentos, { kind: 'else' }],
    ['intentos > 1 y aprobado', intentos, { kind: 'custom', text: 'intentos > 1 y aprobado' }],
  ])('[%s] se puede elegir de la lista', (guard, variable, item) => {
    const read = readCase(guard, variable);
    expect(read).toEqual(item);
    expect(readCase(writeCase(read, variable), variable)).toEqual(item);
  });

  it('Renombrar una variable cambia sus enlaces, sus casos y los cálculos de las demás', () => {
    const start = diagram(['intentos < 3', 'intentos agotados'], 'intentos');
    start.variables = [intentos, { name: 'doble', type: 'number', initial: 0, changes: [onNode('d', { do: 'set', value: 'intentos * 2' })] }];
    const renamed = renameVariable(start, 'intentos', 'fallos');
    expect(renamed.nodes[0]!.props.decidesBy).toBe('fallos');
    expect(renamed.edges.map((edge) => edge.guard)).toEqual(['fallos < 3', 'intentos agotados']);
    expect(renamed.variables[1]!.changes[0]!.then).toEqual({ do: 'set', value: 'fallos * 2' });
  });

  it('Señala lo que la cambia y lo que decide con ella', () => {
    const start = diagram(['intentos < 3', 'else']);
    start.variables = [{ ...intentos, changes: [onNode('a', { do: 'reset' }), { when: { on: 'edge', edgeId: 'z' }, then: { do: 'reset' } }] }];
    expect(variableElements(start, 'intentos')).toEqual({ nodeIds: ['a', 'd'], edgeIds: ['z', 'e0'] });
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

  it('Con la decisión enlazada a una de sí o no, [sí] y [no] son su valor; con «elijo yo», ninguna se calcula', () => {
    expect(readGuard('sí', variables, 'aprobado').kind).toBe('condition');
    expect(readGuard('sí', variables, 'intentos').kind).toBe('text');
    expect(readGuard('intentos < 3', variables, null).kind).toBe('text');
    expect(decideByVariables(exits('sí', 'no'), variables, { aprobado: false }, 'aprobado')).toMatchObject({ kind: 'one', edgeId: 'e1' });
    expect(decideByVariables(exits('intentos < 3', 'else'), variables, { intentos: 0 }, null)).toBeNull();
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
    const raw = { ...diagram, variables: [variables[0], variables[0], { name: 'mi total', type: 'number' }, { name: 'z', type: 'fecha' }, { name: 'w', type: 'number', initial: 'tres', changes: [onNode('a', { do: 'reset' }), { when: { on: 'node' }, then: { do: 'reset' } }, { when: { on: 'node', nodeId: 'a' }, then: { do: 'add' } }, 7] }, null] };
    expect(parseDiagram(raw)).toMatchObject({ ok: true, diagram: { variables: [variables[0], { name: 'w', type: 'number', initial: null, changes: [onNode('a', { do: 'reset' })] }] } });
  });

  it('Agregar, quitar o cambiar una cuenta como un cambio entre versiones', () => {
    expect(addVariable(diagram).variables.at(-1)).toEqual({ name: 'variable4', type: 'number', initial: 0, changes: [] });
    expect(diffSize(diffDiagrams(diagram, removeVariable(diagram, 'rol')))).toBe(1);
  });
});
