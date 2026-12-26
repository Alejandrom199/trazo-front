import { describe, expect, it } from 'vitest';
import { createDiagramFromTemplate, enumerateScenarios, laterScenarios, linkDecision, removeVariable, renameVariable, replayScenario, scenarioTitle, updateVariable, validateDiagram, type CallOutcomes, type ChangeEffect, type Diagram, type VariableChange, type WalkState } from '@/core/model';
import { ActivityArtifact as A, FLOW_EDGE_TYPES } from './artifactTypes';
import { narrateActivity } from './narrator';
import { activityRules } from './rules';
import { loginAttemptsTemplate } from './templates/loginAttemptsTemplate';
import { onlineOrderTemplate } from './templates/onlineOrderTemplate';
import { parallelOnboardingTemplate } from './templates/parallelOnboardingTemplate';
import { prepareShipmentTemplate } from './templates/prepareShipmentTemplate';
import { resilientFulfillmentTemplate } from './templates/resilientFulfillmentTemplate';
import { createTemplateBuilder } from './templates/templateBuilder';
import { activityWalkthrough as walk } from './walkthrough';

const info = { id: 't', name: 'Contador', description: '', difficulty: 'básico' as const, learningGoals: [] };
const at = { x: 0, y: 0 };
/** El ejemplo como lo deja quien quita la variable de «¿Credenciales válidas?» para responder en cada intento. */
const login = linkDecision(loginAttemptsTemplate.diagram, loginAttemptsTemplate.diagram.nodes.find((node) => node.label === '¿Credenciales válidas?')!.id, null, [...FLOW_EDGE_TYPES]);

/** Recorre siguiendo lo sugerido, sin entrar en subprocesos; en las demás decisiones toma la guarda de `answers` que toque. */
function run(diagram: Diagram, answers: string[] = [], from: WalkState = walk.start(diagram)): WalkState {
  const pending = [...answers];
  let state = from;
  for (let count = 0; count < 5000; count += 1) {
    if (state.status === 'running') state = walk.step(diagram, state);
    else if (state.status === 'call') state = walk.resumeCall!(diagram, state, 'skipped');
    else if (state.status === 'choice' && state.choice!.suggested) state = walk.step(diagram, state, state.choice!.suggested.edgeId);
    else if (state.status === 'choice' && pending.length > 0) {
      const answer = pending.shift();
      state = walk.step(diagram, state, diagram.edges.find((edge) => edge.sourceId === state.choice!.nodeId && edge.guard === answer)!.id);
    } else break;
  }
  return state;
}

const plus = (value: string): ChangeEffect => ({ do: 'add', value });
const becomes = (value: string): ChangeEffect => ({ do: 'set', value });

/** Inicio, fusión, acción por la que cambia «n» y decisión: [continueIf] vuelve a la fusión, [endIf] termina. */
function loop(effect: ChangeEffect, continueIf: string, endIf: string): Diagram {
  const b = createTemplateBuilder();
  b.variable('n', 'number', 0);
  const start = b.node(A.initialNode, '', at);
  const merge = b.node(A.merge, '', at);
  const act = b.node(A.action, 'Contar', at);
  const decide = b.node(A.decision, '¿Sigue?', at);
  const end = b.node(A.activityFinal, '', at);
  b.flow(start, merge);
  b.flow(merge, act);
  b.flow(act, decide);
  b.flow(decide, merge, continueIf);
  b.flow(decide, end, endIf);
  b.changes('n', [{ when: { on: 'node', nodeId: act }, then: effect }]);
  return b.build(info).diagram;
}

describe('recorrido con variables', () => {
  it('Dados tres fallos, Entonces el contador llega a 3 y la cuenta se bloquea', () => {
    const state = run(login, ['no', 'no', 'no']);
    expect(state.outcome?.label).toBe('cuenta bloqueada');
    // Bloqueada la cuenta, el contador queda listo para otra vuelta.
    expect(state.variables.intentos).toBe(0);
    const texts = state.log.map((item) => item.text);
    expect(texts).toContain('[no] llega a la decisión «¿Quedan intentos?»: intentos pasa de 0 a 1.');
    expect(texts).toContain('Decisión «¿Quedan intentos?»: sigue por [else]. intentos vale 3.');
  });

  it('Dado un fallo y luego un acierto, Entonces la sesión se abre y el contador vuelve a su valor inicial', () => {
    const state = run(login, ['no', 'sí']);
    expect(state.outcome?.label).toBe('sesión abierta');
    expect(state.variables.intentos).toBe(0);
    expect(state.log.map((item) => item.text)).toContain('[sí] se ejecuta «Abrir la sesión»: intentos pasa de 1 a 0.');
  });

  it('Dado un paso que cambia una variable, Entonces el estado anterior conserva sus valores, para volver atrás', () => {
    const counter = loop(plus('1'), 'n < 3', 'else');
    const before = walk.step(counter, walk.start(counter));
    const after = walk.step(counter, before);
    expect([before.variables.n, after.variables.n]).toEqual([0, 1]);
    // Y solo ese paso señala el cambio, no los que vienen después.
    expect([before, after, walk.step(counter, after, after.choice?.options[0]?.edgeId)].map((state) => state.appliedChanges)).toEqual([[], ['n:0'], []]);
  });

  it('Dada una salida que las variables descartan, Entonces se muestra pero no se puede tomar', () => {
    const untilChoice = (from: WalkState) => {
      let state = from;
      while (state.status === 'running') state = walk.step(login, state);
      return state;
    };
    const credentials = untilChoice(walk.start(login));
    const paused = untilChoice(walk.step(login, credentials, credentials.choice!.options[1]!.edgeId));
    expect(paused.choice!.options.map((option) => option.edgeId)).toEqual([paused.choice!.suggested!.edgeId]);
    const [block, ...others] = paused.choice!.unmet!;
    expect([block!.label.startsWith('[else]'), others]).toEqual([true, []]);
    expect(walk.step(login, paused, block!.edgeId)).toBe(paused);
  });

  it('Dado un bucle donde nada cambia, Entonces se detiene y dice que nunca termina', () => {
    const state = run(loop(becomes('1'), 'n < 3', 'else'));
    expect(state.status).toBe('stuck');
    expect(state.log.at(-1)!.text).toMatch(/nunca termina/);
  });

  it('Dado un contador que se aleja, Entonces se detiene al llegar al tope de vueltas', () => {
    const state = run(loop({ do: 'subtract', value: '1' }, 'n < 3', 'else'));
    expect(state.status).toBe('stuck');
    expect(state.log.at(-1)!.text).toMatch(/200 vueltas/);
  });

  it('Dada una decisión donde no se cumple nada, Entonces el recorrido se traba y lo explica', () => {
    const state = run(loop(plus('1'), 'n > 5', 'n < 0'));
    expect(state).toMatchObject({ status: 'stuck' });
    expect(state.log.at(-1)!.text).toMatch(/no se cumple ninguna salida\. n vale 1\./);
  });

  it('Dadas dos guardas que se cumplen a la vez, Entonces avisa y ofrece solo esas', () => {
    const state = run(loop(plus('1'), 'n > 0', 'n < 5'));
    expect(state.status).toBe('choice');
    expect(state.choice).toMatchObject({ suggested: null, options: [expect.anything(), expect.anything()] });
    expect(state.log.at(-1)!.text).toMatch(/2 salidas a la vez/);
  });
});

describe('cuándo se hace cada cambio', () => {
  /** Inicio, llamada a un subproceso y decisión enlazada a «aprobado». */
  function withCall(changes: (ids: { call: string; decide: string; intoDecision: string; toYes: string }) => VariableChange[]): Diagram {
    const b = createTemplateBuilder();
    b.variable('aprobado', 'boolean', false);
    const start = b.node(A.initialNode, '', at);
    const call = b.node(A.callBehavior, 'Evaluar', at, undefined, { linkedDiagramId: 'sub' });
    const decide = b.node(A.decision, '¿Aprobado?', at);
    const yes = b.node(A.activityFinal, 'entregado', at);
    const no = b.node(A.activityFinal, 'devuelto', at);
    b.flow(start, call);
    const intoDecision = b.flow(call, decide);
    const toYes = b.flow(decide, yes);
    b.flow(decide, no);
    b.decide(decide, 'aprobado');
    b.changes('aprobado', changes({ call, decide, intoDecision, toYes }));
    return b.build(info).diagram;
  }
  const finish = (diagram: Diagram, outcome: string) => {
    let state = walk.step(diagram, walk.step(diagram, walk.start(diagram)));
    expect(state.status).toBe('call');
    state = walk.resumeCall!(diagram, state, 'returned', { outcome: { label: outcome, from: 'final', diagramName: 'Evaluación' }, facts: [] });
    while (state.status === 'running' || (state.status === 'choice' && state.choice!.suggested)) state = walk.step(diagram, state, state.choice?.suggested?.edgeId);
    return state;
  };

  it.each([['Aprobado', 'entregado'], ['Rechazado', 'devuelto']])('Dado que el subproceso termina en «%s», Entonces la decisión enlazada sigue hacia «%s»', (outcome, end) => {
    const diagram = withCall(({ call }) => [{ when: { on: 'outcome', nodeId: call, outcome: 'aprobado' }, then: { do: 'set', value: 'sí' } }]);
    expect(finish(diagram, outcome).outcome?.label).toBe(end);
  });

  it('Dado un cambio al pasar por la propia decisión, Entonces se hace antes de decidir', () => {
    const diagram = withCall(({ decide }) => [{ when: { on: 'node', nodeId: decide }, then: { do: 'toggle' } }]);
    expect(finish(diagram, 'x').outcome?.label).toBe('entregado');
  });

  it('Dados cambios al llegar a un final, Entonces también se hacen y se cuentan', () => {
    const diagram = withCall(({ decide, toYes }) => [{ when: { on: 'node', nodeId: decide }, then: { do: 'toggle' } }, { when: { on: 'edge', edgeId: toYes }, then: { do: 'reset' } }]);
    const state = finish(diagram, 'x');
    expect(state.variables.aprobado).toBe(false);
    expect(state.log.map((item) => item.text)).toContain('Cambian las variables: aprobado pasa de sí a no.');
  });
});

describe('otra vuelta', () => {
  const order = onlineOrderTemplate.diagram;
  const visited = (state: WalkState, label: string) => state.visitedNodeIds.includes(order.nodes.find((node) => node.label === label)!.id);

  it('Dado un stock de 2, Entonces cada pedido lo baja y el tercero se queda sin stock', () => {
    const first = run(order);
    const second = run(order, [], walk.again!(order, first));
    const third = run(order, [], walk.again!(order, second));
    expect([first, second, third].map((state) => [state.round, state.status, state.variables.stock])).toEqual([[1, 'finished', 1], [2, 'finished', 0], [3, 'finished', 0]]);
    expect([first, second, third].map((state) => visited(state, 'Ver aviso de falta de stock'))).toEqual([false, false, true]);
    // Reiniciar vuelve al valor inicial.
    expect(walk.start(order).variables.stock).toBe(2);
  });

  it('Dado lo decidido en una vuelta, Entonces la siguiente empieza sin ello y dice con cuánto empieza', () => {
    const first = run(order);
    expect(first.facts).not.toEqual([]);
    const next = walk.again!(order, first);
    expect(next).toMatchObject({ status: 'running', facts: [], choices: [], computedTurns: [], outcome: null });
    expect(next.log.map((entry) => entry.text)).toEqual(['Empieza la vuelta 2 de «Pedido en línea»: stock vale 1, pagoAprobado vale sí.']);
  });

  it('Dado un recorrido sin terminar, Entonces no hay otra vuelta', () => {
    const state = walk.start(order);
    expect(walk.again!(order, state)).toBe(state);
  });

  it('Dado un saldo que no alcanza, Entonces lo reservado vuelve al inventario; si alcanza, no', () => {
    const { diagram } = resilientFulfillmentTemplate;
    expect(run(updateVariable(diagram, 'saldo', { initial: 49 }))).toMatchObject({ status: 'finished', variables: { inventario: 10, saldo: 49 } });
    expect(run(diagram)).toMatchObject({ status: 'finished', variables: { inventario: 9, saldo: 50 } });
  });

  it('Dada la cuenta bloqueada, Entonces en la otra vuelta, recuperada la clave, se abre la sesión', () => {
    const { diagram } = loginAttemptsTemplate;
    const first = run(diagram);
    const second = run(diagram, [], walk.again!(diagram, first));
    expect([first, second].map((state) => state.outcome?.label)).toEqual(['cuenta bloqueada', 'sesión abierta']);
  });
});

describe('escenarios con variables', () => {
  it('Dados 3 intentos, Entonces hay un camino por cada intento en que se acierta y uno que bloquea', () => {
    const { scenarios, truncated } = enumerateScenarios(walk, login, () => null);
    expect(scenarios.map((scenario) => scenario.final.outcome?.label)).toEqual(['sesión abierta', 'sesión abierta', 'sesión abierta', 'cuenta bloqueada']);
    expect(scenarioTitle(login, scenarios[1]!.choices)).toBe('no, intentos < 3, sí');
    expect(truncated).toBe(false);
    for (const scenario of scenarios) expect(replayScenario(walk, login, scenario.choices, () => null).valid).toBe(true);
  });

  it('Dada una variable que no decide nada, Entonces un bucle da una sola vuelta, como sin ella', () => {
    const diagram = loop(plus('1'), 'otra vez', 'listo');
    expect(enumerateScenarios(walk, diagram, () => null).scenarios.map((scenario) => scenarioTitle(diagram, scenario.choices))).toEqual(['otra vez, listo', 'listo']);
  });

  it('Dado un bucle sin fin, Entonces sale como un camino que se traba', () => {
    const { scenarios } = enumerateScenarios(walk, loop(becomes('1'), 'n < 3', 'else'), () => null);
    expect(scenarios.map((scenario) => scenario.final.status)).toEqual(['stuck']);
  });
});

describe('caminos que aparecen al dar otra vuelta', () => {
  const order = onlineOrderTemplate.diagram;
  const paymentEnds: CallOutcomes = () => ({ diagramName: 'Procesar pago', outcomes: ['pago aprobado', 'pago rechazado'] });
  const firstRound = (diagram: Diagram) => enumerateScenarios(walk, diagram, paymentEnds);
  const later = (diagram: Diagram) => laterScenarios(walk, diagram, paymentEnds, firstRound(diagram).scenarios);

  it('Dado un stock de 2, Entonces «sin stock» sale una vez, en la vuelta 3, y los de la primera no cambian', () => {
    const { scenarios, truncated } = later(order);
    expect(scenarios.map((scenario) => [scenario.start.round, scenario.start.variables, scenarioTitle(order, scenario.choices)])).toEqual([[3, { stock: 0, pagoaprobado: true }, 'stock = 0']]);
    expect(truncated).toBe(false);
    const first = firstRound(order);
    expect(first.scenarios.map((scenario) => scenarioTitle(order, scenario.choices))).toEqual(['stock > 0, pago aprobado, sí', 'stock > 0, pago rechazado, no']);
    expect(first.branches.map((branch) => branch.label)).not.toContainEqual(expect.stringContaining('stock = 0'));
  });

  it('Dado ese camino, Entonces se recorre desde su vuelta sin contradecir las variables', () => {
    const [scenario] = later(order).scenarios;
    const { states, valid } = replayScenario(walk, order, scenario!.choices, paymentEnds, scenario!.start);
    expect(valid).toBe(true);
    expect(states.at(-1)!.round).toBe(3);
    expect(states.at(-1)!.log.some((entry) => entry.tone === 'warning')).toBe(false);
  });

  it('Dado un caso guardado que contradice las variables, Entonces ya no se puede repetir', () => {
    const [first] = firstRound(order).scenarios;
    const [soldOut] = later(order).scenarios;
    expect(replayScenario(walk, order, first!.choices, paymentEnds).valid).toBe(true);
    expect(replayScenario(walk, order, soldOut!.choices, paymentEnds).valid).toBe(false);
    expect(replayScenario(walk, order, first!.choices, paymentEnds, soldOut!.start).valid).toBe(false);
  });

  it('Dadas variables que vuelven a su valor o que no deciden nada, Entonces no aparece ninguno', () => {
    for (const diagram of [login, parallelOnboardingTemplate.diagram, prepareShipmentTemplate.diagram]) expect(later(diagram)).toEqual({ scenarios: [], truncated: false });
  });

  it('Dado un stock que tarda demasiado en agotarse, Entonces avisa de que no se probaron todas las vueltas', () => {
    expect(later(updateVariable(order, 'stock', { initial: 500 }))).toEqual({ scenarios: [], truncated: true });
  });
});

describe('variables en el diagrama', () => {
  it.each([onlineOrderTemplate, resilientFulfillmentTemplate])('$name no tiene problemas con sus variables', (template) => {
    expect(validateDiagram(template.diagram, activityRules).filter((issue) => issue.severity !== 'info')).toEqual([]);
  });

  it('El ejemplo no tiene problemas y sus variables pasan al diagrama creado', () => {
    const diagram = createDiagramFromTemplate(loginAttemptsTemplate);
    expect(validateDiagram(diagram, activityRules)).toEqual([]);
    expect(diagram.variables.map((variable) => variable.name)).toEqual(['intentos', 'credencialesValidas']);
    // Los cambios señalan a las figuras y flechas del diagrama creado, no a las de la plantilla.
    const [failed, opened] = diagram.variables[0]!.changes.map((change) => change.when);
    expect(diagram.edges.find((edge) => failed!.on === 'edge' && edge.id === failed!.edgeId)?.guard).toBe('no');
    expect(diagram.nodes.find((node) => opened!.on === 'node' && node.id === opened!.nodeId)?.label).toBe('Abrir la sesión');
  });

  it('Renombrar una variable cambia sus usos y el recorrido da lo mismo', () => {
    const renamed = renameVariable(login, 'intentos', 'fallos');
    expect(renamed.edges.map((edge) => edge.guard).filter(Boolean)).toContain('fallos < 3');
    expect(run(renamed, ['no', 'no', 'no']).outcome?.label).toBe('cuenta bloqueada');
  });

  it.each([loginAttemptsTemplate, onlineOrderTemplate, resilientFulfillmentTemplate])('Quitar las variables de «$name» deja sus decisiones a mano, sin avisos y con todos sus caminos', ({ diagram }) => {
    const bare = diagram.variables.reduce((current, { name }) => removeVariable(current, name), diagram);
    expect(validateDiagram(bare, activityRules)).toEqual([]);
    let state = walk.start(bare);
    while (state.status === 'running') state = walk.step(bare, state);
    expect(state.choice).toMatchObject({ suggested: null, options: [expect.anything(), expect.anything()] });
    expect(state.choice!.unmet).toBeUndefined();
  });

  it('Quitar una de dos solo suelta las decisiones que la usaban', () => {
    const { diagram } = onlineOrderTemplate;
    const linkOf = (label: string, from: Diagram) => from.nodes.find((node) => node.label === label)!.props.decidesBy;
    const without = removeVariable(diagram, 'pagoAprobado');
    expect([linkOf('¿Hay stock?', without), linkOf('¿Pago aprobado?', without)]).toEqual(['stock', null]);
    expect(validateDiagram(without, activityRules)).toEqual([]);
  });

  const problems = (diagram: Diagram) => validateDiagram(diagram, activityRules).map((issue) => issue.ruleId);

  it('Borrar la figura o la flecha que provocaba un cambio sale en Problemas', () => {
    const [failed] = login.variables[0]!.changes;
    const broken = { ...login, edges: login.edges.map((edge) => (failed!.when.on === 'edge' && edge.id === failed!.when.edgeId ? { ...edge, id: 'otra' } : edge)) };
    const issues = validateDiagram(broken, activityRules);
    expect(issues.map((issue) => issue.ruleId)).toEqual(['activity.variable-change-invalid']);
    expect(issues[0]!.message).toBe('«intentos suma 1»: ya no existe el camino que lo provocaba.');
  });

  it('Un cambio que no se puede calcular y una decisión enlazada a medias salen en Problemas', () => {
    expect(problems(loop(plus('"uno"'), 'n < 3', 'else'))).toEqual(['activity.variable-change-invalid']);
    const linked = (name: string, other: string) => {
      const diagram = loop(plus('1'), 'n < 3', other);
      return { ...diagram, nodes: diagram.nodes.map((node) => (node.artifactType === A.decision ? { ...node, props: { ...node.props, decidesBy: name } } : node)) };
    };
    expect(problems(linked('n', 'else'))).toEqual([]);
    expect(problems(linked('n', 'se cansó'))).toEqual(['activity.decision-link-incomplete']);
    expect(problems(linked('fantasma', 'else'))).toEqual(['activity.decision-link-incomplete']);
  });

  it('La narración cuenta cada cambio donde ocurre', () => {
    const text = narrateActivity(login).map((line) => line.text).join('\n');
    expect(text).toContain('Si [no] (intentos suma 1):');
    expect(text).toContain('Se ejecuta «Abrir la sesión» (intentos vuelve a su valor inicial).');
  });
});
