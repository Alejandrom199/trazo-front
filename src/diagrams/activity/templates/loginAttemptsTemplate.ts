import { ActivityArtifact as A } from '../artifactTypes';
import { createTemplateBuilder } from './templateBuilder';

/** Variables: un contador que sube al salir por «no» y una decisión enlazada a él. */
function buildLoginAttemptsTemplate() {
  const t = createTemplateBuilder();
  t.variable('intentos', 'number', 0);

  const start = t.node(A.initialNode, '', { x: 300, y: 40 });
  const retry = t.node(A.merge, '', { x: 300, y: 110 });
  const enter = t.node(A.action, 'Ingresar usuario y contraseña', { x: 300, y: 200 });
  const validate = t.node(A.action, 'Validar credenciales', { x: 300, y: 300 });
  const valid = t.node(A.decision, '¿Credenciales válidas?', { x: 300, y: 400 });
  const openSession = t.node(A.action, 'Abrir la sesión', { x: 300, y: 510 });
  const opened = t.node(A.activityFinal, 'sesión abierta', { x: 300, y: 610 });
  const left = t.node(A.decision, '¿Quedan intentos?', { x: 600, y: 400 });
  const showError = t.node(A.action, 'Mostrar mensaje de error', { x: 600, y: 110 }, { width: 170, height: 60 });
  const block = t.node(A.action, 'Bloquear la cuenta', { x: 860, y: 400 }, { width: 170, height: 60 });
  const blocked = t.node(A.activityFinal, 'cuenta bloqueada', { x: 860, y: 510 });

  t.flow(start, retry);
  t.flow(retry, enter);
  t.flow(enter, validate);
  t.flow(validate, valid);
  t.flow(valid, openSession, 'sí');
  const failed = t.flow(valid, left, 'no');
  t.flow(left, showError, 'intentos < 3');
  t.flow(left, block, 'else');
  t.flow(showError, retry);
  t.flow(openSession, opened);
  t.flow(block, blocked);

  t.changes('intentos', [
    { when: { on: 'edge', edgeId: failed }, then: { do: 'add', value: '1' } },
    { when: { on: 'node', nodeId: openSession }, then: { do: 'reset' } },
    { when: { on: 'node', nodeId: block }, then: { do: 'reset' } },
  ]);
  t.decide(left, 'intentos');

  return t.build({
    id: 'activity.login-attempts',
    name: 'Inicio de sesión con 3 intentos',
    description:
      'Una variable cuenta los intentos fallidos: suma 1 cada vez que las credenciales no son válidas. La decisión «¿Quedan intentos?» está enlazada a ella y bloquea la cuenta al tercero. Recórrelo para ver cómo cambia.',
    difficulty: 'intermedio',
    learningGoals: [A.action, A.decision, A.merge, A.controlFlow, A.activityFinal],
  });
}

export const loginAttemptsTemplate = buildLoginAttemptsTemplate();
