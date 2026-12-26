import { describe, expect, it } from 'vitest';
import { createDiagramFromTemplate, enumerateScenarios, readAssignments, renameVariable, replayScenario, scenarioTitle, validateDiagram, type Diagram, type WalkState } from '@/core/model';
import { ActivityArtifact as A } from './artifactTypes';
import { activityRules } from './rules';
import { loginAttemptsTemplate } from './templates/loginAttemptsTemplate';
import { createTemplateBuilder } from './templates/templateBuilder';
import { activityWalkthrough as walk } from './walkthrough';

const info = { id: 't', name: 'Contador', description: '', difficulty: 'básico' as const, learningGoals: [] };
const at = { x: 0, y: 0 };
const login = loginAttemptsTemplate.diagram;

/** Recorre siguiendo lo sugerido; en las demás decisiones toma la guarda de `answers` que toque. */
function run(diagram: Diagram, answers: string[] = []): WalkState {
  const pending = [...answers];
  let state = walk.start(diagram);
  for (let count = 0; count < 5000; count += 1) {
    if (state.status === 'running') state = walk.step(diagram, state);
    else if (state.status === 'choice' && state.choice!.suggested) state = walk.step(diagram, state, state.choice!.suggested.edgeId);
    else if (state.status === 'choice' && pending.length > 0) {
      const answer = pending.shift();
      state = walk.step(diagram, state, diagram.edges.find((edge) => edge.sourceId === state.choice!.nodeId && edge.guard === answer)!.id);
    } else break;
  }
  return state;
}

/** Inicio → fusión → acción que asigna → decisión: [continueIf] vuelve a la fusión, [endIf] termina. */
function loop(assignment: string, continueIf: string, endIf: string): Diagram {
  const b = createTemplateBuilder();
  b.variable('n', 'number', 0);
  const start = b.node(A.initialNode, '', at);
  const merge = b.node(A.merge, '', at);
  const act = b.node(A.action, 'Contar', at, undefined, { assignments: assignment });
  const decide = b.node(A.decision, '¿Sigue?', at);
  const end = b.node(A.activityFinal, '', at);
  b.flow(start, merge);
  b.flow(merge, act);
  b.flow(act, decide);
  b.flow(decide, merge, continueIf);
  b.flow(decide, end, endIf);
  return b.build(info).diagram;
}

describe('recorrido con variables', () => {
  it('Dados tres fallos, Entonces el contador llega al máximo y la cuenta se bloquea', () => {
    const state = run(login, ['no', 'no', 'no']);
    expect(state.outcome?.label).toBe('cuenta bloqueada');
    expect(state.variables).toEqual({ intentos: 3, maximo: 3 });
    const texts = state.log.map((item) => item.text);
    expect(texts).toContain('[no] se ejecuta «Contar el intento fallido»: intentos pasa de 0 a 1.');
    expect(texts).toContain('Decisión «¿Quedan intentos?»: sigue por [else]. intentos vale 3 y máximo vale 3.');
  });

  it('Dado un fallo y luego un acierto, Entonces la sesión se abre con un intento contado', () => {
    const state = run(login, ['no', 'sí']);
    expect(state.outcome?.label).toBe('sesión abierta');
    expect(state.variables.intentos).toBe(1);
  });

  it('Dado un paso que asigna, Entonces el estado anterior conserva sus valores, para volver atrás', () => {
    const counter = loop('n = n + 1', 'n < 3', 'else');
    const before = walk.step(counter, walk.start(counter));
    const after = walk.step(counter, before);
    expect([before.variables.n, after.variables.n]).toEqual([0, 1]);
  });

  it('Dada una salida que las variables no indican, Entonces se permite pero queda avisado', () => {
    const untilChoice = (from: WalkState) => {
      let state = from;
      while (state.status === 'running') state = walk.step(login, state);
      return state;
    };
    const credentials = untilChoice(walk.start(login));
    const paused = untilChoice(walk.step(login, credentials, credentials.choice!.options[1]!.edgeId));
    const block = paused.choice!.options.find((option) => option.label.startsWith('[else]'))!;
    expect(walk.step(login, paused, block.edgeId).log.at(-2)).toMatchObject({ tone: 'warning', text: expect.stringContaining('las variables indicaban [intentos < máximo]') });
  });

  it('Dado un bucle donde nada cambia, Entonces se detiene y dice que nunca termina', () => {
    const state = run(loop('n = 1', 'n < 3', 'else'));
    expect(state.status).toBe('stuck');
    expect(state.log.at(-1)!.text).toMatch(/nunca termina/);
  });

  it('Dado un contador que se aleja, Entonces se detiene al llegar al tope de vueltas', () => {
    const state = run(loop('n = n - 1', 'n < 3', 'else'));
    expect(state.status).toBe('stuck');
    expect(state.log.at(-1)!.text).toMatch(/200 vueltas/);
  });

  it('Dada una decisión donde no se cumple nada, Entonces el recorrido se traba y lo explica', () => {
    const state = run(loop('n = n + 1', 'n > 5', 'n < 0'));
    expect(state).toMatchObject({ status: 'stuck' });
    expect(state.log.at(-1)!.text).toMatch(/no se cumple ninguna salida\. n vale 1\./);
  });

  it('Dadas dos guardas que se cumplen a la vez, Entonces avisa y ofrece solo esas', () => {
    const state = run(loop('n = n + 1', 'n > 0', 'n < 5'));
    expect(state.status).toBe('choice');
    expect(state.choice).toMatchObject({ suggested: null, options: [expect.anything(), expect.anything()] });
    expect(state.log.at(-1)!.text).toMatch(/2 salidas a la vez/);
  });
});

describe('escenarios con variables', () => {
  it('Dados 3 intentos, Entonces hay un camino por cada intento en que se acierta y uno que bloquea', () => {
    const { scenarios, truncated } = enumerateScenarios(walk, login, () => null);
    expect(scenarios.map((scenario) => scenario.final.outcome?.label)).toEqual(['sesión abierta', 'sesión abierta', 'sesión abierta', 'cuenta bloqueada']);
    expect(scenarioTitle(login, scenarios[1]!.choices)).toBe('no → intentos < máximo → sí');
    expect(truncated).toBe(false);
    for (const scenario of scenarios) expect(replayScenario(walk, login, scenario.choices, () => null).valid).toBe(true);
  });

  it('Dada una variable que no decide nada, Entonces un bucle da una sola vuelta, como sin ella', () => {
    const diagram = loop('n = n + 1', 'otra vez', 'listo');
    expect(enumerateScenarios(walk, diagram, () => null).scenarios.map((scenario) => scenarioTitle(diagram, scenario.choices))).toEqual(['otra vez → listo', 'listo']);
  });

  it('Dado un bucle sin fin, Entonces sale como un camino que se traba', () => {
    const { scenarios } = enumerateScenarios(walk, loop('n = 1', 'n < 3', 'else'), () => null);
    expect(scenarios.map((scenario) => scenario.final.status)).toEqual(['stuck']);
  });
});

describe('variables en el diagrama', () => {
  it('El ejemplo no tiene problemas y sus variables pasan al diagrama creado', () => {
    const diagram = createDiagramFromTemplate(loginAttemptsTemplate);
    expect(validateDiagram(diagram, activityRules)).toEqual([]);
    expect(diagram.variables.map((variable) => variable.name)).toEqual(['intentos', 'máximo']);
  });

  it('Renombrar una variable cambia sus usos en asignaciones y guardas', () => {
    const renamed = renameVariable(login, 'intentos', 'fallos');
    expect(renamed.nodes.map(readAssignments).filter(Boolean)).toEqual(['fallos = fallos + 1']);
    expect(renamed.edges.map((edge) => edge.guard).filter(Boolean)).toContain('fallos < máximo');
    expect(run(renamed, ['no', 'no', 'no']).outcome?.label).toBe('cuenta bloqueada');
  });

  it('Lo que no se puede calcular sale en Problemas', () => {
    const broken = { ...login, variables: login.variables.filter((variable) => variable.name !== 'intentos') };
    expect(validateDiagram(broken, activityRules).map((issue) => issue.ruleId).sort()).toEqual(['activity.assignment-invalid', 'activity.guard-invalid']);
  });
});
