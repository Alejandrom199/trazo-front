import { isLooseEnd, LOOSE_END_TYPE, type Diagram } from '@/core/model';
import { FreeArtifact } from './artifactTypes';

/**
 * Elementos generales: las formas, textos, ecuaciones, anotaciones y flechas del
 * diagrama libre, que también se pueden usar en los demás tipos de diagrama. Allí
 * acompañan al dibujo pero no forman parte del modelo.
 */
const GENERAL_TYPES: ReadonlySet<string> = new Set([...Object.values(FreeArtifact), LOOSE_END_TYPE]);

export const isGeneralType = (artifactType: string): boolean => GENERAL_TYPES.has(artifactType);

const cache = new WeakMap<Diagram, Diagram>();

/**
 * El diagrama como lo entiende su notación: sin los elementos generales ni las flechas que
 * los tocan o que quedaron sueltas. Es lo que se valida, se narra, se recorre y se exporta.
 */
export function withoutGeneralElements(diagram: Diagram): Diagram {
  if (!diagram.nodes.some((node) => isGeneralType(node.artifactType)) && !diagram.edges.some((edge) => isGeneralType(edge.artifactType))) return diagram;
  const known = cache.get(diagram);
  if (known) return known;
  const nodes = diagram.nodes.filter((node) => !isGeneralType(node.artifactType) && !isLooseEnd(node));
  const kept = new Set(nodes.map((node) => node.id));
  const edges = diagram.edges.filter((edge) => !isGeneralType(edge.artifactType) && kept.has(edge.sourceId) && kept.has(edge.targetId));
  const result = { ...diagram, nodes, edges };
  cache.set(diagram, result);
  return result;
}
