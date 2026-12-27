import type { Diagram } from '@/core/model';
import type { DiagramModule, EdgeKind } from '@/core/registry';
import { narrateRelations } from '@/diagrams/shared/simpleModule';
import { freeArtifacts } from './artifacts';
import { borrowTools } from './borrowedTools';
import { initialFreeEdge, resolveFreeConnection, type ToolSource } from './connections';
import { freeGuide } from './guide';
import { freeHowTo } from './howTo';
import { freeEdgeKinds, freeNodeKinds } from './nodeKinds';
import { FREE_ATTACHMENT_TOOLS, FREE_QUICK_TOOLS } from './shortcutTools';
import { freeTemplates } from './templates';

/**
 * Módulo del diagrama libre: formas, texto y ecuaciones propias, más las
 * herramientas de los módulos que recibe. No tiene reglas de validación.
 */
export function createFreeModule(otherModules: readonly DiagramModule[]): DiagramModule {
  const borrowed = otherModules.map((module) => ({ module, ...borrowTools(module) }));
  const sources: ToolSource[] = borrowed.map(({ module, group }) => ({ module, group }));
  const nodeKinds = Object.assign({}, freeNodeKinds, ...borrowed.map((catalog) => catalog.nodeKinds));
  const resolveConnection = (diagram: Diagram, sourceId: string, targetId: string) => resolveFreeConnection(sources, diagram, sourceId, targetId);
  const initialEdge = (diagram: Diagram, edgeType: string, sourceId: string, targetId: string) => initialFreeEdge(sources, diagram, edgeType, sourceId, targetId);

  const artifacts = [...freeArtifacts, ...borrowed.flatMap((catalog) => catalog.artifacts)];
  const edgeKinds = asFreeConnections(Object.assign({}, freeEdgeKinds, ...borrowed.map((catalog) => catalog.edgeKinds)));

  return {
    diagramType: 'free',
    displayName: 'Diagrama libre',
    artifacts,
    nodeKinds,
    edgeKinds,
    howTo: freeHowTo({ artifacts, nodeKinds, edgeKinds }),
    resolveConnection,
    initialEdge,
    rules: [],
    narrate: narrateRelations,
    templates: freeTemplates({ nodeKinds, resolveConnection, initialEdge }),
    borrowedTools: borrowed.map((catalog) => catalog.group),
    quickTools: FREE_QUICK_TOOLS,
    attachmentTools: FREE_ATTACHMENT_TOOLS,
    guide: freeGuide,
  };
}

/**
 * El texto de cualquier conexión puede ser una ecuación, y cada una puede cambiar a otra que se dibuje igual: los mensajes de
 * secuencia van a una altura fija entre líneas de vida y solo se cambian entre sí.
 */
function asFreeConnections(kinds: Record<string, EdgeKind>): Record<string, EdgeKind> {
  const typesWith = (layout: EdgeKind['layout']) => Object.keys(kinds).filter((type) => kinds[type]!.layout === layout);
  return Object.fromEntries(Object.entries(kinds).map(([type, kind]) => [type, { ...kind, richText: kind.text === 'label', switchableTo: typesWith(kind.layout) }]));
}
