import { DEFAULT_EDGE_SHAPE, withRichText, type Diagram, type DiagramEdge, type RichRun, type Template } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { FreeArtifact as F } from './artifactTypes';

type FreeTools = Pick<DiagramModule, 'nodeKinds' | 'resolveConnection'> & {
  initialEdge: (diagram: Diagram, edgeType: string, sourceId: string, targetId: string) => Pick<DiagramEdge, 'label' | 'props'>;
};

/** Ejemplos del diagrama libre. Las conexiones pasan por la misma decisión que usa el editor. */
export function freeTemplates(tools: FreeTools): Template[] {
  return [pythagoras(tools), ideaMap(tools), orderFlow(tools), annotatedScreen(tools), mixedArchitecture(tools)];
}

function createBuilder(tools: FreeTools) {
  const draft = createTemplateDraft('free', tools.nodeKinds, 'f');
  return {
    node: draft.node,
    build: draft.build,
    connect(sourceId: string, targetId: string, label?: string): void {
      const edgeType = draft.resolve(tools.resolveConnection, sourceId, targetId);
      const initial = tools.initialEdge(draft.diagram, edgeType, sourceId, targetId);
      draft.edge({ id: draft.nextId(), artifactType: edgeType, sourceId, targetId, guard: null, ...DEFAULT_EDGE_SHAPE, waypoints: [], ...initial, label: label ?? initial.label });
    },
  };
}

function pythagoras(tools: FreeTools): Template {
  const { node, build } = createBuilder(tools);
  node(F.heading, 'Teorema de Pitágoras', { x: 0, y: 0 }, { size: { width: 340, height: 50 } });
  node(F.equation, 'a', { x: 0, y: 160 }, { size: { width: 40, height: 40 } });
  node(F.rightTriangle, '', { x: 80, y: 90 }, { size: { width: 240, height: 180 }, props: { fill: 'blue' } });
  node(F.equation, 'b', { x: 180, y: 310 }, { size: { width: 40, height: 40 } });
  node(F.equation, 'a^2 + b^2 = c^2', { x: 380, y: 90 }, { size: { width: 240, height: 60 } });
  node(F.equation, String.raw`c = \sqrt{a^2 + b^2}`, { x: 380, y: 190 }, { size: { width: 240, height: 70 } });
  node(F.text, 'La hipotenusa c es el lado opuesto al ángulo recto.', { x: 380, y: 300 }, { size: { width: 240, height: 50 } });
  return build({ id: 'free.pythagoras', name: 'Teorema de Pitágoras', description: 'Una figura, sus medidas y las ecuaciones que la explican.', difficulty: 'básico', learningGoals: [F.heading, F.rightTriangle, F.equation, F.text] });
}

function ideaMap(tools: FreeTools): Template {
  const { node, connect, build } = createBuilder(tools);
  const center = node(F.ellipse, 'Lanzar la app', { x: 270, y: 180 }, { size: { width: 180, height: 100 }, props: { fill: 'purple' } });
  const users = node(F.roundedRectangle, 'Entrevistar usuarios', { x: 285, y: 0 }, { props: { fill: 'blue' } });
  const budget = node(F.roundedRectangle, 'Definir presupuesto', { x: 590, y: 190 }, { props: { fill: 'yellow' } });
  const risk = node(F.diamond, '¿Hay riesgos?', { x: 285, y: 390 }, { size: { width: 150, height: 100 }, props: { fill: 'red' } });
  const goal = node(F.star, 'Meta', { x: -10, y: 172 }, { props: { fill: 'green' } });
  connect(center, users);
  connect(center, budget);
  connect(center, risk);
  connect(center, goal);
  return build({ id: 'free.idea-map', name: 'Mapa de ideas', description: 'Una idea central y sus ramas, distinguidas por forma y color.', difficulty: 'intermedio', learningGoals: [F.ellipse, F.roundedRectangle, F.diamond, F.star, F.arrow] });
}

function orderFlow(tools: FreeTools): Template {
  const { node, connect, build } = createBuilder(tools);
  const start = node(F.roundedRectangle, 'Inicio', { x: 0, y: 0 }, { size: { width: 160, height: 56 }, props: { fill: 'green' } });
  const input = node(F.manualInput, 'Escribir el pedido', { x: 0, y: 110 }, { size: { width: 160, height: 80 } });
  const stock = node(F.diamond, '¿Hay existencias?', { x: -20, y: 240 }, { size: { width: 200, height: 120 }, props: { fill: 'yellow' } });
  const restock = node(F.delay, 'Esperar la reposición', { x: 290, y: 260 }, { size: { width: 160, height: 80 } });
  const payment = node(F.predefinedProcess, 'Cobrar', { x: 0, y: 420 }, { size: { width: 160, height: 80 } });
  const invoice = node(F.document, 'Factura', { x: 0, y: 550 }, { size: { width: 160, height: 90 } });
  const end = node(F.roundedRectangle, 'Fin', { x: 0, y: 690 }, { size: { width: 160, height: 56 }, props: { fill: 'red' } });
  connect(start, input);
  connect(input, stock);
  connect(stock, payment, 'Sí');
  connect(stock, restock, 'No');
  connect(restock, input, 'reintentar');
  connect(payment, invoice);
  connect(invoice, end);
  return build({ id: 'free.order-flow', name: 'Diagrama de flujo de un pedido', description: 'Los símbolos clásicos de un diagrama de flujo: entrada, decisión, espera, proceso y documento.', difficulty: 'básico', learningGoals: [F.manualInput, F.diamond, F.delay, F.predefinedProcess, F.document] });
}

function annotatedScreen(tools: FreeTools): Template {
  const { node, build } = createBuilder(tools);
  /** Un nodo cuyo texto lleva formato o ecuaciones. */
  const rich = (type: string, runs: readonly RichRun[], position: { x: number; y: number }, size: { width: number; height: number }, props: Record<string, unknown> = {}) => {
    const text = withRichText({ label: '', props }, runs);
    return node(type, text.label, position, { size, props: text.props });
  };
  node(F.heading, 'Revisión de la pantalla de pago', { x: 0, y: 0 }, { size: { width: 470, height: 50 } });
  node(F.highlight, 'Cambia en esta versión', { x: 0, y: 90 }, { size: { width: 300, height: 290 } });
  node(F.window, 'Total: $ 120', { x: 30, y: 125 }, { size: { width: 240, height: 180 } });
  node(F.marker, '1', { x: 135, y: 335 });
  rich(F.callout, [{ text: 'El botón ' }, { text: 'no se ve', bold: true }, { text: ' en el móvil' }], { x: 340, y: 90 }, { width: 210, height: 90 });
  node(F.brace, '', { x: 320, y: 220 }, { size: { width: 24, height: 150 } });
  rich(F.text, [{ text: 'El total ' }, { text: 'T', italic: true }, { text: ' suma el impuesto:\n' }, { equation: 'T = p \\left(1 + \\frac{i}{100}\\right)' }], { x: 375, y: 255 }, { width: 230, height: 80 });
  node(F.stickyNote, 'Preguntar a ventas por los descuentos', { x: 640, y: 90 });
  node(F.checkSignal, '', { x: 640, y: 259 });
  node(F.text, 'Colores aprobados', { x: 705, y: 259 }, { size: { width: 160, height: 32 } });
  return build({ id: 'free.annotated-screen', name: 'Pantalla comentada', description: 'Globos, notas, números y señales para revisar un diseño, con una fórmula dentro del texto.', difficulty: 'básico', learningGoals: [F.highlight, F.window, F.marker, F.callout, F.brace, F.stickyNote, F.checkSignal] });
}

function mixedArchitecture(tools: FreeTools): Template {
  const { node, connect, build } = createBuilder(tools);
  node(F.heading, 'Cómo se calcula un préstamo', { x: 0, y: 0 }, { size: { width: 420, height: 50 } });
  const customer = node('usecase.actor', 'Cliente', { x: 0, y: 115 });
  const service = node('component.component', 'Simulador', { x: 230, y: 130 });
  const loan = node('class.class', 'Préstamo\n--\n+ monto: Decimal\n+ tasa: Decimal\n+ meses: Entero\n--\n+ cuota(): Decimal', { x: 550, y: 100 });
  const database = node(F.cylinder, 'Tasas', { x: 265, y: 330 }, { props: { fill: 'gray' } });
  const formula = node(F.equation, String.raw`C = \frac{P \, i}{1 - (1 + i)^{-n}}`, { x: 545, y: 340 }, { size: { width: 220, height: 100 } });
  connect(customer, service, 'simula');
  connect(service, loan, 'crea');
  connect(service, database, 'consulta');
  connect(loan, formula, 'aplica');
  return build({ id: 'free.mixed-architecture', name: 'Varios diagramas en uno', description: 'Un actor, un componente, una clase, una base de datos y la fórmula que usan, en la misma vista.', difficulty: 'avanzado', learningGoals: [F.heading, F.cylinder, F.equation, F.arrow] });
}
