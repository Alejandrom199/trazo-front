import { triggerKey, type CallOutcomes, type ChangeTrigger, type Diagram, type DiagramEdge, type DiagramNode, type ElementIds, linkedTemplateId, readLinkedDiagramId } from '@/core/model';
import { displayName, type DiagramModule } from '@/core/registry';

/** Los momentos del recorrido en que una variable puede cambiar, con las palabras con que se eligen. */

export interface ChangeMoment {
  key: string;
  trigger: ChangeTrigger;
  label: string;
}

export interface MomentGroup {
  title: string;
  moments: ChangeMoment[];
}

/** Las salidas de una decisión, sin las líneas que solo unen notas. */
export const exitsOfDecision = (diagram: Diagram, module: DiagramModule, nodeId: string): DiagramEdge[] =>
  diagram.edges.filter((edge) => edge.sourceId === nodeId && module.variables!.exits.includes(edge.artifactType));

export const decisionsOf = (diagram: Diagram, module: DiagramModule): DiagramNode[] => diagram.nodes.filter((node) => module.variables!.decisions.includes(node.artifactType));

const quoted = (name: string) => `«${name}»`;

/** «no» de «¿Credenciales válidas?»; una salida sin texto se nombra por adónde lleva. */
function exitName(diagram: Diagram, module: DiagramModule, edge: DiagramEdge, decision: DiagramNode): string {
  const text = edge.guard?.trim() || edge.label.trim();
  const target = diagram.nodes.find((node) => node.id === edge.targetId);
  return `${text ? quoted(text) : `el camino a ${target ? quoted(displayName(module, target)) : 'ninguna parte'}`} de ${quoted(displayName(module, decision))}`;
}

export function changeMoments(diagram: Diagram, module: DiagramModule, outcomesOf: CallOutcomes): MomentGroup[] {
  const moment = (trigger: ChangeTrigger, label: string): ChangeMoment => ({ key: triggerKey(trigger), trigger, label });
  const stops = diagram.nodes.filter((node) => module.variables!.stops.includes(node.artifactType));
  const groups: MomentGroup[] = [
    {
      title: 'Al salir por un camino',
      moments: decisionsOf(diagram, module).flatMap((decision) =>
        exitsOfDecision(diagram, module, decision.id).map((edge) => moment({ on: 'edge', edgeId: edge.id }, `sale por ${exitName(diagram, module, edge, decision)}`))),
    },
    { title: 'Al pasar por una figura', moments: stops.map((node) => moment({ on: 'node', nodeId: node.id }, `pasa por ${quoted(displayName(module, node))}`)) },
    {
      title: 'Al terminar un subproceso',
      moments: stops.filter((node) => module.nodeKinds[node.artifactType]?.diagramLink).flatMap((node) => {
        const call = { tokenId: 0, nodeId: node.id, diagramId: readLinkedDiagramId(node), templateId: linkedTemplateId(node.props) };
        return (outcomesOf(call)?.outcomes ?? []).map((outcome) => moment({ on: 'outcome', nodeId: node.id, outcome }, `termina ${quoted(displayName(module, node))} con ${quoted(outcome)}`));
      }),
    },
  ];
  return groups.filter((group) => group.moments.length > 0).map((group) => ({ ...group, moments: numbered(group.moments) }));
}

/** Dos figuras con el mismo nombre se distinguen por su número. */
function numbered(moments: ChangeMoment[]): ChangeMoment[] {
  const seen = new Map<string, number>();
  return moments.map((item) => {
    const times = (seen.get(item.label) ?? 0) + 1;
    seen.set(item.label, times);
    return times === 1 ? item : { ...item, label: `${item.label} (${times})` };
  });
}

/** El momento que corresponde a lo seleccionado en el lienzo, si solo hay un elemento y sirve. */
export function selectedMoment(groups: readonly MomentGroup[], selection: ElementIds): ChangeMoment | null {
  const [nodeId, edgeId] = [selection.nodeIds[0], selection.edgeIds[0]];
  if (selection.nodeIds.length + selection.edgeIds.length !== 1) return null;
  const key = triggerKey(nodeId ? { on: 'node', nodeId } : { on: 'edge', edgeId: edgeId! });
  return groups.flatMap((group) => group.moments).find((item) => item.key === key) ?? null;
}
