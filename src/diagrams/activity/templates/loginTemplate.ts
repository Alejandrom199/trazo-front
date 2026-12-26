import { ActivityArtifact as A } from '../artifactTypes';
import { createTemplateBuilder } from './templateBuilder';

/** Básico: secuencia, una decisión con guardas y un bucle de reintento con fusión. */
function buildLoginTemplate() {
  const t = createTemplateBuilder();
  t.variable('credencialesValidas', 'boolean', false);

  const start = t.node(A.initialNode, '', { x: 300, y: 40 });
  const retry = t.node(A.merge, '', { x: 300, y: 110 });
  const enter = t.node(A.action, 'Ingresar usuario y contraseña', { x: 300, y: 200 });
  const validate = t.node(A.action, 'Validar credenciales', { x: 300, y: 300 });
  const valid = t.node(A.decision, '¿Credenciales válidas?', { x: 300, y: 390 });
  const showError = t.node(A.action, 'Mostrar mensaje de error', { x: 560, y: 390 });
  const openSession = t.node(A.action, 'Abrir la sesión', { x: 300, y: 490 });
  const end = t.node(A.activityFinal, '', { x: 300, y: 580 });

  t.flow(start, retry);
  t.flow(retry, enter);
  t.flow(enter, validate);
  t.flow(validate, valid);
  t.flow(valid, openSession, 'sí');
  t.flow(valid, showError, 'no');
  t.flow(showError, retry);
  t.flow(openSession, end);

  // La primera vez se equivoca; al ver el error, corrige lo que escribió.
  t.changes('credencialesValidas', [{ when: { on: 'node', nodeId: showError }, then: { do: 'set', value: 'sí' } }]);
  t.decide(valid, 'credencialesValidas');

  return t.build({
    id: 'activity.login',
    name: 'Inicio de sesión',
    description:
      'El usuario ingresa sus credenciales; si son inválidas ve un error y vuelve a intentarlo, si son válidas entra al sistema. Lo decide la variable «credencialesValidas»: empieza en no y, tras ver el error, el usuario las corrige.',
    difficulty: 'básico',
    learningGoals: [A.initialNode, A.action, A.decision, A.merge, A.controlFlow, A.activityFinal],
  });
}

export const loginTemplate = buildLoginTemplate();
