import { absolutePosition, DEFAULT_EDGE_SHAPE, findContainerAt, linkDecision, updateVariable, type DiagramVariable, type Position, type Size, type Template } from '@/core/model';
import { createTemplateDraft, type TemplateInfo } from '@/diagrams/shared/templateDraft';
import { ActivityArtifact as A, FLOW_EDGE_TYPES } from '../artifactTypes';
import { resolveActivityConnection } from '../connections';
import { activityNodeKinds } from '../nodeKinds';
import { ACTIVITY_FRAME_HEADER } from '../nodes/GroupingNodes';

export type { TemplateInfo } from '@/diagrams/shared/templateDraft';

/**
 * Ayuda a escribir plantillas de forma legible: los nodos se ubican por su CENTRO
 * en coordenadas absolutas, entran solos al carril que los contiene, y cada flecha
 * pasa por la misma regla de conexión que usa el editor. Si una plantilla viola
 * una regla UML, falla al cargar en lugar de enseñar algo incorrecto.
 *
 * Con `frame(...)` al principio, los carriles van dentro de un marco de actividad
 * con ese nombre: las coordenadas se siguen escribiendo desde el borde superior
 * de los carriles, y el marco se ajusta solo a ellos al construir.
 */
export function createTemplateBuilder() {
  const draft = createTemplateDraft('activity', activityNodeKinds, 'n');

  const isLane = (node: { artifactType: string }) => node.artifactType === A.partition;
  let frameId: string | null = null;
  /** Desplazamiento vertical de todo lo que va bajo el título del marco. */
  const offsetY = () => (frameId ? ACTIVITY_FRAME_HEADER : 0);

  return {
    /** Marco de actividad con su nombre; los carriles que se agreguen después van dentro. */
    frame(label: string): string {
      frameId = draft.node(A.activityFrame, label, { x: 0, y: 0 });
      return frameId;
    },

    /** Variable del diagrama con su valor inicial. */
    variable(name: string, type: DiagramVariable['type'], initial: DiagramVariable['initial']): void {
      draft.update((diagram) => ({ ...diagram, variables: [...diagram.variables, { name, type, initial, changes: [] }] }));
    },

    /** Cuándo cambia una variable; las figuras y flechas que señala ya tienen que estar. */
    changes(name: string, changes: DiagramVariable['changes']): void {
      draft.update((diagram) => updateVariable(diagram, name, { changes }));
    },

    /** Enlaza una decisión a la variable con la que elige el camino. */
    decide(decisionId: string, name: string): void {
      draft.update((diagram) => linkDecision(diagram, decisionId, name, [...FLOW_EDGE_TYPES]));
    },

    /** Carril vertical con su esquina superior izquierda en (x, 0) (bajo el título, si hay marco). */
    lane(label: string, x: number, width: number, height: number): string {
      return draft.node(A.partition, label, { x, y: offsetY() }, { size: { width, height }, parentId: frameId, withoutDefaultProps: true });
    },

    node(artifactType: string, label: string, center: Position, size?: Size, props: Record<string, unknown> = {}): string {
      const finalSize = size ?? draft.kindOf(artifactType).defaultSize;
      const at = { x: center.x, y: center.y + offsetY() };
      const topLeft = { x: at.x - finalSize.width / 2, y: at.y - finalSize.height / 2 };
      const lane = findContainerAt(draft.diagram, at, isLane);
      const origin = lane ? absolutePosition(draft.diagram, lane) : { x: 0, y: 0 };
      return draft.node(artifactType, label, { x: topLeft.x - origin.x, y: topLeft.y - origin.y }, { size: finalSize, parentId: lane?.id ?? null, props });
    },

    flow(sourceId: string, targetId: string, guard: string | null = null, props: Record<string, unknown> = {}): string {
      const edgeType = draft.resolve(resolveActivityConnection, sourceId, targetId);
      const id = `${sourceId}-${targetId}`;
      draft.edge({
        id,
        artifactType: edgeType,
        sourceId,
        targetId,
        guard,
        label: '',
        ...DEFAULT_EDGE_SHAPE,
        waypoints: [],
        props,
      });
      return id;
    },

    build(info: TemplateInfo): Template {
      if (frameId) {
        // El marco abarca justo sus carriles: su ancho total y su alto más el título.
        const id = frameId;
        draft.update((diagram) => {
          const lanes = diagram.nodes.filter((node) => node.parentId === id);
          const width = Math.max(...lanes.map((lane) => lane.position.x + lane.size.width));
          const height = ACTIVITY_FRAME_HEADER + Math.max(...lanes.map((lane) => lane.size.height));
          return { ...diagram, nodes: diagram.nodes.map((node) => (node.id === id ? { ...node, size: { width, height } } : node)) };
        });
      }
      return draft.build(info);
    },
  };
}
