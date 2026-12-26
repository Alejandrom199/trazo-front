import { LOOSE_END_TYPE, type ConnectionResult, type Diagram, type WalkthroughEngine } from '@/core/model';
import type { BorrowedToolGroup, DiagramModule, EdgeKind, NodeKind } from '@/core/registry';
import { FreeArtifact as F } from './artifactTypes';
import { freeArtifacts } from './artifacts';
import { withChosenColors } from './chosenColors';
import { isGeneralType, withoutGeneralElements } from './generalElements';
import { freeEdgeKinds, freeNodeKinds } from './nodeKinds';
import { FREE_ATTACHMENT_TOOLS, FREE_QUICK_TOOLS } from './shortcutTools';

/** Las notas se quedan fuera: cada diagrama ya trae la suya. */
const isShared = (type: string) => !(freeNodeKinds[type] ?? freeEdgeKinds[type])?.secondaryDetail;
const sharedArtifacts = freeArtifacts.filter((artifact) => isShared(artifact.type));
const sharedEdgeTypes = Object.keys(freeEdgeKinds);

const GENERAL_GROUP: BorrowedToolGroup = {
  diagramType: 'free',
  title: 'Generales',
  tools: sharedArtifacts.map(({ type }) => ({ type, originalType: type })),
};

/**
 * Un tipo de diagrama con las herramientas generales del libre, además de las suyas: formas,
 * textos, ecuaciones, anotaciones, flechas y colores propios. Sus reglas, su narración y su
 * recorrido no las ven (withoutGeneralElements): dibujar encima no cambia lo que dice el modelo.
 */
export function withGeneralTools(module: DiagramModule): DiagramModule {
  // Un mensaje de secuencia va entre dos líneas de vida a una altura fija: sus flechas no pueden quedar sueltas.
  const allowsLooseEnds = Object.values(module.edgeKinds).every((kind) => kind.layout === undefined);
  const generalNodeKinds = Object.fromEntries(Object.entries(freeNodeKinds).filter(([type]) => isShared(type) && (type !== LOOSE_END_TYPE || allowsLooseEnds)));

  return {
    ...module,
    artifacts: [...module.artifacts, ...sharedArtifacts.map((artifact) => ({ ...artifact, diagramType: module.diagramType }))],
    nodeKinds: { ...mapValues(module.nodeKinds, ownNode), ...generalNodeKinds },
    edgeKinds: { ...mapValues(module.edgeKinds, ownEdge), ...mapValues(freeEdgeKinds, generalEdge) },
    resolveConnection: (diagram, sourceId, targetId) => generalConnection(module, diagram, sourceId, targetId) ?? module.resolveConnection(withoutGeneralElements(diagram), sourceId, targetId),
    initialEdge: (diagram, edgeType, sourceId, targetId) =>
      (isGeneralType(edgeType) ? undefined : module.initialEdge?.(withoutGeneralElements(diagram), edgeType, sourceId, targetId)) ?? { label: '', props: {} },
    rules: module.rules.map((rule) => ({ ...rule, check: (diagram) => rule.check(withoutGeneralElements(diagram)) })),
    narrate: (diagram) => module.narrate(withoutGeneralElements(diagram)),
    ...(module.describeNodes ? { describeNodes: (diagram: Diagram) => module.describeNodes!(withoutGeneralElements(diagram)) } : {}),
    ...(module.walkthrough ? { walkthrough: overOwnElements(module.walkthrough) } : {}),
    borrowedTools: [GENERAL_GROUP],
    quickTools: FREE_QUICK_TOOLS,
    attachmentTools: FREE_ATTACHMENT_TOOLS,
  };
}

const mapValues = <T>(record: Record<string, T>, change: (value: T, key: string) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, change(value, key)]));

const ownNode = (kind: NodeKind, type: string): NodeKind => (kind.secondaryDetail ? kind : withChosenColors(kind, type));

/** Su texto puede ser una ecuación y, si no va a una altura fija, se puede cambiar por una flecha general. */
const ownEdge = (kind: EdgeKind): EdgeKind => ({
  ...kind,
  richText: kind.text === 'label',
  ...(kind.layout || kind.secondaryDetail ? {} : { switchableTo: [...(kind.switchableTo ?? []), ...sharedEdgeTypes] }),
});

const generalEdge = (kind: EdgeKind): EdgeKind => ({ ...kind, richText: true, switchableTo: sharedEdgeTypes });

/** Con un elemento general en un extremo la une una flecha general; null si los dos son del diagrama. */
function generalConnection(module: DiagramModule, diagram: Diagram, sourceId: string, targetId: string): ConnectionResult | null {
  const ends = [sourceId, targetId].map((id) => diagram.nodes.find((node) => node.id === id));
  if (!ends.some((node) => node && isGeneralType(node.artifactType))) return null;
  if (sourceId === targetId) return { allowed: false, reason: 'Este elemento no se puede conectar consigo mismo.' };
  const touchesNote = ends.some((node) => node && module.nodeKinds[node.artifactType]?.secondaryDetail);
  return { allowed: true, edgeType: touchesNote ? F.dashedLine : F.arrow };
}

function overOwnElements({ start, step, resumeCall, outcomes, situation, readings, ...notes }: WalkthroughEngine): WalkthroughEngine {
  return {
    ...notes,
    start: (diagram, facts) => start(withoutGeneralElements(diagram), facts),
    step: (diagram, state, chosenEdgeId) => step(withoutGeneralElements(diagram), state, chosenEdgeId),
    ...(resumeCall ? { resumeCall: (diagram, state, how, result) => resumeCall(withoutGeneralElements(diagram), state, how, result) } : {}),
    ...(situation ? { situation: (diagram, state) => situation(withoutGeneralElements(diagram), state) } : {}),
    ...(readings ? { readings: (diagram, state) => readings(withoutGeneralElements(diagram), state) } : {}),
    ...(outcomes ? { outcomes: (diagram) => outcomes(withoutGeneralElements(diagram)) } : {}),
  };
}
