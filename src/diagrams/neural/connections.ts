import type { ConnectionResult, Diagram, DiagramNode } from '@/core/model';
import { MERGE_TYPES, NeuralArtifact as N } from './artifactTypes';
import { readNetwork } from './network';

const reject = (reason: string): ConnectionResult => ({ allowed: false, reason });

/**
 * El dato avanza en un solo sentido: de la entrada a la salida y, al entrenar, a la
 * pérdida. Cada capa recibe un solo dato; para juntar ramas están la suma y la concatenación.
 */
export function resolveNeuralConnection(diagram: Diagram, sourceId: string, targetId: string): ConnectionResult {
  const source = diagram.nodes.find((node) => node.id === sourceId);
  const target = diagram.nodes.find((node) => node.id === targetId);
  if (!source || !target) return reject('Uno de los extremos ya no existe.');
  if (sourceId === targetId) return reject('Una capa no se conecta consigo misma: la memoria de una capa recurrente va dentro de ella.');
  if (source.artifactType === N.note || target.artifactType === N.note) return resolveNote(diagram, source, target);

  if (target.artifactType === N.input) return reject('A la entrada no le llega nada: de ahí sale el dato.');
  if (source.artifactType === N.loss) return reject('De la pérdida no sale el dato: el error vuelve por las mismas flechas.');
  if (source.artifactType === N.output && target.artifactType !== N.loss) return reject('La salida solo se une con la pérdida.');

  const { layers } = readNetwork(diagram);
  const incoming = layers.get(targetId)?.incoming ?? [];
  if (incoming.some((edge) => edge.sourceId === sourceId)) return reject('Estas capas ya están unidas.');
  if (incoming.length > 0 && !MERGE_TYPES.has(target.artifactType)) return reject('Esta capa ya recibe un dato. Para juntar ramas usa una suma o una concatenación.');
  if (leadsTo(layers, targetId, sourceId)) return reject('Formaría un ciclo, y el dato solo avanza hacia la salida.');
  return { allowed: true, edgeType: N.dataFlow };
}

function resolveNote(diagram: Diagram, source: DiagramNode, target: DiagramNode): ConnectionResult {
  if (source.artifactType === target.artifactType) return reject('Una nota no se ancla a otra nota.');
  const anchored = diagram.edges.some((edge) => [edge.sourceId, edge.targetId].includes(source.id) && [edge.sourceId, edge.targetId].includes(target.id));
  return anchored ? reject('Esta nota ya está anclada ahí.') : { allowed: true, edgeType: N.annotationLink };
}

/** Si siguiendo las flechas desde una capa se llega a otra. */
function leadsTo(layers: ReturnType<typeof readNetwork>['layers'], fromId: string, toId: string): boolean {
  const pending = [fromId];
  const seen = new Set<string>();
  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    if (id === toId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    pending.push(...(layers.get(id)?.outgoing ?? []).map((edge) => edge.targetId));
  }
  return false;
}
