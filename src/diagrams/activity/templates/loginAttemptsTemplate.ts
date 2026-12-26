import { ActivityArtifact as A } from '../artifactTypes';
import { createTemplateBuilder } from './templateBuilder';

/** Variables: un contador que una acción aumenta y que una decisión compara con su límite. */
function buildLoginAttemptsTemplate() {
  const t = createTemplateBuilder();
  t.variable('intentos', 'number', 0);
  t.variable('máximo', 'number', 3);

  const start = t.node(A.initialNode, '', { x: 300, y: 40 });
  const retry = t.node(A.merge, '', { x: 300, y: 110 });
  const enter = t.node(A.action, 'Ingresar usuario y contraseña', { x: 300, y: 200 });
  const validate = t.node(A.action, 'Validar credenciales', { x: 300, y: 300 });
  const valid = t.node(A.decision, '¿Credenciales válidas?', { x: 300, y: 400 });
  const openSession = t.node(A.action, 'Abrir la sesión', { x: 300, y: 510 });
  const opened = t.node(A.activityFinal, 'sesión abierta', { x: 300, y: 610 });
  const count = t.node(A.action, 'Contar el intento fallido', { x: 600, y: 400 }, { width: 210, height: 68 }, { assignments: 'intentos = intentos + 1' });
  const left = t.node(A.decision, '¿Quedan intentos?', { x: 600, y: 300 });
  const showError = t.node(A.action, 'Mostrar mensaje de error', { x: 600, y: 110 }, { width: 170, height: 60 });
  const block = t.node(A.action, 'Bloquear la cuenta', { x: 860, y: 300 }, { width: 170, height: 60 });
  const blocked = t.node(A.activityFinal, 'cuenta bloqueada', { x: 860, y: 410 });

  t.flow(start, retry);
  t.flow(retry, enter);
  t.flow(enter, validate);
  t.flow(validate, valid);
  t.flow(valid, openSession, 'sí');
  t.flow(valid, count, 'no');
  t.flow(count, left);
  t.flow(left, showError, 'intentos < máximo');
  t.flow(left, block, 'else');
  t.flow(showError, retry);
  t.flow(openSession, opened);
  t.flow(block, blocked);

  return t.build({
    id: 'activity.login-attempts',
    name: 'Inicio de sesión con 3 intentos',
    description:
      'Una variable cuenta los intentos fallidos. Mientras queden intentos se puede volver a probar; al llegar al máximo, la cuenta se bloquea. Recórrelo para ver cómo cambia el contador.',
    difficulty: 'intermedio',
    learningGoals: [A.action, A.decision, A.merge, A.controlFlow, A.activityFinal],
  });
}

export const loginAttemptsTemplate = buildLoginAttemptsTemplate();
