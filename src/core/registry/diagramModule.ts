import type { ComponentType, ReactNode } from 'react';
import { parseColor } from '@/core/model';
import type {
  ArtifactDefinition,
  ConnectionResult,
  ContainerJoints,
  Diagram,
  DiagramEdge,
  DiagramNode,
  DiagramType,
  Difficulty,
  EdgeRouting,
  FrameScene,
  Narration,
  Size,
  Template,
  TextMarks,
  ValidationRule,
  WalkthroughEngine,
} from '@/core/model';

/**
 * Props que recibe el componente visual de un artefacto.
 * Se definen aquí (y no con los tipos de React Flow) para que el núcleo
 * no dependa de la librería del lienzo; canvas/ hace la traducción.
 */
export interface ArtifactNodeProps {
  node: DiagramNode;
  selected: boolean;
  /** Indica que la etiqueta contiene el editor activo en lugar de su vista de lectura. */
  editing?: boolean;
  /**
   * La etiqueta ya resuelta por el lienzo: texto, o un campo de edición si el
   * usuario está escribiendo. El componente solo decide DÓNDE ponerla.
   */
  label: ReactNode;
  /**
   * Cómo toca a otros contenedores (solo contenedores en el lienzo). Permite,
   * p. ej., dibujar rectas las esquinas donde dos carriles se unen.
   */
  joints?: ContainerJoints;
  /** Lo que el diagrama permite calcular de esta figura (ver DiagramModule.describeNodes). */
  detail?: NodeDetail;
  /**
   * Se dibuja como miniatura (paleta, Aprender): sin textos internos, que a ese
   * tamaño no se leen; la figura usa símbolos en su lugar.
   */
  preview?: boolean;
}

/** Un dato calculado de una figura, p. ej. la forma de lo que sale de una capa. */
export interface NodeDetail {
  /** Lo que cabe en la figura. */
  short: string;
  /** Lo mismo, completo, para el panel de propiedades. Un dato en LaTeX solo se ve en la figura, dibujado como ecuación. */
  facts: { name: string; value: string; latex?: boolean }[];
  /** La cuenta va por esta figura: se resalta. */
  active?: boolean;
  /** Por qué no se puede calcular, si algo no encaja. */
  problem?: string;
}

/** Lo que acompaña al texto de una flecha y se calcula: su símbolo (LaTeX), que va delante, y una nota debajo. */
export interface EdgeDetail {
  symbol?: string;
  note?: { text: string; tone: 'danger' | 'accent' };
}

/**
 * Clase CSS de la zona por la que se agarra un contenedor (p. ej. el encabezado
 * de un carril). El resto del contenedor deja pasar el ratón, para poder hacer
 * clic en las flechas que lo cruzan y desplazar el lienzo desde dentro.
 */
export const CONTAINER_GRIP_CLASS = 'container-grip';

/**
 * Propiedad configurable de un artefacto (se guarda en DiagramNode.props).
 * El módulo la declara y el panel de propiedades la muestra sin saber qué es:
 * así cada tipo de diagrama agrega las suyas sin tocar la interfaz.
 */
export interface NumberPropertyDefinition {
  kind: 'number';
  key: string;
  label: string;
  min: number;
  max: number;
  defaultValue: number;
  unit?: string;
  /** Se ajusta con una barra, viendo el resultado mientras se arrastra. */
  slider?: boolean;
  /** Qué significa cada extremo de la barra. */
  sliderEnds?: readonly [min: string, max: string];
}

export interface TextPropertyDefinition {
  kind: 'text';
  key: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  hint?: string;
  /** En vez de escribirse, se elige de una lista que depende del diagrama. */
  choices?: (diagram: Diagram) => { value: string; label: string }[];
}

export interface SelectPropertyDefinition {
  kind: 'select';
  key: string;
  label: string;
  defaultValue: string;
  /** Con `swatch` (un color CSS), la opción se elige por su muestra de color. */
  options: { value: string; label: string; swatch?: string }[];
  /** Además de las opciones, admite un color escrito a mano (hex, rgb o rgba). */
  allowsCustomColor?: boolean;
  hint?: string;
}

export type PropertyDefinition = NumberPropertyDefinition | TextPropertyDefinition | SelectPropertyDefinition;

/** Lee una propiedad numérica de un nodo; si falta o es inválida (diagramas viejos), usa la de por defecto. */
export function readNumberProperty(node: Pick<DiagramNode, 'props'>, definition: NumberPropertyDefinition): number {
  const value = node.props[definition.key];
  if (typeof value !== 'number' || !Number.isFinite(value)) return definition.defaultValue;
  return Math.min(definition.max, Math.max(definition.min, value));
}

/** Lee una propiedad de texto; si falta, usa el valor por defecto del módulo. */
export function readTextProperty(node: DiagramNode, definition: TextPropertyDefinition): string {
  const value = node.props[definition.key];
  return typeof value === 'string' ? value : (definition.defaultValue ?? '');
}

/** Lee una opción, o el color escrito a mano si los admite; con cualquier otro valor guardado, usa la de por defecto. */
export function readSelectProperty(node: DiagramNode, definition: SelectPropertyDefinition): string {
  const value = node.props[definition.key];
  if (typeof value === 'string' && definition.options.some((option) => option.value === value)) return value;
  if (definition.allowsCustomColor) return parseColor(value) ?? definition.defaultValue;
  return definition.defaultValue;
}

/** Tipos de figura y de flecha con los que se relacionan las variables de un diagrama. */
export interface VariableSupport {
  stops: readonly string[];
  decisions: readonly string[];
  exits: readonly string[];
}

/** Cómo se comporta en el lienzo un artefacto que es nodo. */
export interface NodeKind {
  component: ComponentType<ArtifactNodeProps>;
  defaultSize: Size;
  defaultLabel: string;
  defaultProps: Record<string, unknown>;
  /** Si tiene texto editable con doble clic. */
  hasLabel: boolean;
  /** 'equation': el texto es LaTeX y se edita en el editor de ecuaciones, no escribiendo sobre la figura. */
  labelEditor?: 'equation';
  /**
   * El texto admite formato y ecuaciones intercaladas (ver core/model/richText). `base` es el
   * formato con que nace. Con `growthPadding`, la figura crece hacia abajo para que quepa el
   * texto más ese aire.
   */
  richText?: { base: TextMarks; growthPadding?: number };
  /** Cómo se llama ese texto en el panel de propiedades (por defecto "Nombre"). */
  labelCaption?: string;
  resizable: boolean;
  /** Si puede contener otros nodos (p. ej. un carril). */
  isContainer: boolean;
  /** Si muestra puntos de conexión. */
  connectable: boolean;
  /** Propiedades visuales que el usuario puede ajustar en el panel de propiedades. */
  properties: PropertyDefinition[];
  /** Sus propiedades dicen qué hace, no solo cómo se ve: el panel las muestra antes que la posición y el tamaño. */
  propertiesFirst?: boolean;
  /**
   * 'x': solo se desliza en horizontal y comparte fila con los demás nodos que
   * también lo hacen (p. ej. los participantes de un diagrama de secuencia).
   */
  dragAxis?: 'x';
  /** Si se pega a los contenedores vecinos al acercarlo (imán). Por defecto, todo contenedor. */
  magnetic?: boolean;
  /**
   * Se agarra solo por las partes marcadas con CONTAINER_GRIP_CLASS; el resto deja
   * pasar el ratón (como un contenedor). Para marcos que encierran flechas.
   */
  gripOnly?: boolean;
  /** 'back': se dibuja detrás de todo lo demás (p. ej. un fragmento combinado); 'front': delante (p. ej. un trazo a mano). */
  layer?: 'back' | 'front';
  /** Nace dibujándolo con la pluma, no colocándolo: elegirlo en la paleta toma esa herramienta. */
  drawnByHand?: boolean;
  /** Al soltarlo dentro de un contenedor, se centra en él horizontalmente. */
  centerInContainer?: boolean;
  /**
   * Tamaño con el que se dibuja fuera del lienzo (paleta, Aprender) si el de
   * por defecto es muy alargado y su miniatura no se reconocería.
   */
  previewSize?: Size;
  /** Detalle secundario (p. ej. una nota): la vista compacta del lienzo lo oculta al alejarse. */
  secondaryDetail?: boolean;
  /** Texto o ecuación que se puede enlazar a una figura para moverse con ella (ver attachments). */
  attachable?: boolean;
  /** Al redimensionarlo conserva su proporción (figuras redondas o simétricas, como un círculo o un rombo). */
  keepAspectRatio?: boolean;
  /** Contenedor que a su vez puede ir dentro de otro (p. ej. un entorno de ejecución dentro de un servidor). */
  nestable?: boolean;
  /**
   * Si es anidable, solo entra en contenedores de estos tipos (p. ej. un carril
   * solo entra en un marco de actividad, nunca en otro carril). Sin valor, en cualquiera.
   */
  nestsOnlyIn?: readonly string[];
  /**
   * Marco de carriles: los contenedores que entran en él se acomodan como columnas
   * bajo su encabezado y con su alto (ver packLanes).
   */
  laneFrame?: { headerHeight: number };
  /**
   * El nodo representa un proceso que se detalla en otro diagrama del proyecto
   * (p. ej. una acción de subproceso). Propiedades ofrece elegirlo, crearlo y abrirlo.
   */
  diagramLink?: { caption: string; diagramTypes: readonly DiagramType[] };
  /** Ficha textual del elemento que la interfaz sabe editar (p. ej. la especificación de un caso de uso). */
  specSheet?: 'useCase';
  /** Editor interactivo de gráficas matemáticas en el panel de propiedades. */
  plotEditor?: 'function1d' | 'field2d';
  /**
   * Cuánto se mete la figura visible dentro de su caja, por lado, para que las
   * flechas lleguen a ella y no al aire (p. ej. la cara frontal de un cubo 3D).
   */
  edgeInsets?: EdgeInsets | ((size: Size) => EdgeInsets);
  /** Contorno de la figura si no llena su caja: las flechas y los puntos de conexión se apoyan en él. Por defecto, la caja. */
  outline?: FigureOutline;
}

/** Vértices de un polígono, en fracciones de su caja (0 a 1): así se estira con el nodo. */
export type PolygonPoints = readonly (readonly [number, number])[];

export type FigureOutline = 'ellipse' | PolygonPoints;

/** Márgenes entre la caja de un nodo y su figura visible. Dependen del tamaño si la figura se estira con él (p. ej. un triángulo). */
export interface EdgeInsets {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

/** Lee si un nodo se pega a sus vecinos (imán). */
export const isMagnetic = (kind: NodeKind): boolean => kind.magnetic ?? kind.isContainer;

/**
 * Punta de flecha: llena (triángulo relleno), abierta (dos trazos) o hueca
 * (triángulo vacío, el de la generalización y la realización en UML).
 */
export type ArrowHead = 'filled' | 'open' | 'hollow';

/**
 * Texto editable con doble clic sobre una conexión:
 *   guard: una guarda, que se dibuja entre corchetes ([condición]).
 *   label: un texto libre, como el nombre de un mensaje.
 */
export type EdgeTextKind = 'guard' | 'label';

/** Cómo se dibuja un artefacto que es conexión. */
export interface EdgeKind {
  dashed: boolean;
  /** Trazado con el que nace (p. ej. recto en el MER). Por defecto, ortogonal. */
  defaultRouting?: EdgeRouting;
  /** Punta en el destino; null = sin punta. */
  arrow: ArrowHead | null;
  /** Rombo en el origen para agregación y composición. */
  sourceMarker?: 'diamond-open' | 'diamond-filled';
  /** Qué texto admite; null = ninguno. */
  text: EdgeTextKind | null;
  /** Cómo se llama ese texto en el panel de propiedades (por defecto "Guarda" o "Texto"). */
  textCaption?: string;
  /** Si ese texto también puede ser una ecuación (se edita en el editor de símbolos) y ajustar su espaciado. */
  richText?: boolean;
  /**
   * 'horizontal': va de lado a lado a una altura propia (ver core/model/horizontalEdge),
   * sin vértices, como un mensaje de secuencia. Por defecto, un recorrido libre.
   */
  layout?: 'horizontal';
  /** Otros tipos de conexión a los que el usuario puede cambiarla en sus propiedades. */
  switchableTo?: string[];
  /** Detalle secundario (p. ej. una nota): la vista compacta del lienzo lo oculta al alejarse. */
  secondaryDetail?: boolean;
}

/** Un paso de "cómo leer este diagrama", con los artefactos que intervienen. */
export interface GuideStep {
  title: string;
  text: string;
  artifactTypes: string[];
}

/** Contenido introductorio de la página Aprender de un tipo de diagrama. */
export interface DiagramGuide {
  /** Una o dos frases: qué es este diagrama. */
  summary: string;
  purposes: string[];
  whenToUse: string[];
  whenNotToUse: string[];
  /** La idea que, una vez entendida, hace que todo lo demás encaje. */
  keyIdea: { title: string; text: string };
  howToRead: GuideStep[];
  /** Qué hace que un ejemplo sea básico, intermedio o avanzado en este tipo concreto. */
  difficultyCriteria?: { name: Difficulty; description: string }[];
  /** Talleres opcionales que convierten la guía en práctica guiada. */
  workshop?: LearningWorkshop;
}

export interface LearningOption {
  id: string;
  label: string;
  explanation: string;
  correct: boolean;
}

export interface LearningQuestion {
  id: string;
  prompt: string;
  options: LearningOption[];
}

export interface CorrectionChallenge {
  id: string;
  title: string;
  context: string;
  diagram: Template;
  question: LearningQuestion;
  expectedProblems: number;
}

export interface BriefExercise {
  id: string;
  title: string;
  brief: string;
  questions: LearningQuestion[];
}

export interface ModelComparison {
  id: string;
  title: string;
  context: string;
  options: LearningOption[];
}

export interface LearningWorkshop {
  levels: { name: Difficulty; description: string }[];
  correctionChallenges: CorrectionChallenge[];
  briefExercises: BriefExercise[];
  comparisons: ModelComparison[];
}

/** Un artefacto que se ofrece con un clic, y cómo se llama su botón. */
export interface ShortcutTool {
  artifactType: string;
  label: string;
}

/** Un artefacto que un módulo toma de otro. */
export interface BorrowedTool {
  /** Clave en el módulo que lo toma. */
  type: string;
  /** Clave en su módulo de origen. */
  originalType: string;
}

/** Herramientas que un módulo toma de otro tipo de diagrama. */
export interface BorrowedToolGroup {
  diagramType: DiagramType;
  /** Nombre corto del diagrama de origen, p. ej. "Clases". */
  title: string;
  tools: BorrowedTool[];
}

/** Un paso de «Cómo se hace»: qué se dibuja en ese momento y por qué ahí. */
export interface HowToStep {
  title: string;
  why: string;
  artifactTypes: readonly string[];
  /** Las que se ofrecen, si son demasiadas para mostrarlas todas; las demás aparecen al dibujarlas. */
  suggested?: readonly string[];
  /** No todos los diagramas lo necesitan. */
  optional?: true;
}

/** Una forma de armar el diagrama, de principio a fin (p. ej. en AWS o con servidores propios). */
export interface HowToPath {
  id: string;
  name: string;
  steps: readonly HowToStep[];
}

/** El contenedor en el que suele vivir una pieza; `props`, si solo sirve uno con esas propiedades. */
export interface ArtifactHome {
  type: string;
  props?: Readonly<Record<string, unknown>>;
}

/**
 * Dónde queda una pieza al agregarla desde otra:
 *   beside / below: al lado o debajo de esa otra;
 *   row / column: al final de la fila o la columna que forman las de su clase (p. ej. las líneas de vida);
 *   over: encima de lo dibujado, porque lo rodea (p. ej. un fragmento);
 *   border: sobre el borde de lo que la contiene (p. ej. un puerto);
 *   centered: centrada en lo que la contiene (p. ej. una activación).
 */
export type PieceSpot = 'beside' | 'below' | 'row' | 'column' | 'over' | 'border' | 'centered';

/** El lugar de una pieza dentro del diagrama. */
export interface ArtifactPlace {
  /** Dónde va, en palabras: «En la subred privada». */
  where?: string;
  /** Qué suele haber antes y después de ella. */
  before: readonly string[];
  after: readonly string[];
  why: string;
  /** Dónde se coloca al agregarla desde otra. null: fuera de todo. Sin él: junto a la otra o, si la otra contiene, dentro. */
  home?: ArtifactHome | null;
  /** Sin él, el de `HowTo.spot`. */
  spot?: PieceSpot;
  /** Al agregarla no se une con una flecha: es un límite (una región) o sus flechas cuentan algo que aún no se sabe (un mensaje). */
  unlinked?: true;
  /** Flecha con la que las demás apuntan a ella, si no es la que sale por defecto (p. ej. una herencia). */
  linkAs?: string;
  /** Con qué nace al agregarla, según las que ya hay de su tipo. */
  initial?: (others: readonly DiagramNode[]) => Partial<Pick<DiagramNode, 'label' | 'props'>>;
}

/** Cómo se dibuja este tipo de diagrama, paso a paso. Se calcula sobre lo que haya dibujado, sin guardarse en él. */
export interface HowTo {
  paths: readonly HowToPath[];
  places: Readonly<Record<string, ArtifactPlace>>;
  /** Hacia dónde se sigue dibujando: 'beside' si no se dice. */
  spot?: 'below';
}

/** Animación que arma el propio módulo; se ofrece en el panel de cuadros. */
export interface Storyboard {
  title: string;
  text: string;
  /** Los cuadros, en orden; si al diagrama le falta algo, qué es; null si no va con lo que hay dibujado. */
  scenes: (diagram: Diagram) => FrameScene[] | string | null;
}

/**
 * Contrato que cumple cada tipo de diagrama. Para soportar un tipo nuevo
 * se crea su carpeta en diagrams/ y se registra; el núcleo no cambia.
 */
export interface DiagramModule {
  diagramType: DiagramType;
  /** Nombre visible, p. ej. "Diagrama de actividades". */
  displayName: string;
  /**
   * Los módulos construidos sobre el editor genérico todavía no igualan la
   * madurez de Actividad, Secuencia o Clases. La interfaz lo dice en voz alta.
   */
  maturity?: 'preview';
  artifacts: ArtifactDefinition[];
  /** Comportamiento visual por artifactType (solo artefactos que son nodos). */
  nodeKinds: Record<string, NodeKind>;
  /** Comportamiento visual por artifactType (solo artefactos que son conexiones). */
  edgeKinds: Record<string, EdgeKind>;
  /** Decide si se pueden unir dos nodos y con qué tipo de conexión. Función pura. */
  resolveConnection: (diagram: Diagram, sourceId: string, targetId: string) => ConnectionResult;
  /**
   * Valores iniciales de una conexión recién creada por el usuario (p. ej. a qué
   * altura queda un mensaje). Si no se define, empieza sin texto ni propiedades.
   */
  initialEdge?: (diagram: Diagram, edgeType: string, sourceId: string, targetId: string) => Pick<DiagramEdge, 'label' | 'props'>;
  rules: ValidationRule[];
  narrate: (diagram: Diagram) => Narration;
  /** Datos de cada figura que dependen del resto del diagrama, por id. Se recalculan con cada cambio. */
  describeNodes?: (diagram: Diagram) => ReadonlyMap<string, NodeDetail>;
  /** Lo mismo para las flechas. */
  describeEdges?: (diagram: Diagram) => ReadonlyMap<string, EdgeDetail>;
  /** «Cómo se hace»: los pasos para dibujarlo y el lugar de cada pieza. */
  howTo?: HowTo;
  /** Cuadros que este tipo sabe armar solo para contar el diagrama paso a paso. */
  storyboard?: Storyboard;
  /** Recorrido paso a paso (simulación de tokens), si el tipo de diagrama lo admite. */
  walkthrough?: WalkthroughEngine;
  /**
   * El recorrido trabaja con variables (ver core/model/variables): qué figuras pueden cambiar
   * una al pasar por ellas, cuáles eligen un camino según una y qué flechas son sus salidas.
   * Sin esto, no se ofrecen.
   */
  variables?: VariableSupport;
  /**
   * Orden automático del lienzo: en qué sentido van las capas ('TB' de arriba
   * abajo, 'LR' de izquierda a derecha). false si el diagrama tiene ejes fijos
   * (secuencia, tiempos) y no se puede reordenar. Por defecto, 'TB'.
   */
  autoLayout?: 'TB' | 'LR' | false;
  templates: Template[];
  /**
   * Artefactos tomados de otros tipos de diagrama (están también en `artifacts`).
   * La interfaz los agrupa por su origen en vez de por categoría.
   */
  borrowedTools?: BorrowedToolGroup[];
  /** Artefactos que encabezan la lista de su categoría con un botón destacado (p. ej. una ecuación en blanco). */
  quickTools?: readonly ShortcutTool[];
  /** Textos y ecuaciones en blanco que las propiedades de una figura ofrecen agregarle, ya enlazados. */
  attachmentTools?: readonly ShortcutTool[];
  /** Guía para la página Aprender. */
  guide: DiagramGuide;
}
