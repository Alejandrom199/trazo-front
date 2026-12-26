import type { Diagram } from './diagram';
import type { Requirement } from './requirements';
import type { TestCase } from './testCases';

/**
 * Búsqueda en el contenido: dentro de los diagramas (nombres de elementos,
 * notas, propiedades como atributos u operaciones, textos y guardas de las
 * flechas, descripción) y en los requisitos y casos de prueba del proyecto.
 * Sin acentos ni mayúsculas; cada palabra de la consulta debe aparecer en el
 * mismo campo o en el mismo elemento.
 */

export type SearchHitKind = 'diagram' | 'node' | 'edge' | 'requirement' | 'testCase';

export interface SearchHit {
  kind: SearchHitKind;
  /** Diagrama donde está (para nodos, flechas y el propio diagrama). */
  diagramId?: string;
  diagramName?: string;
  /** Nodo, flecha, requisito o caso de prueba. */
  elementId?: string;
  title: string;
  /** Dónde coincidió: «nota», «atributos», «guarda»… */
  field: string;
  /** Trozo del texto alrededor de la coincidencia. */
  snippet: string;
}

export interface SearchSources {
  diagrams: Diagram[];
  requirements?: Requirement[];
  testCases?: TestCase[];
  /** Nombre legible de un tipo de elemento (para nodos sin nombre, p. ej. un estado inicial). */
  artifactName?: (diagram: Diagram, artifactType: string) => string;
}

export const MAX_SEARCH_HITS = 60;

export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Textos de las propiedades (cadenas, listas de cadenas o de objetos con texto), con el nombre de la propiedad. */
function propTexts(props: Record<string, unknown>): Array<[string, string]> {
  const texts: Array<[string, string]> = [];
  const visit = (key: string, value: unknown, depth: number) => {
    if (depth > 3) return;
    if (typeof value === 'string' && value.trim() && !/^#[0-9a-f]{3,8}$/i.test(value)) texts.push([key, value]);
    else if (Array.isArray(value)) value.forEach((item) => visit(key, item, depth + 1));
    else if (value && typeof value === 'object') Object.values(value).forEach((item) => visit(key, item, depth + 1));
  };
  for (const [key, value] of Object.entries(props)) visit(key, value, 0);
  return texts;
}

const PROP_NAMES: Record<string, string> = {
  attributes: 'atributos',
  operations: 'operaciones',
  methods: 'operaciones',
  stereotype: 'estereotipo',
  entry: 'entrada',
  exit: 'salida',
  doActivity: 'actividad',
};

function snippetAround(text: string, words: string[]): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const normalized = normalizeSearch(flat);
  const at = Math.max(0, Math.min(...words.map((word) => normalized.indexOf(word)).filter((index) => index >= 0)));
  const start = Math.max(0, at - 30);
  const end = Math.min(flat.length, at + 90);
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}

export function searchProject(sources: SearchSources, query: string, limit = MAX_SEARCH_HITS): SearchHit[] {
  const words = normalizeSearch(query).split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0 || words.join('').length < 2) return [];
  const hits: SearchHit[] = [];

  /** Coincide si todas las palabras están en los campos juntos; el campo mostrado es el primero que tiene alguna. */
  const match = (fields: Array<[string, string]>): { field: string; snippet: string } | null => {
    const all = normalizeSearch(fields.map(([, text]) => text).join(' \n '));
    if (!words.every((word) => all.includes(word))) return null;
    const best = fields.find(([, text]) => words.some((word) => normalizeSearch(text).includes(word))) ?? fields[0];
    return best ? { field: best[0], snippet: snippetAround(best[1], words) } : null;
  };

  for (const diagram of sources.diagrams) {
    const own = match([
      ['nombre del diagrama', diagram.name],
      ['descripción', diagram.description ?? ''],
    ]);
    if (own) hits.push({ kind: 'diagram', diagramId: diagram.id, diagramName: diagram.name, title: diagram.name || 'Sin título', ...own });

    // Un nombre de varias líneas (una clase con sus compartimentos) se muestra por la primera.
    const nameOf = new Map(diagram.nodes.map((node) => [node.id, node.label.split('\n')[0]?.trim() || sources.artifactName?.(diagram, node.artifactType) || 'sin nombre']));
    for (const node of diagram.nodes) {
      const found = match([
        ['nombre', node.label],
        ['nota', node.notes],
        ...propTexts(node.props).map(([key, text]): [string, string] => [PROP_NAMES[key] ?? key, text]),
      ]);
      if (found) hits.push({ kind: 'node', diagramId: diagram.id, diagramName: diagram.name, elementId: node.id, title: nameOf.get(node.id) ?? '', ...found });
    }
    for (const edge of diagram.edges) {
      const found = match([
        ['texto', edge.label],
        ['guarda', edge.guard ?? ''],
        ...propTexts(edge.props).map(([key, text]): [string, string] => [PROP_NAMES[key] ?? key, text]),
      ]);
      if (found) {
        const title = `De ${nameOf.get(edge.sourceId) ?? '?'} a ${nameOf.get(edge.targetId) ?? '?'}`;
        hits.push({ kind: 'edge', diagramId: diagram.id, diagramName: diagram.name, elementId: edge.id, title, ...found });
      }
    }
  }

  for (const requirement of sources.requirements ?? []) {
    const found = match([
      ['código', requirement.code],
      ['título', requirement.title],
      ['enunciado', requirement.description],
      ['categoría', requirement.category],
      ['detalles', requirement.details.join('\n')],
      ['origen', requirement.source],
      ['justificación', requirement.rationale],
    ]);
    if (found) hits.push({ kind: 'requirement', elementId: requirement.id, title: `${requirement.code} ${requirement.title}`.trim(), ...found });
  }
  for (const testCase of sources.testCases ?? []) {
    const found = match([
      ['código', testCase.code],
      ['título', testCase.title],
      ['dado', testCase.given],
      ['cuando', testCase.when],
      ['entonces', testCase.then],
    ]);
    if (found) {
      const diagram = sources.diagrams.find((entry) => entry.id === testCase.diagramId);
      hits.push({ kind: 'testCase', elementId: testCase.id, diagramId: testCase.diagramId, diagramName: diagram?.name, title: `${testCase.code} ${testCase.title}`.trim(), ...found });
    }
  }

  // Primero lo que coincide en el nombre, después el resto, en el orden en que aparecen.
  const rank = (hit: SearchHit) => (hit.field === 'nombre' || hit.field === 'código' || hit.field === 'título' || hit.field === 'nombre del diagrama' ? 0 : 1);
  return hits
    .map((hit, index) => ({ hit, index }))
    .sort((a, b) => rank(a.hit) - rank(b.hit) || a.index - b.index)
    .slice(0, limit)
    .map(({ hit }) => hit);
}
