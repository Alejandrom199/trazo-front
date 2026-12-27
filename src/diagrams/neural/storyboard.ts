import { addNode, contentOf, withEdgeColor, withMovingDot, type Diagram, type DiagramEdge, type DotDirection, type FrameScene } from '@/core/model';
import type { Storyboard } from '@/core/registry';
import { createId } from '@/core/utils/id';
import { NeuralArtifact as N } from './artifactTypes';
import { readLesson, type LessonStep } from './lesson';
import { lessonStep, stepName } from './lessonCard';
import { readNeurons } from './neurons';
import { neuralNodeKinds } from './nodeKinds';

/** Un cuadro por cada paso de la lección. Si la red no tiene la tarjeta «Paso a paso», la agrega debajo. */
export const neuralStoryboard: Storyboard = {
  title: 'La cuenta de la red, paso a paso',
  text: 'Un cuadro por cada paso: la ida y, si uniste el error, la vuelta (backpropagation) y el ajuste de los pesos.',
  scenes(diagram) {
    if (readNeurons(diagram).neurons.size === 0) return null;
    const whole = withLessonCard(diagram);
    const lesson = readLesson(whole);
    return typeof lesson === 'string' ? lesson : lesson.steps.map((step) => sceneOf(whole, step));
  },
};

const SIGNAL_COLORS: Record<DotDirection, string> = { forward: 'purple', backward: 'red' };

function sceneOf(diagram: Diagram, step: LessonStep): FrameScene {
  const signal = (edge: DiagramEdge): DiagramEdge => (step.edgeIds.includes(edge.id)
    ? { ...edge, props: withMovingDot(withEdgeColor(edge, SIGNAL_COLORS[step.direction]), step.direction) }
    : { ...edge, props: withMovingDot(edge.props, null) });
  return {
    name: stepName(step),
    // La tarjeta ya dice qué se calcula: aquí va la cuenta, contada.
    note: step.text,
    content: {
      ...contentOf(diagram),
      nodes: diagram.nodes.map((node) => (node.artifactType === N.lesson ? { ...node, props: { ...node.props, [lessonStep.key]: step.code } } : node)),
      edges: diagram.edges.map(signal),
    },
  };
}

/** Separación entre la red y la tarjeta que se agrega. */
const GAP = 50;

function withLessonCard(diagram: Diagram): Diagram {
  if (diagram.nodes.some((node) => node.artifactType === N.lesson)) return diagram;
  const kind = neuralNodeKinds[N.lesson]!;
  const position = {
    x: Math.min(...diagram.nodes.map((node) => node.position.x)),
    y: Math.max(...diagram.nodes.map((node) => node.position.y + node.size.height)) + GAP,
  };
  return addNode(diagram, { id: createId(), artifactType: N.lesson, label: kind.defaultLabel, position, size: kind.defaultSize, parentId: null, props: { ...kind.defaultProps }, notes: '', locked: false });
}
