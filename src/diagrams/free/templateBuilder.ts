import { DEFAULT_EDGE_SHAPE, DRAWING_TYPE, drawingBox, withEdgeSides, withRichText, type Diagram, type DiagramEdge, type EdgeSides, type Position, type RichRun, type Size } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';

export type FreeTools = Pick<DiagramModule, 'nodeKinds' | 'resolveConnection'> & {
  initialEdge: (diagram: Diagram, edgeType: string, sourceId: string, targetId: string) => Pick<DiagramEdge, 'label' | 'props'>;
};

/** Fondo de cada área de un ejemplo: apenas un tinte, para que lo de encima se lea en tema claro y oscuro. */
export const AREA_TINT = { gray: 'rgba(125, 125, 140, 0.08)', orange: 'rgba(235, 130, 40, 0.09)', blue: 'rgba(50, 120, 235, 0.08)' };

export type FreeBuilder = ReturnType<typeof createFreeBuilder>;

/** Lo que una flecha puede cambiar de como nacería en el editor. */
type EdgeOverrides = Partial<Pick<DiagramEdge, 'artifactType' | 'routing' | 'waypoints' | 'props'>> & { sides?: EdgeSides };

/** Ayuda a escribir los ejemplos del diagrama libre; cada flecha pasa por la misma decisión que usa el editor. */
export function createFreeBuilder(tools: FreeTools) {
  const draft = createTemplateDraft('free', tools.nodeKinds, 'f');
  return {
    node: draft.node,
    build: draft.build,
    /** Un nodo cuyo texto lleva formato o ecuaciones. */
    rich(type: string, runs: readonly RichRun[], position: Position, size: Size, props: Record<string, unknown> = {}): string {
      const text = withRichText({ label: '', props }, runs);
      return draft.node(type, text.label, position, { size, props: text.props });
    },
    /** Un trazo de la pluma o del marcador que pasa por esos puntos. */
    draw(points: readonly (readonly [number, number])[], style: { tip: 'pen' | 'marker'; stroke: string; strokeWidth: number }): string {
      const box = drawingBox(points.map(([x, y]) => ({ x, y })), style.strokeWidth);
      return draft.node(DRAWING_TYPE, '', box.position, { size: box.size, props: { ...style, points: box.points } });
    },
    connect(sourceId: string, targetId: string, label?: string, { sides, ...overrides }: EdgeOverrides = {}): void {
      const edgeType = overrides.artifactType ?? draft.resolve(tools.resolveConnection, sourceId, targetId);
      const initial = tools.initialEdge(draft.diagram, edgeType, sourceId, targetId);
      draft.edge({
        id: draft.nextId(), sourceId, targetId, guard: null, ...DEFAULT_EDGE_SHAPE, waypoints: [], ...initial, ...overrides,
        artifactType: edgeType, label: label ?? initial.label, props: withEdgeSides({ ...initial.props, ...overrides.props }, sides ?? { source: null, target: null }),
      });
    },
  };
}
