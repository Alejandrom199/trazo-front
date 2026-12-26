import type { DiagramModule } from '@/core/registry';
import { neuralArtifacts } from './artifacts';
import { resolveNeuralConnection } from './connections';
import { neuralGuide } from './guide';
import { narrateNeural } from './narrator';
import { describeLayers } from './network';
import { neuralEdgeKinds, neuralNodeKinds } from './nodeKinds';
import { neuralRules } from './rules';
import { neuralTemplates } from './templates';
import { neuralWalkthrough } from './walkthrough';

/** Módulo de la red neuronal profunda, capa por capa. No es UML: va en «Inteligencia artificial». */
export const neuralModule: DiagramModule = {
  diagramType: 'neural',
  autoLayout: 'LR',
  displayName: 'Red neuronal (deep learning)',
  artifacts: neuralArtifacts,
  nodeKinds: neuralNodeKinds,
  edgeKinds: neuralEdgeKinds,
  resolveConnection: resolveNeuralConnection,
  rules: neuralRules,
  narrate: narrateNeural,
  describeNodes: describeLayers,
  walkthrough: neuralWalkthrough,
  templates: neuralTemplates,
  guide: neuralGuide,
};
