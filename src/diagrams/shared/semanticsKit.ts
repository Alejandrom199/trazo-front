import type { ConnectionResult, Diagram, DiagramNode, DiagramType, Template, ValidationIssue, ValidationRule } from '@/core/model';
import type { LearningWorkshop } from '@/core/registry';

/**
 * Herramientas comunes para escribir la semántica (reglas, conexiones, narración,
 * talleres) de los diagramas «simples»: objetos, perfiles, estructura compuesta,
 * comunicación, interacción general y tiempos. Cada uno vive en su carpeta.
 */
export type Check = (diagram: Diagram) => ValidationIssue[];

export const rule = (diagramType: DiagramType, id: string, severity: ValidationIssue['severity'], title: string, explanation: string, check: Check): ValidationRule => ({
  id: `${diagramType}.${id}`, diagramType, severity, title, explanation, check,
});
export const issue = (ruleId: string, severity: ValidationIssue['severity'], message: string, suggestion: string, nodeIds: string[] = [], edgeIds: string[] = []): ValidationIssue => ({
  ruleId, severity, message, suggestion, nodeIds, edgeIds,
});
export const node = (diagram: Diagram, id: string) => diagram.nodes.find((item) => item.id === id);
export const label = (item: DiagramNode | undefined) => item?.label.trim() || 'Sin nombre';
export const prop = (item: DiagramNode | undefined, key: string) => {
  const value = item?.props[key];
  return typeof value === 'string' ? value.trim() : '';
};
export const ofType = (diagram: Diagram, type: string) => diagram.nodes.filter((item) => item.artifactType === type);
export const connected = (diagram: Diagram, id: string) => diagram.edges.some((edge) => edge.sourceId === id || edge.targetId === id);

export function connection(
  diagram: Diagram,
  sourceId: string,
  targetId: string,
  edgeType: string,
  allowed: (source: DiagramNode, target: DiagramNode) => boolean,
  reason: string,
): ConnectionResult {
  const source = node(diagram, sourceId);
  const target = node(diagram, targetId);
  if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
  if (sourceId === targetId) return { allowed: false, reason: 'Un elemento no puede conectarse consigo mismo.' };
  if (!allowed(source, target)) return { allowed: false, reason };
  if (diagram.edges.some((edge) => edge.sourceId === sourceId && edge.targetId === targetId && edge.artifactType === edgeType)) {
    return { allowed: false, reason: 'Esa relación ya existe.' };
  }
  return { allowed: true, edgeType };
}

export function messageNumber(text: string): number {
  const match = text.match(/^(\d+(?:\.\d+)*)/);
  return match
    ? Number(match[1]!.split('.').map((part, index) => Number(part) / 10 ** (index * 3)).reduce((sum, part) => sum + part, 0))
    : Number.POSITIVE_INFINITY;
}

export function countRule(diagram: Diagram, type: string, expected: number, ruleId: string, noun: string): ValidationIssue[] {
  const found = ofType(diagram, type);
  return found.length === expected
    ? []
    : [issue(ruleId, 'error', `El diagrama tiene ${found.length} nodos de ${noun}; debe tener ${expected}.`, `Deja exactamente ${expected} ${noun}.`, found.map((item) => item.id))];
}

export function workshopFrom(
  levels: LearningWorkshop['levels'],
  correction: LearningWorkshop['correctionChallenges'],
  briefs: LearningWorkshop['briefExercises'],
  comparisons: LearningWorkshop['comparisons'],
): LearningWorkshop {
  return { levels, correctionChallenges: correction, briefExercises: briefs, comparisons };
}

export function cloneTemplate(template: Template, id: string, name: string, description: string, mutate: (diagram: Diagram) => Diagram): Template {
  return {
    ...template,
    id,
    name,
    description,
    diagram: { ...mutate(template.diagram), id, name, description, templateId: id },
  };
}

export function stripEdgeLabels(diagram: Diagram, type: string): Diagram {
  return { ...diagram, edges: diagram.edges.map((edge) => (edge.artifactType === type ? { ...edge, label: '' } : edge)) };
}

export function moveOutside(diagram: Diagram, type: string): Diagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((item) => (item.artifactType === type ? { ...item, parentId: null } : item)),
  };
}

