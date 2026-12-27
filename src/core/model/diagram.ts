import type { VariableType, VariableValue } from './expression';
import type { VariableChange } from './variableChanges';

/**
 * Modelo genérico de un diagrama. No sabe nada de React ni de React Flow:
 * es la "entidad" que se guarda, se valida y se narra.
 */

/** Tipos de diagrama conocidos; algunos pueden estar planificados y aún no registrados. */
export type DiagramType =
  | 'activity'
  | 'sequence'
  | 'usecase'
  | 'class'
  | 'component'
  | 'deployment'
  | 'state'
  | 'package'
  | 'object'
  | 'profile'
  | 'composite'
  | 'communication'
  | 'interactionOverview'
  | 'timing'
  | 'er'
  | 'neural'
  | 'free';

/**
 * Versión actual del formato guardado. Súbela cuando cambie la forma de Diagram
 * y agrega la migración correspondiente en core/persistence/diagramFormat.ts.
 * v2: los nodos tienen `locked`.
 * v3: las conexiones tienen trazado, vértices y estilo de línea.
 * v4: las conexiones tienen propiedades propias de su tipo (`props`).
 * v5: el diagrama tiene grupos de figuras (`groups`).
 * v6: el diagrama tiene variables (`variables`).
 * v7: cada variable dice cuándo cambia (`changes`); antes lo decían las acciones.
 * v8: el diagrama puede tener cuadros (`frames`).
 */
export const CURRENT_SCHEMA_VERSION = 9;

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface DiagramNode {
  id: string;
  /** Clave del catálogo del módulo, p. ej. "action" o "decision". */
  artifactType: string;
  label: string;
  /**
   * Esquina superior izquierda. Si el nodo está dentro de un contenedor (parentId),
   * es relativa a ese contenedor; si no, es absoluta en el lienzo.
   */
  position: Position;
  size: Size;
  /** Partición (carril) que lo contiene, o null si está suelto en el lienzo. */
  parentId: string | null;
  /** Propiedades específicas del artefacto (p. ej. orientación de un carril). */
  props: Record<string, unknown>;
  /** Comentario libre del usuario. */
  notes: string;
  /** Bloqueado: no se puede mover, redimensionar ni borrar desde el lienzo. */
  locked: boolean;
}

export interface DiagramEdge {
  id: string;
  /**
   * Clave del catálogo del módulo (p. ej. "controlFlow", "objectFlow").
   * Es string y no una unión cerrada para que cada tipo de diagrama
   * defina sus propias conexiones sin modificar el núcleo.
   */
  artifactType: string;
  sourceId: string;
  targetId: string;
  /** Texto de la guarda SIN corchetes ("usuario válido"); la UI dibuja los [ ]. */
  guard: string | null;
  label: string;
  /** Cómo se dibuja el recorrido entre los extremos y los vértices. */
  routing: EdgeRouting;
  /** Puntos intermedios por los que pasa la flecha, en coordenadas del lienzo. */
  waypoints: Position[];
  /** Estilo del trazo; null = el que corresponde a su tipo de conexión. */
  lineStyle: LineStyle | null;
  /** Propiedades específicas del tipo de conexión (p. ej. la altura de un mensaje) y su candado (edgeLock.ts). */
  props: Record<string, unknown>;
}

/**
 * ortogonal: tramos horizontales y verticales con esquinas suaves.
 * recta: segmentos rectos de vértice en vértice.
 * curva: una curva suave que pasa por los vértices.
 */
export type EdgeRouting = 'orthogonal' | 'straight' | 'curved';

export type LineStyle = 'solid' | 'dashed' | 'dotted';

/** Valores de una conexión recién creada. */
export const DEFAULT_EDGE_SHAPE = { routing: 'orthogonal', waypoints: [], lineStyle: null } as const satisfies Pick<
  DiagramEdge,
  'routing' | 'waypoints' | 'lineStyle'
>;

/** Varias figuras que se eligen y se mueven como una sola pieza (ver groups.ts). */
export interface NodeGroup {
  /** Código corto y aleatorio que lo identifica, p. ej. «G-7K3F». */
  id: string;
  name: string;
  nodeIds: string[];
}

/** Un dato del proceso: cambia cuando ocurre algo en el recorrido y las decisiones lo leen (ver variables.ts). */
export interface DiagramVariable {
  name: string;
  type: VariableType;
  /** Con qué valor empieza; null = sin valor hasta que un cambio se lo dé. */
  initial: VariableValue | null;
  /** Cuándo cambia y cómo, en orden (ver variableChanges.ts). */
  changes: VariableChange[];
}

/** Lo que cambia de un cuadro a otro; el resto (nombre, tipo, fechas) es del diagrama entero. */
export type FrameContent = Pick<Diagram, 'nodes' | 'edges' | 'groups' | 'variables'>;

/** Un momento del diagrama: AS IS, TO BE o un paso de una animación (ver frames.ts). */
export interface DiagramFrame {
  id: string;
  name: string;
  /** Qué se cuenta en este cuadro; se lee al reproducir. */
  note: string;
  /** null en el cuadro que se ve: su contenido es el del diagrama. */
  content: FrameContent | null;
  /** Es el cuadro limpio: el que se ve al abrir el diagrama. Si ninguno lo es, lo es el primero. */
  isClean?: true;
}

export interface Diagram {
  id: string;
  name: string;
  diagramType: DiagramType;
  description: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  groups: NodeGroup[];
  /** Solo las usan los tipos cuyo recorrido trabaja con ellas (DiagramModule.variables). */
  variables: DiagramVariable[];
  /** Vacío si el diagrama no usa cuadros; si no, dos o más, en orden. */
  frames: DiagramFrame[];
  /** Plantilla de origen, si el diagrama se creó desde una. */
  templateId: string | null;
  schemaVersion: number;
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601. */
  updatedAt: string;
}
