import type { DiagramType } from './diagram';

export type ArtifactCategory =
  | 'nodo de control'
  | 'nodo ejecutable'
  | 'nodo de objeto'
  | 'conector'
  | 'agrupación'
  | 'anotación'
  | 'participante'
  | 'ocurrencia'
  | 'fragmento combinado'
  | 'mensaje'
  | 'caso de uso'
  | 'clasificador'
  | 'componente'
  | 'interfaz'
  | 'infraestructura'
  | 'artefacto desplegable'
  | 'servicio en la nube'
  | 'estado'
  | 'pseudoestado'
  | 'entidad'
  | 'atributo'
  | 'relación de datos'
  | 'extremo de la red'
  | 'capa'
  | 'ajuste de la red'
  | 'unión de ramas'
  | 'neurona'
  | 'forma'
  | 'texto'
  | 'ecuación';

/**
 * Orden y nombres de las categorías: la paleta, el menú del lienzo y la página
 * Aprender agrupan los artefactos con esta misma lista.
 */
export const ARTIFACT_CATEGORIES: readonly { category: ArtifactCategory; title: string; shortTitle: string }[] = [
  { category: 'forma', title: 'Formas', shortTitle: 'Formas' },
  { category: 'texto', title: 'Texto', shortTitle: 'Texto' },
  { category: 'ecuación', title: 'Ecuaciones', shortTitle: 'Ecuaciones' },
  { category: 'participante', title: 'Participantes', shortTitle: 'Participantes' },
  { category: 'ocurrencia', title: 'Activación y destrucción', shortTitle: 'Ocurrencias' },
  { category: 'fragmento combinado', title: 'Fragmentos combinados', shortTitle: 'Fragmentos' },
  { category: 'mensaje', title: 'Mensajes', shortTitle: 'Mensajes' },
  { category: 'caso de uso', title: 'Casos de uso', shortTitle: 'Casos de uso' },
  { category: 'clasificador', title: 'Clasificadores', shortTitle: 'Clasificadores' },
  { category: 'componente', title: 'Componentes', shortTitle: 'Componentes' },
  { category: 'interfaz', title: 'Interfaces', shortTitle: 'Interfaces' },
  { category: 'infraestructura', title: 'Infraestructura', shortTitle: 'Infraestructura' },
  { category: 'artefacto desplegable', title: 'Artefactos desplegables', shortTitle: 'Desplegables' },
  { category: 'servicio en la nube', title: 'Servicios de AWS', shortTitle: 'AWS' },
  { category: 'estado', title: 'Estados', shortTitle: 'Estados' },
  { category: 'pseudoestado', title: 'Pseudoestados', shortTitle: 'Pseudoestados' },
  { category: 'entidad', title: 'Entidades', shortTitle: 'Entidades' },
  { category: 'atributo', title: 'Atributos', shortTitle: 'Atributos' },
  { category: 'relación de datos', title: 'Relaciones', shortTitle: 'Relaciones' },
  { category: 'extremo de la red', title: 'Entrada, salida y pérdida', shortTitle: 'Entrada y salida' },
  { category: 'capa', title: 'Capas', shortTitle: 'Capas de la red' },
  { category: 'ajuste de la red', title: 'Activación y regularización', shortTitle: 'Activación' },
  { category: 'unión de ramas', title: 'Unión de ramas', shortTitle: 'Uniones' },
  { category: 'neurona', title: 'Neurona por neurona', shortTitle: 'Neuronas' },
  { category: 'nodo de control', title: 'Nodos de control', shortTitle: 'Control' },
  { category: 'nodo ejecutable', title: 'Acciones', shortTitle: 'Acciones' },
  { category: 'nodo de objeto', title: 'Objetos', shortTitle: 'Objetos' },
  { category: 'conector', title: 'Conexiones', shortTitle: 'Conexiones' },
  { category: 'agrupación', title: 'Agrupación', shortTitle: 'Agrupación' },
  { category: 'anotación', title: 'Anotaciones', shortTitle: 'Anotación' },
];

/**
 * Cuántas conexiones de control/objeto admite un artefacto.
 * null en un máximo significa "sin límite".
 */
export interface ConnectionRules {
  minIn: number;
  maxIn: number | null;
  minOut: number;
  maxOut: number | null;
}

/** El "conocimiento" de un artefacto: cómo se dibuja, qué es, cuándo usarlo. */
export interface ArtifactDefinition {
  /** Clave única dentro del módulo; coincide con DiagramNode/DiagramEdge.artifactType. */
  type: string;
  diagramType: DiagramType;
  category: ArtifactCategory;
  /** Grupo dentro de su categoría, si es larga (p. ej. «Derivadas» en las ecuaciones): la paleta los separa. */
  subgroup?: string;
  /** Nombre en español, p. ej. "Nodo de decisión". */
  name: string;
  /** Nombre oficial UML en inglés, p. ej. "DecisionNode". Vacío si no es un elemento de UML (p. ej. una forma libre). */
  umlName: string;
  notation: string;
  whatIs: string;
  whatFor: string;
  whyExists: string;
  whenToUse: string[];
  whenNotToUse: string[];
  rules: string[];
  commonMistakes: string[];
  example: string;
  /** Claves (type) de artefactos relacionados del mismo módulo. */
  relatedArtifacts: string[];
  connectionRules: ConnectionRules;
}
