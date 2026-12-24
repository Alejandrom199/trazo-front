import { edgeTypeChangePatch } from '@/canvas/applyEdgeType';
import { edgeTypeOptions } from '@/canvas/edgeTypeChoice';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { EdgeTypePicker } from './EdgeTypePicker';

/**
 * Selector del tipo de una conexión cuando el módulo admite alternativas
 * (p. ej. asociación → agregación en clases). Al cambiar, aplica también el
 * estereotipo del tipo nuevo si el texto era un estereotipo o estaba vacío.
 */
export function EdgeTypeSelect({ edgeId, artifactType, module }: { edgeId: string; artifactType: string; module: DiagramModule }) {
  const options = edgeTypeOptions(module, artifactType);
  if (options.length === 0) return null;
  const change = (edgeType: string) => {
    const { diagram, updateEdge } = useDiagramStore.getState();
    const edge = diagram?.edges.find((item) => item.id === edgeId);
    if (diagram && edge) updateEdge(edgeId, edgeTypeChangePatch(module, diagram, edge, edgeType));
  };
  return <EdgeTypePicker module={module} options={options} value={artifactType} onChange={change} />;
}
