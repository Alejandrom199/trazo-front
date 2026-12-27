import { assignmentsToChanges } from './assignmentsToChanges';
import { thresholdsToBiases } from './thresholdsToBiases';
import { CURRENT_SCHEMA_VERSION, DEFAULT_EDGE_SHAPE, matchesType, variableNameProblem, withoutBrokenGroups, type Diagram, type DiagramEdge, type DiagramFrame, type DiagramNode, type DiagramVariable, type EdgeRouting, type FrameContent, type LineStyle, type NodeGroup, type VariableChange } from '@/core/model';

/**
 * Lectura segura de diagramas que vienen de fuera del programa (localStorage o
 * un archivo importado). Nada de eso es de fiar: puede estar corrupto, ser de
 * otra app o de una versión vieja. Etapas: migrar a la versión actual → validar
 * la forma → devolver un Diagram, o un error que se le pueda mostrar al usuario.
 */

export type ParseResult = { ok: true; diagram: Diagram } | { ok: false; error: string };

/**
 * Migraciones por versión: la función de la clave N convierte un diagrama de la
 * versión N a la N+1. Cuando cambie la forma de Diagram se sube
 * CURRENT_SCHEMA_VERSION y se agrega aquí el paso correspondiente.
 */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // v1 → v2: aparece el bloqueo de nodos; todo lo guardado antes queda desbloqueado.
  1: (raw) => ({
    ...raw,
    nodes: Array.isArray(raw.nodes)
      ? raw.nodes.map((node: unknown) => (isRecord(node) ? { ...node, locked: false } : node))
      : raw.nodes,
  }),
  // v2 → v3: las conexiones ganan trazado, vértices y estilo; las anteriores quedan como se veían.
  2: (raw) => ({
    ...raw,
    edges: Array.isArray(raw.edges)
      ? raw.edges.map((edge: unknown) => (isRecord(edge) ? { ...edge, ...DEFAULT_EDGE_SHAPE, waypoints: [] } : edge))
      : raw.edges,
  }),
  // v3 → v4: las conexiones ganan propiedades propias; las anteriores no tienen ninguna.
  3: (raw) => ({
    ...raw,
    edges: Array.isArray(raw.edges) ? raw.edges.map((edge: unknown) => (isRecord(edge) ? { ...edge, props: {} } : edge)) : raw.edges,
  }),
  // v4 → v5: aparecen los grupos de figuras; los anteriores no tienen ninguno.
  4: (raw) => ({ ...raw, groups: [] }),
  // v5 → v6: aparecen las variables; los anteriores no tienen ninguna y sus guardas siguen siendo texto.
  5: (raw) => ({ ...raw, variables: [] }),
  // v6 → v7: lo que asignaba cada acción pasa a ser un cambio de su variable.
  6: assignmentsToChanges,
  // v7 → v8: aparecen los cuadros; los anteriores no tienen ninguno.
  7: (raw) => ({ ...raw, frames: [] }),
  // v8 → v9: el umbral de una neurona pasa a ser su sesgo.
  8: thresholdsToBiases,
};

export function parseDiagram(raw: unknown): ParseResult {
  if (!isRecord(raw)) return fail('El archivo no contiene un diagrama.');

  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return fail('El archivo no indica una versión de formato válida.');
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    return fail('El diagrama se guardó con una versión más nueva de Trazo. Actualiza la aplicación para abrirlo.');
  }

  const migrated = migrate(raw, version);
  if (!migrated) return fail(`No hay migración disponible desde la versión ${version}.`);
  return validateShape(migrated);
}

function migrate(raw: Record<string, unknown>, fromVersion: number): Record<string, unknown> | null {
  let current = raw;
  for (let version = fromVersion; version < CURRENT_SCHEMA_VERSION; version += 1) {
    const step = MIGRATIONS[version];
    if (!step) return null;
    current = { ...step(current), schemaVersion: version + 1 };
  }
  return current;
}

function validateShape(raw: Record<string, unknown>): ParseResult {
  const requiredText = ['id', 'name', 'diagramType', 'description', 'createdAt', 'updatedAt'] as const;
  for (const field of requiredText) {
    if (typeof raw[field] !== 'string') return fail(`Falta el campo "${field}" o no es texto.`);
  }
  const content = toContent(raw);
  if (typeof content === 'string') return fail(content);
  const frames = toFrames(raw.frames);
  if (typeof frames === 'string') return fail(frames);

  return {
    ok: true,
    diagram: withoutBrokenGroups({
      id: raw.id as string,
      name: raw.name as string,
      diagramType: raw.diagramType as Diagram['diagramType'],
      description: raw.description as string,
      ...content,
      frames,
      templateId: typeof raw.templateId === 'string' ? raw.templateId : null,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: raw.createdAt as string,
      updatedAt: raw.updatedAt as string,
    }),
  };
}

/** Figuras, flechas, grupos y variables de un diagrama o de uno de sus cuadros; un texto dice por qué no se pueden leer. */
function toContent(raw: Record<string, unknown>): FrameContent | string {
  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) return 'El diagrama no tiene listas de nodos y conexiones.';
  const nodes = raw.nodes.map(toNode);
  if (nodes.some((node) => node === null)) return 'Hay nodos con un formato inválido.';
  const edges = raw.edges.map(toEdge);
  if (edges.some((edge) => edge === null)) return 'Hay conexiones con un formato inválido.';

  const validNodes = nodes as DiagramNode[];
  const validEdges = edges as DiagramEdge[];
  const nodeIds = new Set(validNodes.map((node) => node.id));
  if (nodeIds.size !== validNodes.length) return 'Hay nodos con el mismo id.';
  if (validNodes.some((node) => node.parentId !== null && !nodeIds.has(node.parentId))) {
    return 'Un nodo dice estar dentro de un contenedor que no existe.';
  }
  if (validEdges.some((edge) => !nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId))) {
    return 'Una conexión apunta a un nodo que no existe.';
  }

  return { nodes: validNodes, edges: validEdges, groups: toGroups(raw.groups), variables: toVariables(raw.variables) };
}

/** Un cuadro ilegible impide abrir el diagrama: descartarlo perdería parte del dibujo sin avisar. */
function toFrames(raw: unknown): DiagramFrame[] | string {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const frames: DiagramFrame[] = [];
  for (const entry of raw as unknown[]) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string') return 'Hay cuadros con un formato inválido.';
    const content = entry.content === null ? null : isRecord(entry.content) ? toContent(entry.content) : 'Hay un cuadro sin contenido.';
    if (typeof content === 'string') return `En el cuadro «${entry.name}»: ${content}`;
    frames.push({ id: entry.id, name: entry.name, note: typeof entry.note === 'string' ? entry.note : '', content, ...(entry.isClean === true && { isClean: true }) });
  }
  if (new Set(frames.map((frame) => frame.id)).size !== frames.length) return 'Hay cuadros con el mismo id.';
  return frames.length > 1 && frames.filter((frame) => frame.content === null).length === 1 ? frames : 'No se sabe qué cuadro del diagrama es el que se ve.';
}

/** Un grupo mal formado o repetido se descarta: solo organiza, no es motivo para no abrir el diagrama. */
function toGroups(raw: unknown): NodeGroup[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  const grouped = new Set<string>();
  return raw.flatMap((entry: unknown): NodeGroup[] => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string' || !Array.isArray(entry.nodeIds) || ids.has(entry.id)) return [];
    ids.add(entry.id);
    // Una figura está como mucho en un grupo: cuenta el primero que la nombra.
    const nodeIds = entry.nodeIds.filter((id): id is string => typeof id === 'string' && !grouped.has(id) && Boolean(grouped.add(id)));
    return [{ id: entry.id, name: entry.name, nodeIds }];
  });
}

/** Una variable mal formada o repetida se descarta: lo que la usaba queda señalado en Problemas. */
function toVariables(raw: unknown): DiagramVariable[] {
  if (!Array.isArray(raw)) return [];
  return raw.reduce<DiagramVariable[]>((variables, entry: unknown) => {
    if (!isRecord(entry) || typeof entry.name !== 'string' || variableNameProblem(entry.name, variables) !== null) return variables;
    const type = VARIABLE_TYPES.find((candidate) => candidate === entry.type);
    if (!type) return variables;
    return [...variables, { name: entry.name, type, initial: matchesType(entry.initial, type) ? entry.initial : null, changes: Array.isArray(entry.changes) ? entry.changes.flatMap(toChange) : [] }];
  }, []);
}

/** Un cambio mal formado se descarta; uno que señala algo que ya no existe se conserva y sale en Problemas. */
function toChange(raw: unknown): VariableChange[] {
  if (!isRecord(raw) || !isRecord(raw.when) || !isRecord(raw.then)) return [];
  const { on, nodeId, edgeId, outcome } = raw.when;
  const { do: effect, value } = raw.then;
  const when = on === 'node' && typeof nodeId === 'string' ? { on, nodeId } as const
    : on === 'edge' && typeof edgeId === 'string' ? { on, edgeId } as const
    : on === 'outcome' && typeof nodeId === 'string' && typeof outcome === 'string' ? { on, nodeId, outcome } as const
    : null;
  const then = (effect === 'set' || effect === 'add' || effect === 'subtract') && typeof value === 'string' ? { do: effect, value } as const
    : effect === 'toggle' || effect === 'reset' ? { do: effect } as const
    : null;
  return when && then ? [{ when, then }] : [];
}

function toNode(raw: unknown): DiagramNode | null {
  if (!isRecord(raw) || !isRecord(raw.position) || !isRecord(raw.size)) return null;
  const { id, artifactType, label, notes, parentId, props, locked } = raw;
  const { x, y } = raw.position;
  const { width, height } = raw.size;
  if (typeof id !== 'string' || typeof artifactType !== 'string' || typeof label !== 'string') return null;
  if (![x, y, width, height].every(isFiniteNumber)) return null;
  if (parentId !== null && typeof parentId !== 'string') return null;
  return {
    id,
    artifactType,
    label,
    position: { x: x as number, y: y as number },
    size: { width: width as number, height: height as number },
    parentId,
    props: isRecord(props) ? props : {},
    notes: typeof notes === 'string' ? notes : '',
    locked: locked === true,
  };
}

function toEdge(raw: unknown): DiagramEdge | null {
  if (!isRecord(raw)) return null;
  const { id, artifactType, sourceId, targetId, guard, label, routing, waypoints, lineStyle, props } = raw;
  if (![id, artifactType, sourceId, targetId].every((value) => typeof value === 'string')) return null;
  if (guard !== null && typeof guard !== 'string') return null;
  const validWaypoints = Array.isArray(waypoints)
    ? waypoints.filter((point): point is { x: number; y: number } => isRecord(point) && isFiniteNumber(point.x) && isFiniteNumber(point.y))
    : [];
  return {
    id: id as string,
    artifactType: artifactType as string,
    sourceId: sourceId as string,
    targetId: targetId as string,
    guard,
    label: typeof label === 'string' ? label : '',
    routing: ROUTINGS.includes(routing as EdgeRouting) ? (routing as EdgeRouting) : DEFAULT_EDGE_SHAPE.routing,
    waypoints: validWaypoints.map((point) => ({ x: point.x, y: point.y })),
    lineStyle: LINE_STYLES.includes(lineStyle as LineStyle) ? (lineStyle as LineStyle) : null,
    props: isRecord(props) ? props : {},
  };
}

const VARIABLE_TYPES: DiagramVariable['type'][] = ['number', 'text', 'boolean'];
const ROUTINGS: EdgeRouting[] = ['orthogonal', 'straight', 'curved'];
const LINE_STYLES: LineStyle[] = ['solid', 'dashed', 'dotted'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function fail(error: string): ParseResult {
  return { ok: false, error };
}
