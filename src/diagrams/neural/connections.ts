import type { ConnectionResult, Diagram, DiagramEdge, DiagramNode } from '@/core/model';
import { MERGE_TYPES, NeuralArtifact as N } from './artifactTypes';
import { readNetwork } from './network';
import { readNeurons } from './neurons';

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

  if ([source, target].some((node) => READERS.has(node.artifactType))) return reject('Se llena sola con la red: no hace falta unirla.');
  if (source.artifactType === N.neuronError) return reject('El error vuelve por las mismas flechas de la ida: no hace falta dibujar su camino.');
  if (target.artifactType === N.neuronError && source.artifactType === N.neuron) return resolveTarget(diagram, sourceId, targetId);
  const neuronEnds = [source, target].filter((node) => node.artifactType === N.neuron).length;
  if (neuronEnds === 1 || target.artifactType === N.neuronError) return reject('Una neurona se une con otra neurona, y una capa con otra capa.');
  if (neuronEnds === 2) return resolveWeight(diagram, sourceId, targetId);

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

/** A una neurona le llegan todas las que haga falta: las suma. */
function resolveWeight(diagram: Diagram, sourceId: string, targetId: string): ConnectionResult {
  const { neurons } = readNeurons(diagram);
  if (neurons.get(targetId)!.incoming.some((edge) => edge.sourceId === sourceId)) return reject('Estas neuronas ya están unidas.');
  if (leadsTo(neurons, targetId, sourceId)) return reject('Formaría un ciclo, y aquí cada neurona hace su cuenta una sola vez.');
  return { allowed: true, edgeType: N.weight };
}

/** Leen toda la red: no se unen con flechas. */
const READERS: ReadonlySet<string> = new Set([N.truthTable, N.lesson]);

/** Al error llega la predicción, y la flecha lleva la respuesta correcta. */
function resolveTarget(diagram: Diagram, sourceId: string, targetId: string): ConnectionResult {
  const { neurons, targets, error } = readNeurons(diagram);
  if (error?.id !== targetId) return reject('La red ya tiene un error: une ahí también esta neurona.');
  if (targets.has(sourceId)) return reject('Esta neurona ya está unida al error.');
  if (neurons.get(sourceId)!.outgoing.length > 0) return reject('Solo la salida se compara con la respuesta correcta, y esta neurona entrega a otra.');
  return { allowed: true, edgeType: N.target };
}

/** Un peso nuevo vale 1 (deja pasar el valor tal cual), y la respuesta correcta empieza en 1. */
export const initialNeuralEdge = (edgeType: string): Pick<DiagramEdge, 'label' | 'props'> => ({ label: edgeType === N.weight || edgeType === N.target ? '1' : '', props: {} });

function resolveNote(diagram: Diagram, source: DiagramNode, target: DiagramNode): ConnectionResult {
  if (source.artifactType === target.artifactType) return reject('Una nota no se ancla a otra nota.');
  const anchored = diagram.edges.some((edge) => [edge.sourceId, edge.targetId].includes(source.id) && [edge.sourceId, edge.targetId].includes(target.id));
  return anchored ? reject('Esta nota ya está anclada ahí.') : { allowed: true, edgeType: N.annotationLink };
}

/** Si siguiendo las flechas desde una capa o una neurona se llega a otra. */
function leadsTo(layers: ReadonlyMap<string, { outgoing: DiagramEdge[] }>, fromId: string, toId: string): boolean {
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
