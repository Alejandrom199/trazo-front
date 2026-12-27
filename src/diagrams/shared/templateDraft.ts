import {
  addEdge,
  addNode,
  contentOf,
  createEmptyDiagram,
  type ConnectionResult,
  type Diagram,
  type DiagramEdge,
  type DiagramFrame,
  type DiagramType,
  type Position,
  type Size,
  type Template,
} from '@/core/model';
import type { NodeKind } from '@/core/registry';
import { noteHeight } from './noteHeight';
import { NoteShape } from './NoteShape';

/** Lo que una plantilla declara de sí misma; el diagrama y su tipo los pone el constructor. */
export type TemplateInfo = Omit<Template, 'diagram' | 'diagramType'>;

/**
 * Base común de los constructores de plantillas de cada diagrama. Lleva el
 * diagrama en obra, numera los ids, agrega nodos con los valores por defecto de
 * su tipo y pasa cada conexión por la misma regla que usa el editor: si una
 * plantilla viola una regla UML, falla al cargar en lugar de enseñar algo
 * incorrecto. Cada diagrama arma encima su propio vocabulario (lane, entity,
 * participant…), que es lo que leen las plantillas.
 */
export function createTemplateDraft(diagramType: DiagramType, nodeKinds: Record<string, NodeKind>, idPrefix: string) {
  let diagram: Diagram = createEmptyDiagram({ diagramType, name: '' }, new Date(0));
  let sequence = 0;
  /** Cuadros ya cerrados con `frame`, cada uno con su contenido. */
  const frames: DiagramFrame[] = [];

  const nextId = (): string => {
    sequence += 1;
    return `${idPrefix}${sequence}`;
  };

  const kindOf = (artifactType: string): NodeKind => {
    const kind = nodeKinds[artifactType];
    if (!kind) throw new Error(`Artefacto desconocido en plantilla: "${artifactType}".`);
    return kind;
  };

  return {
    /** Diagrama tal como va hasta ahora. */
    get diagram(): Diagram {
      return diagram;
    },
    /** Reemplaza el diagrama en obra (para ajustes finales, como el tamaño de un marco). */
    update(change: (current: Diagram) => Diagram): void {
      diagram = change(diagram);
    },
    nextId,
    kindOf,

    /** Agrega un nodo con el tamaño y las propiedades por defecto de su tipo. Devuelve su id. */
    node(artifactType: string, label: string, position: Position, options: { size?: Size; parentId?: string | null; props?: Record<string, unknown>; id?: string; withoutDefaultProps?: boolean } = {}): string {
      const kind = kindOf(artifactType);
      const id = options.id ?? nextId();
      const size = { ...(options.size ?? kind.defaultSize) };
      // Una nota recorta lo que no cabe: en un ejemplo crece hasta mostrar todo su texto.
      if (kind.component === NoteShape) size.height = Math.max(size.height, Math.ceil(noteHeight(label, size.width)));
      diagram = addNode(diagram, {
        id,
        artifactType,
        label,
        position,
        size,
        parentId: options.parentId ?? null,
        props: options.withoutDefaultProps ? { ...options.props } : { ...kind.defaultProps, ...options.props },
        notes: '',
        locked: false,
      });
      return id;
    },

    /** Pregunta a la regla del editor qué conector va entre dos elementos; si no se permite, la plantilla falla. */
    resolve(resolver: (diagram: Diagram, sourceId: string, targetId: string) => ConnectionResult, sourceId: string, targetId: string): string {
      const result = resolver(diagram, sourceId, targetId);
      if (!result.allowed) throw new Error(`Plantilla inválida (de ${sourceId} a ${targetId}): ${result.reason}`);
      return result.edgeType;
    },

    edge(edge: DiagramEdge): void {
      diagram = addEdge(diagram, edge);
    },

    /** Cierra un cuadro con lo que hay hasta aquí. Lo que se agregue, mueva o quite después es del siguiente. */
    frame(name: string, note: string): void {
      frames.push({ id: `${idPrefix}-cuadro-${frames.length + 1}`, name, note, content: contentOf(diagram) });
    },

    /** Con cuadros, el ejemplo se abre en el primero. */
    build(info: TemplateInfo): Template {
      const [first, ...rest] = frames;
      const shown = first ? { ...diagram, ...first.content, frames: [{ ...first, content: null }, ...rest] } : diagram;
      return { ...info, diagramType, diagram: { ...shown, id: info.id, name: info.name, description: info.description, templateId: info.id } };
    },
  };
}
