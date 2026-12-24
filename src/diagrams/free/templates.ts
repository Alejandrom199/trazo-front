import { DEFAULT_EDGE_SHAPE, type Diagram, type DiagramEdge, type Template } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { FreeArtifact as F } from './artifactTypes';

type FreeTools = Pick<DiagramModule, 'nodeKinds' | 'resolveConnection'> & {
  initialEdge: (diagram: Diagram, edgeType: string, sourceId: string, targetId: string) => Pick<DiagramEdge, 'label' | 'props'>;
};

/** Ejemplos del diagrama libre. Las conexiones pasan por la misma decisión que usa el editor. */
export function freeTemplates(tools: FreeTools): Template[] {
  return [pythagoras(tools), ideaMap(tools), mixedArchitecture(tools)];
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
