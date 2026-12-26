import { describe, expect, it } from 'vitest';
import { decidingVariable, enumerateScenarios, laterScenarios, validateDiagram, type CallOutcomes } from '@/core/model';
import { buildSampleProject } from '@/diagrams/sampleProject';
import { ActivityArtifact as A } from '../artifactTypes';
import { activityRules } from '../rules';
import { activityWalkthrough as walk } from '../walkthrough';
import { activityTemplates } from '.';

let ids = 0;
const sampleDiagrams = buildSampleProject(() => `id${++ids}`, new Date(0)).diagrams.filter((diagram) => diagram.diagramType === 'activity');
const examples = [...activityTemplates.map((template) => template.diagram), ...sampleDiagrams].map((diagram) => ({ name: diagram.name, diagram }));

describe('todo ejemplo de actividades empieza con variables', () => {
  /** Cómo termina cada subproceso, según el ejemplo que lo detalla. */
  const outcomesOf: CallOutcomes = (call) => {
    const sub = sampleDiagrams.find((diagram) => diagram.id === call.diagramId) ?? activityTemplates.find((template) => template.id === call.templateId)?.diagram;
    return sub ? { diagramName: sub.name, outcomes: walk.outcomes!(sub) } : null;
  };

  it.each(examples)('$name: declara alguna que cambia, y ninguna decisión se responde a mano', ({ diagram }) => {
    expect(diagram.variables.some((variable) => variable.changes.length > 0)).toBe(true);
    const byHand = diagram.nodes.filter((node) => node.artifactType === A.decision && decidingVariable(diagram, node) === null);
    expect(byHand.map((node) => node.label)).toEqual([]);
    expect(validateDiagram(diagram, activityRules).filter((issue) => issue.severity !== 'info')).toEqual([]);
  });

  it.each(examples)('$name: entre la primera vuelta y las siguientes se recorren todas sus flechas', ({ diagram }) => {
    const { scenarios } = enumerateScenarios(walk, diagram, outcomesOf);
    const all = [...scenarios, ...laterScenarios(walk, diagram, outcomesOf, scenarios).scenarios];
    expect(all.map((scenario) => scenario.final.status)).toEqual(all.map(() => 'finished'));
    const visited = new Set(all.flatMap((scenario) => scenario.final.visitedEdgeIds));
    const flows = diagram.edges.filter((edge) => ([A.controlFlow, A.objectFlow] as string[]).includes(edge.artifactType));
    expect(flows.filter((edge) => !visited.has(edge.id)).map((edge) => edge.id)).toEqual([]);
  });
});

describe('plantillas del diagrama de actividades', () => {
  it('Hay al menos 4 plantillas con ids únicos', () => {
    const ids = activityTemplates.map((template) => template.id);

    expect(ids.length).toBeGreaterThanOrEqual(4);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(activityTemplates)('$name contiene cada artefacto que dice enseñar', (template) => {
    const used = new Set([
      ...template.diagram.nodes.map((node) => node.artifactType),
      ...template.diagram.edges.map((edge) => edge.artifactType),
    ]);

    for (const goal of template.learningGoals) expect(used, goal).toContain(goal);
  });

  it.each(activityTemplates)('$name tiene exactamente un nodo inicial', (template) => {
    const initialNodes = template.diagram.nodes.filter((node) => node.artifactType === A.initialNode);

    expect(initialNodes).toHaveLength(1);
  });

  it.each(activityTemplates)('$name: toda salida de una decisión lleva guarda', (template) => {
    const decisionIds = new Set(
      template.diagram.nodes.filter((node) => node.artifactType === A.decision).map((node) => node.id),
    );
    const decisionExits = template.diagram.edges.filter((edge) => decisionIds.has(edge.sourceId));

    for (const edge of decisionExits) expect(edge.guard).toBeTruthy();
  });
});
