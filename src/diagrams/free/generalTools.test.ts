import { describe, expect, it } from 'vitest';
import type { Diagram, DiagramNode } from '@/core/model';
import { createNode, createRegistry, groupByOrigin } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { diagramToText } from '@/diagrams/shared/textExport';
import { FreeArtifact as F } from './artifactTypes';
import { withoutGeneralElements } from './generalElements';

const registry = createRegistry();
registerDiagramModules(registry);
const notations = registry.list().filter((module) => module.diagramType !== 'free');
const activity = registry.get('activity');

const general = (id: string, artifactType: string): DiagramNode => ({
  ...createNode({ artifactType, kind: activity.nodeKinds[artifactType]!, position: { x: 900, y: 900 }, parentId: null }),
  id,
});

/** El diagrama con un círculo y un texto encima, unidos a él con una flecha general. */
const annotate = (diagram: Diagram): Diagram => ({
  ...diagram,
  nodes: [...diagram.nodes, general('circle', F.circle), general('text', F.text)],
  edges: [...diagram.edges, { ...diagram.edges[0]!, id: 'note', artifactType: F.arrow, sourceId: 'circle', targetId: diagram.nodes[0]!.id }],
});
const template = activity.templates[0]!.diagram;
const [firstNode] = template.nodes;
const annotated = annotate(template);

describe('herramientas generales en los diagramas con notación', () => {
  it.each(notations.map((module) => ({ name: module.diagramType, module })))('$name las ofrece aparte de las suyas', ({ module }) => {
    const { own, borrowed } = groupByOrigin(module, module.artifacts);
    expect(own.length).toBeGreaterThan(0);
    expect(own.some((artifact) => artifact.type.startsWith('free.'))).toBe(false);
    expect(borrowed.map((group) => group.title)).toEqual(['Generales']);
    const types = borrowed[0]!.artifacts.map((artifact) => artifact.type);
    expect(types).toEqual(expect.arrayContaining([F.circle, F.text, F.equation, F.callout, F.arrow]));
    for (const type of types) expect(module.nodeKinds[type] ?? module.edgeKinds[type]).toBeDefined();
  });

  it('Dado un dibujo encima del modelo, Entonces no cambia lo que se valida, se narra ni se exporta', () => {
    expect(withoutGeneralElements(annotated)).toEqual(template);
    expect(withoutGeneralElements(template)).toBe(template);
    expect(activity.narrate(annotated)).toEqual(activity.narrate(template));
    for (const rule of activity.rules) expect(rule.check(annotated)).toEqual(rule.check(template));
    const classes = registry.get('class').templates[0]!.diagram;
    expect(diagramToText(annotate(classes), 'mermaid')).toBe(diagramToText(classes, 'mermaid'));
  });

  it('une con una flecha general lo que toca un elemento general, y con la suya lo demás', () => {
    expect(activity.resolveConnection(annotated, 'circle', firstNode!.id)).toEqual({ allowed: true, edgeType: F.arrow });
    expect(activity.resolveConnection(annotated, 'circle', 'circle').allowed).toBe(false);
    const edge = template.edges[0]!;
    expect(activity.resolveConnection({ ...annotated, edges: [] }, edge.sourceId, edge.targetId)).toEqual(activity.resolveConnection({ ...template, edges: [] }, edge.sourceId, edge.targetId));
  });
});
