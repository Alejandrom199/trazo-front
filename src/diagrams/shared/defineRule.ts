import type { Diagram, DiagramType, ValidationIssue, ValidationRule } from '@/core/model';

/** Lo que cada regla aporta de un problema concreto; id, gravedad y listas vacías los completa el envoltorio. */
export type IssueDetails = Omit<ValidationIssue, 'ruleId' | 'severity' | 'nodeIds' | 'edgeIds'> & { nodeIds?: string[]; edgeIds?: string[] };

/** Lo que una regla declara de sí misma (id, gravedad, título, explicación…). */
export type RuleMeta = Omit<ValidationRule, 'check' | 'diagramType'>;

/**
 * Fábrica de reglas de un tipo de diagrama, común a todos. Cada regla solo
 * describe qué encontró; el envoltorio arma el modelo que necesita (un grafo de
 * flujos, el orden temporal…), salta los lienzos vacíos para no llenarlos de
 * errores y completa id y gravedad igual para todas.
 */
export function createRuleFactory<Model>(
  diagramType: DiagramType,
  buildModel: (diagram: Diagram) => Model,
  isEmpty: (model: Model, diagram: Diagram) => boolean,
) {
  return function defineRule(meta: RuleMeta, find: (model: Model, diagram: Diagram) => IssueDetails[]): ValidationRule {
    return {
      ...meta,
      diagramType,
      check: (diagram) => {
        const model = buildModel(diagram);
        if (isEmpty(model, diagram)) return [];
        return find(model, diagram).map(
          (details): ValidationIssue => ({ ruleId: meta.id, severity: meta.severity, nodeIds: [], edgeIds: [], ...details }),
        );
      },
    };
  };
}

/** Fábrica para las reglas que leen el diagrama tal cual; un lienzo sin nodos no se valida. */
export const createDiagramRuleFactory = (diagramType: DiagramType) =>
  createRuleFactory(diagramType, (diagram) => diagram, (diagram) => diagram.nodes.length === 0);
