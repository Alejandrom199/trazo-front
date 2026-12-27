import type { Diagram, DiagramNode, FrameScene } from '@/core/model';
import type { HowTo, HowToPath, HowToStep, Storyboard } from './diagramModule';

/**
 * «Cómo se hace» sobre un diagrama concreto: qué camino sigue, qué se ve en cada paso y cuáles
 * ya están hechos. Todo son funciones puras: ni los pasos ni lo que se oculta se guardan.
 */

const stepIndexOf = (path: HowToPath, artifactType: string): number => path.steps.findIndex((step) => step.artifactTypes.includes(artifactType));

/** El camino que sigue el diagrama: el que explica más de sus figuras; si empatan (p. ej. vacío), el primero. */
export function pathFor({ paths }: HowTo, diagram: Diagram, chosenId: string | null = null): HowToPath {
  const chosen = paths.find((path) => path.id === chosenId);
  if (chosen) return chosen;
  const explained = (path: HowToPath) => diagram.nodes.filter((node) => stepIndexOf(path, node.artifactType) >= 0).length;
  return paths.reduce((best, path) => (explained(path) > explained(best) ? path : best));
}

/** El paso en el que entra una figura; las que no son de ningún paso (p. ej. una nota) no lo tienen. */
export function stepOfNode(path: HowToPath, node: DiagramNode): number | null {
  const index = stepIndexOf(path, node.artifactType);
  return index < 0 ? null : index;
}

export const isStepDone = (step: HowToStep, diagram: Diagram): boolean =>
  [...diagram.nodes, ...diagram.edges].some((element) => step.artifactTypes.includes(element.artifactType));

/** Lo que todavía no ha llegado en ese paso: lo de los pasos siguientes, lo que va dentro de ello y las flechas que lo unen. */
export function pendingAt(path: HowToPath, diagram: Diagram, index: number): { nodeIds: Set<string>; edgeIds: Set<string> } {
  const isLater = (artifactType: string) => stepIndexOf(path, artifactType) > index;
  const byId = new Map(diagram.nodes.map((node) => [node.id, node]));
  const isPending = (node: DiagramNode | undefined): boolean => node !== undefined && (isLater(node.artifactType) || isPending(byId.get(node.parentId ?? '')));
  const nodeIds = new Set(diagram.nodes.filter(isPending).map((node) => node.id));
  const edges = diagram.edges.filter((edge) => isLater(edge.artifactType) || nodeIds.has(edge.sourceId) || nodeIds.has(edge.targetId));
  return { nodeIds, edgeIds: new Set(edges.map((edge) => edge.id)) };
}

/** El diagrama terminado y, después, un cuadro por cada paso que tiene algo dibujado. */
export function howToScenes(path: HowToPath, diagram: Diagram): FrameScene[] {
  const { nodes, edges, groups, variables } = diagram;
  const steps = path.steps.flatMap((step, index) => {
    if (!isStepDone(step, diagram)) return [];
    const pending = pendingAt(path, diagram, index);
    const content = { nodes: nodes.filter((node) => !pending.nodeIds.has(node.id)), edges: edges.filter((edge) => !pending.edgeIds.has(edge.id)), groups, variables };
    return [{ name: step.title, note: step.why, content }];
  });
  return [{ name: 'Diagrama', note: '', content: { nodes, edges, groups, variables } }, ...steps];
}

/** Ofrece esos pasos en el panel de cuadros, para quedarse con ellos y cambiarlos a mano. */
export const howToStoryboard = (howTo: HowTo): Storyboard => ({
  title: 'Los pasos de «Cómo se hace»',
  text: 'Guarda cada paso como un cuadro tuyo: puedes cambiarlo, quitarlo o elegirlo como el limpio.',
  scenes: (diagram) => (diagram.nodes.length === 0 ? null : howToScenes(pathFor(howTo, diagram), diagram)),
});
