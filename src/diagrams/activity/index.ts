import type { DiagramModule } from '@/core/registry';
import { activityArtifacts } from './artifacts';
import { ActivityArtifact as A, FLOW_EDGE_TYPES } from './artifactTypes';
import { resolveActivityConnection } from './connections';
import { activityGuide } from './guide';
import { activityHowTo } from './howTo';
import { narrateActivity } from './narrator';
import { activityEdgeKinds, activityNodeKinds } from './nodeKinds';
import { activityRules } from './rules';
import { activityTemplates } from './templates';
import { activityWalkthrough } from './walkthrough';

/** Módulo del Diagrama de Actividades (UML 2.5). */
export const activityModule: DiagramModule = {
  diagramType: 'activity',
  displayName: 'Diagrama de actividades',
  artifacts: activityArtifacts,
  nodeKinds: activityNodeKinds,
  edgeKinds: activityEdgeKinds,
  resolveConnection: resolveActivityConnection,
  rules: activityRules,
  narrate: narrateActivity,
  walkthrough: activityWalkthrough,
  variables: {
    stops: [A.action, A.callBehavior, A.objectNode, A.sendSignal, A.acceptEvent, A.decision, A.merge, A.fork, A.join, A.activityFinal, A.flowFinal],
    decisions: [A.decision],
    exits: [...FLOW_EDGE_TYPES],
  },
  templates: activityTemplates,
  howTo: activityHowTo,
  guide: activityGuide,
};
