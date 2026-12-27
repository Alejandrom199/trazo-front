import type { DiagramModule } from '@/core/registry';
import { neuralArtifacts } from './artifacts';
import { initialNeuralEdge, resolveNeuralConnection } from './connections';
import { describeNeural, describeNeuralEdges } from './describe';
import { neuralGuide } from './guide';
import { neuralHowTo } from './howTo';
import { narrateNeural } from './narrator';
import { neuralEdgeKinds, neuralNodeKinds } from './nodeKinds';
import { neuralRules } from './rules';
import { neuralStoryboard } from './storyboard';
import { neuralTemplates } from './templates';
import { neuralWalkthrough } from './walkthrough';

/** Módulo de la red neuronal profunda, capa por capa o, si es pequeña, neurona por neurona. No es UML: va en «Inteligencia artificial». */
export const neuralModule: DiagramModule = {
  diagramType: 'neural',
  autoLayout: 'LR',
  displayName: 'Red neuronal (deep learning)',
  artifacts: neuralArtifacts,
  nodeKinds: neuralNodeKinds,
  edgeKinds: neuralEdgeKinds,
  resolveConnection: resolveNeuralConnection,
  initialEdge: (_diagram, edgeType) => initialNeuralEdge(edgeType),
  rules: neuralRules,
  narrate: narrateNeural,
  describeNodes: describeNeural,
  describeEdges: describeNeuralEdges,
  storyboard: neuralStoryboard,
  walkthrough: neuralWalkthrough,
  templates: neuralTemplates,
  howTo: neuralHowTo,
  guide: neuralGuide,
};
