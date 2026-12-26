import { LINKED_TEMPLATE_ID_KEY } from '@/core/model';
import { ActivityArtifact as A } from '../artifactTypes';
import { createTemplateBuilder } from './templateBuilder';

/**
 * Avanzado: compensación. Reservar resta 1 al inventario y, si el pago se rechaza,
 * liberar lo devuelve: la variable deja ver que el camino fallido no pierde unidades.
 */
const t = createTemplateBuilder();
t.variable('inventario', 'number', 10);
t.variable('saldo', 'number', 100);
t.variable('total', 'number', 50);
const HEIGHT = 1270;
t.frame('Preparación resiliente de un pedido');
t.lane('Cliente', 0, 220, HEIGHT);
t.lane('Comercio', 220, 520, HEIGHT);
t.lane('Servicios externos', 740, 300, HEIGHT);

const start = t.node(A.initialNode, '', { x: 405, y: 75 });
const receive = t.node(A.action, 'Recibir pedido', { x: 405, y: 155 });
const order = t.node(A.objectNode, 'Pedido [pendiente]', { x: 405, y: 245 }, { width: 165, height: 50 });
const fork = t.node(A.fork, '', { x: 405, y: 310 }, { width: 250, height: 12 });
const reserve = t.node(A.action, 'Reservar inventario', { x: 330, y: 390 });
const authorize = t.node(A.action, 'Autorizar pago', { x: 890, y: 390 }, undefined, { [LINKED_TEMPLATE_ID_KEY]: 'sequence.resilient-payment' });
const join = t.node(A.join, '', { x: 405, y: 480 }, { width: 250, height: 12 });
const approved = t.node(A.decision, '¿Pago aprobado?', { x: 405, y: 555 });
// Cada rama sale por un lado distinto del rombo: si el saldo alcanza, hacia abajo; si no, a la derecha.
// Preparar el envío es un proceso propio (embalar, etiquetar, coordinar al transportista): subproceso ⋔.
const prepare = t.node(A.callBehavior, 'Preparar envío', { x: 405, y: 690 }, undefined, { [LINKED_TEMPLATE_ID_KEY]: 'activity.prepare-shipment' });
const dispatch = t.node(A.sendSignal, 'Solicitar despacho', { x: 405, y: 810 }, { width: 180, height: 56 });
const confirmation = t.node(A.acceptEvent, 'Entrega confirmada', { x: 110, y: 950 }, { width: 175, height: 56 });
const close = t.node(A.action, 'Cerrar pedido', { x: 405, y: 1070 });
const end = t.node(A.activityFinal, '', { x: 405, y: 1180 });
const release = t.node(A.action, 'Liberar inventario', { x: 640, y: 555 });
const notifyFailure = t.node(A.sendSignal, 'Notificar rechazo', { x: 640, y: 690 }, { width: 175, height: 56 });
const failed = t.node(A.flowFinal, '', { x: 640, y: 810 });

t.flow(start, receive, null);
t.flow(receive, order, null);
t.flow(order, fork, null);
t.flow(fork, reserve, null);
t.flow(fork, authorize, null);
t.flow(reserve, join, null);
t.flow(authorize, join, null);
t.flow(join, approved, null);
t.flow(approved, prepare, 'saldo >= total');
t.flow(approved, release, 'saldo < total');
t.flow(release, notifyFailure, null);
t.flow(notifyFailure, failed, null);
t.flow(prepare, dispatch, null);
t.flow(dispatch, confirmation, null);
t.flow(confirmation, close, null);
t.flow(close, end, null);

t.changes('inventario', [
  { when: { on: 'node', nodeId: reserve }, then: { do: 'subtract', value: '1' } },
  { when: { on: 'node', nodeId: release }, then: { do: 'add', value: '1' } },
]);
t.changes('saldo', [{ when: { on: 'node', nodeId: close }, then: { do: 'subtract', value: 'total' } }]);
t.decide(approved, 'saldo');

export const resilientFulfillmentTemplate = t.build({
  id: 'activity.resilient-fulfillment',
  name: 'Preparación resiliente de un pedido',
  description: 'Dentro del marco de la actividad, reserva inventario y autoriza el pago en paralelo; separa el camino aprobado de la compensación, prepara el envío como subproceso y coordina la entrega mediante señales externas. La variable «inventario» baja al reservar y se recupera si el pago se rechaza, que pasa cuando «saldo» no alcanza para «total».',
  difficulty: 'avanzado',
  learningGoals: [A.fork, A.join, A.decision, A.sendSignal, A.acceptEvent, A.objectNode, A.flowFinal, A.partition, A.activityFrame, A.callBehavior],
});
