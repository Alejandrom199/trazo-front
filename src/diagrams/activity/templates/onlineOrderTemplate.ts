import { LINKED_TEMPLATE_ID_KEY } from '@/core/model';
import { ActivityArtifact as A } from '../artifactTypes';
import { createTemplateBuilder } from './templateBuilder';

/**
 * Intermedio: un marco de actividad con tres carriles que muestran quién hace
 * cada paso de un pedido online. El cobro es un subproceso (⋔): su detalle va en
 * otro diagrama; en el proyecto de ejemplo se enlaza con «Procesar pago». La
 * decisión que lo sigue usa la variable «pagoAprobado», que cambia según en qué
 * final termine el subproceso. El stock baja con cada pedido preparado: con
 * «Otra vuelta» se ve cómo se agota.
 */
function buildOnlineOrderTemplate() {
  const t = createTemplateBuilder();
  const laneWidth = 260;
  const laneHeight = 880;
  const customer = { x: 130 };
  const system = { x: 390 };
  const warehouse = { x: 650 };
  t.variable('stock', 'number', 2);
  t.variable('pagoAprobado', 'boolean', true);

  t.frame('Pedido en línea');
  t.lane('Cliente', 0, laneWidth, laneHeight);
  t.lane('Sistema', laneWidth, laneWidth, laneHeight);
  t.lane('Bodega', laneWidth * 2, laneWidth, laneHeight);

  const start = t.node(A.initialNode, '', { ...customer, y: 90 });
  const choose = t.node(A.action, 'Seleccionar productos', { ...customer, y: 170 });
  const confirm = t.node(A.action, 'Confirmar pedido', { ...customer, y: 260 });
  const checkStock = t.node(A.action, 'Verificar stock', { ...system, y: 260 });
  const inStock = t.node(A.decision, '¿Hay stock?', { ...system, y: 350 });
  const noStockNotice = t.node(A.action, 'Ver aviso de falta de stock', { ...customer, y: 350 });
  const cancelled = t.node(A.activityFinal, '', { ...customer, y: 440 });
  // Su detalle es el ejemplo «Procesar pago»: se crea al pedirlo (Propiedades o recorrido).
  const charge = t.node(A.callBehavior, 'Procesar pago', { ...system, y: 450 }, undefined, { [LINKED_TEMPLATE_ID_KEY]: 'activity.process-payment' });
  const paid = t.node(A.decision, '¿Pago aprobado?', { ...system, y: 550 });
  const unpaid = t.node(A.activityFinal, '', { ...system, y: 650 });
  const pack = t.node(A.action, 'Preparar paquete', { ...warehouse, y: 550 });
  const ship = t.node(A.action, 'Despachar pedido', { ...warehouse, y: 740 });
  const receive = t.node(A.action, 'Recibir pedido', { ...customer, y: 740 });
  const end = t.node(A.activityFinal, '', { ...customer, y: 830 });

  t.flow(start, choose);
  t.flow(choose, confirm);
  t.flow(confirm, checkStock);
  t.flow(checkStock, inStock);
  t.flow(inStock, charge, 'stock > 0');
  t.flow(inStock, noStockNotice, 'stock = 0');
  t.flow(noStockNotice, cancelled);
  t.flow(charge, paid);
  t.flow(paid, pack, 'sí');
  t.flow(paid, unpaid, 'no');
  t.flow(pack, ship);
  t.flow(ship, receive);
  t.flow(receive, end);

  t.changes('stock', [{ when: { on: 'node', nodeId: pack }, then: { do: 'subtract', value: '1' } }]);
  t.changes('pagoAprobado', [
    { when: { on: 'outcome', nodeId: charge, outcome: 'pago aprobado' }, then: { do: 'set', value: 'sí' } },
    { when: { on: 'outcome', nodeId: charge, outcome: 'pago rechazado' }, then: { do: 'set', value: 'no' } },
  ]);
  t.decide(inStock, 'stock');
  t.decide(paid, 'pagoAprobado');

  return t.build({
    id: 'activity.online-order',
    name: 'Pedido en línea',
    description:
      'Un pedido recorre tres responsables dentro del marco de la actividad: el cliente compra, el sistema verifica y cobra (un subproceso) y la bodega prepara y despacha. Cada pedido preparado resta 1 al stock: al terminar el recorrido, da otra vuelta hasta agotarlo. «pagoAprobado» cambia según cómo termine el cobro.',
    difficulty: 'intermedio',
    learningGoals: [A.activityFrame, A.partition, A.action, A.callBehavior, A.decision, A.controlFlow, A.activityFinal],
  });
}

export const onlineOrderTemplate = buildOnlineOrderTemplate();
