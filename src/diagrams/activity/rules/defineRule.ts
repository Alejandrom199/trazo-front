import { createRuleFactory } from '@/diagrams/shared/defineRule';
import { buildFlowGraph } from './flowGraph';

export type { IssueDetails } from '@/diagrams/shared/defineRule';

/**
 * Crea una regla del diagrama de actividades sobre su grafo de flujos.
 * Un diagrama sin nodos de flujo no se valida: no tiene sentido llenar de errores un lienzo vacío.
 */
export const defineRule = createRuleFactory('activity', buildFlowGraph, (graph) => graph.nodes.length === 0);
