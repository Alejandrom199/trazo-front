import { createRuleFactory } from '@/diagrams/shared/defineRule';
import { buildSequenceModel } from '../sequenceModel';

export type { IssueDetails } from '@/diagrams/shared/defineRule';

/**
 * Crea una regla del diagrama de secuencia sobre su modelo temporal.
 * Un diagrama sin participantes no se valida: no tiene sentido llenar de errores un lienzo vacío.
 */
export const defineRule = createRuleFactory('sequence', buildSequenceModel, (model) => model.participants.length === 0);
