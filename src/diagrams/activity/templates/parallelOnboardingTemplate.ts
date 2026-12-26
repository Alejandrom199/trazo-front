import { ActivityArtifact as A } from '../artifactTypes';
import { createTemplateBuilder } from './templateBuilder';

/**
 * Intermedio: tareas en paralelo. Tres ramas se sincronizan en el join; la cuarta
 * no hace falta esperarla y termina en un final de flujo.
 */
function buildParallelOnboardingTemplate() {
  const t = createTemplateBuilder();
  t.variable('tareasListas', 'number', 0);
  const branchY = 290;

  const start = t.node(A.initialNode, '', { x: 380, y: 40 });
  const sign = t.node(A.action, 'Firmar contrato', { x: 380, y: 120 });
  const split = t.node(A.fork, '', { x: 380, y: 200 }, { width: 720, height: 8 });
  const email = t.node(A.action, 'Crear cuenta de correo', { x: 80, y: branchY });
  const laptop = t.node(A.action, 'Asignar equipo', { x: 280, y: branchY });
  const training = t.node(A.action, 'Programar inducción', { x: 480, y: branchY });
  const gift = t.node(A.action, 'Enviar regalo de bienvenida', { x: 680, y: branchY });
  const sync = t.node(A.join, '', { x: 280, y: 380 }, { width: 520, height: 8 });
  const giftDone = t.node(A.flowFinal, '', { x: 680, y: 380 });
  const welcome = t.node(A.action, 'Dar la bienvenida', { x: 280, y: 460 });
  const end = t.node(A.activityFinal, '', { x: 280, y: 550 });

  t.flow(start, sign);
  t.flow(sign, split);
  for (const branch of [email, laptop, training, gift]) t.flow(split, branch);
  for (const branch of [email, laptop, training]) t.flow(branch, sync);
  t.flow(gift, giftDone);
  t.flow(sync, welcome);
  t.flow(welcome, end);

  // Cuenta lo que espera el join; el regalo va por su cuenta y no suma.
  t.changes('tareasListas', [
    { when: { on: 'node', nodeId: sign }, then: { do: 'reset' } },
    ...[email, laptop, training].map((nodeId) => ({ when: { on: 'node' as const, nodeId }, then: { do: 'add' as const, value: '1' } })),
  ]);

  return t.build({
    id: 'activity.parallel-onboarding',
    name: 'Incorporar a un empleado',
    description:
      'Tras firmar el contrato, varias áreas trabajan a la vez. La bienvenida espera a que terminen tres de ellas; el regalo sigue por su cuenta. La variable «tareasListas» las va contando.',
    difficulty: 'intermedio',
    learningGoals: [A.fork, A.join, A.flowFinal, A.action, A.activityFinal],
  });
}

export const parallelOnboardingTemplate = buildParallelOnboardingTemplate();
