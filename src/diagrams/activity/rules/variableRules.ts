import { parseAssignments, readAssignments, readGuard } from '@/core/model';
import { ActivityArtifact as A } from '../artifactTypes';
import { defineRule } from './defineRule';
import { nodesOfType, outgoingOf } from './flowGraph';

/** Regla: lo que una acción asigna se puede calcular. */
export const assignmentInvalid = defineRule(
  {
    id: 'activity.assignment-invalid',
    severity: 'error',
    title: 'Asignación que no se puede calcular',
    explanation: 'Una acción cambia variables con «variable = valor». La variable tiene que estar declarada en el diagrama y el valor ser de su mismo tipo.',
  },
  (graph, diagram) =>
    nodesOfType(graph, A.action).flatMap((node) =>
      parseAssignments(readAssignments(node), diagram.variables).flatMap(({ line, result }) =>
        result.ok ? [] : [{ message: `«${line}»: ${result.error}`, suggestion: 'Corrígela en las propiedades de la acción, o declara la variable: aparecen en Propiedades sin nada seleccionado.', nodeIds: [node.id] }],
      ),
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
        const reading = readGuard(edge.guard ?? '', diagram.variables);
        return reading.kind === 'invalid' ? [{ message: `[${edge.guard}]: ${reading.error}`, suggestion: 'Corrige la guarda en las propiedades de la flecha, o declara la variable que le falta.', nodeIds: [decision.id], edgeIds: [edge.id] }] : [];
      }),
    ),
);
