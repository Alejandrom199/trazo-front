import type { DiagramNode } from '@/core/model';
import type { NodeKind } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { EquationButton } from './EquationButton';
import { Field, TextInput } from './formFields';

/** Texto de un elemento; si es una ecuación, con el botón que abre el editor de símbolos. */
export function LabelField({ node, kind, caption = kind.labelCaption ?? 'Nombre' }: { node: DiagramNode; kind: NodeKind; caption?: string }) {
  return (
    <div className="space-y-1.5">
      <Field label={caption}>
        <TextInput value={node.label} onCommit={(label) => useDiagramStore.getState().updateNode(node.id, { label })} />
      </Field>
      {kind.labelEditor === 'equation' && <EquationButton onClick={() => useDiagramStore.getState().startEditing(node.id)} />}
    </div>
  );
}
