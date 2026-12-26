import { describeEffect, effectExpression, findVariable, readCase, readDecisionLink, readExit, type ChangeTrigger, type Diagram } from '@/core/model';
import { ActivityArtifact as A } from '../artifactTypes';
import { defineRule, type IssueDetails } from './defineRule';
import { nodesOfType, outgoingOf } from './flowGraph';

/** Lo que señala un cambio, si sigue en el diagrama. */
const isThere = (diagram: Diagram, when: ChangeTrigger): boolean =>
  when.on === 'edge' ? diagram.edges.some((edge) => edge.id === when.edgeId) : diagram.nodes.some((node) => node.id === when.nodeId);

/** Regla: cada cambio de una variable señala algo que existe y se puede calcular. */
export const changeInvalid = defineRule(
  {
    id: 'activity.variable-change-invalid',
    severity: 'error',
    title: 'Cambio de variable que no se puede hacer',
    explanation: 'Una variable cambia cuando el recorrido pasa por una figura, sale por un camino o termina un subproceso. Lo que señala tiene que existir y el valor nuevo ser de su mismo tipo.',
  },
  (_graph, diagram) =>
    diagram.variables.flatMap((variable) =>
      variable.changes.flatMap(({ when, then }): IssueDetails[] => {
        const effect = describeEffect(variable.name, then);
        if (!isThere(diagram, when)) {
          return [{ message: `«${effect}»: ya no existe ${when.on === 'edge' ? 'el camino' : 'la figura'} que lo provocaba.`, suggestion: `Abre «${variable.name}» con el botón «Variables» y elige otro momento, o quita ese cambio.`, nodeIds: [] }];
        }
        const expression = effectExpression(variable, then, diagram.variables);
        if (expression.ok) return [];
        return [{
          message: `«${effect}»: ${expression.error}`,
          suggestion: `Corrígelo en «${variable.name}», con el botón «Variables».`,
          nodeIds: when.on === 'edge' ? [] : [when.nodeId],
          edgeIds: when.on === 'edge' ? [when.edgeId] : [],
        }];
      }),
    ),
);

/** Regla: una guarda que usa variables se puede calcular. */
export const guardInvalid = defineRule(
  {
    id: 'activity.guard-invalid',
    severity: 'error',
    title: 'Guarda que no se puede calcular',
    explanation: 'Una guarda que consulta variables tiene que cumplirse o no cumplirse, como «intentos < 3». Si no se puede calcular, el recorrido no sabe por dónde seguir.',
  },
  (graph, diagram) =>
    nodesOfType(graph, A.decision).flatMap((decision) =>
      outgoingOf(graph, decision.id).flatMap((edge) => {
        const reading = readExit(diagram, edge);
        return reading.kind === 'invalid' ? [{ message: `[${edge.guard}]: ${reading.error}`, suggestion: 'Corrige el caso en la decisión, o declara la variable que le falta.', nodeIds: [decision.id], edgeIds: [edge.id] }] : [];
      }),
    ),
);

/** Regla: una decisión enlazada a una variable dice en qué caso toma cada camino. */
export const linkIncomplete = defineRule(
  {
    id: 'activity.decision-link-incomplete',
    severity: 'warning',
    title: 'Decisión enlazada a medias',
    explanation: 'Una decisión que elige según una variable necesita que la variable exista y que cada salida diga en qué caso se toma. Si no, el recorrido vuelve a preguntarte.',
  },
  (graph, diagram) =>
    nodesOfType(graph, A.decision).flatMap((decision) => {
      const link = readDecisionLink(decision);
      if (typeof link !== 'string') return [];
      const variable = findVariable(diagram.variables, link);
      const suggestion = 'Selecciona la decisión y complétala con el botón «Variables».';
      if (!variable) return [{ message: `Una decisión elige según «${link}», que ya no está entre las variables.`, suggestion, nodeIds: [decision.id] }];
      // Una salida sin nada escrito ya la señala su propia regla.
      const open = outgoingOf(graph, decision.id).filter((edge) => edge.guard?.trim() && readExit(diagram, edge).kind === 'text' && readCase(edge.guard, variable).kind === 'custom');
      return open.length === 0 ? [] : [{ message: `[${open[0]!.guard}] no dice en qué caso de «${variable.name}» se toma.`, suggestion, nodeIds: [decision.id], edgeIds: open.map((edge) => edge.id) }];
    }),
);
