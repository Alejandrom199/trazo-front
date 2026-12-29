import { faPen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { TEXT_FORMATS } from '@/canvas/textFormat';
import { hasMark, isEquationRun, readRichText, withMark, withRichText, type DiagramNode, type RichRun, type TextMarks } from '@/core/model';
import type { NodeKind } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { RichText } from '@/diagrams/shared/RichText';
import { EquationButton } from './EquationButton';
import { Field, FieldGroup, TextInput } from './formFields';

/** Texto de un elemento; si es una ecuación, con el botón que abre el editor de símbolos, y si admite formato, con sus controles. */
export function LabelField({ node, kind, caption = kind.labelCaption ?? 'Nombre' }: { node: DiagramNode; kind: NodeKind; caption?: string }) {
  if (kind.richText) return <RichLabelField node={node} base={kind.richText.base} caption={caption} />;
  return (
    <div className="space-y-1.5">
      <Field label={caption}>
        <TextInput value={node.label} onCommit={(label) => useDiagramStore.getState().updateNode(node.id, { label })} />
      </Field>
      {kind.labelEditor === 'equation' && <EquationButton onClick={() => useDiagramStore.getState().startEditing(node.id)} />}
    </div>
  );
}

/**
 * Un texto con formato. Si todo lleva el mismo, se escribe aquí; con formatos mezclados o
 * ecuaciones se muestra tal como se ve y se edita en el lienzo, para no perderlos.
 */
function RichLabelField({ node, base, caption }: { node: DiagramNode; base: TextMarks; caption: string }) {
  const runs = readRichText(node, base);
  const [first] = runs;
  const isUniform = runs.length <= 1 && (!first || !isEquationRun(first));
  const save = (next: readonly RichRun[]) => useDiagramStore.getState().updateNode(node.id, withRichText(node, next, base));
  const editOnCanvas = () => useDiagramStore.getState().startEditing(node.id);

  return (
    <FieldGroup label={caption}>
      <div className="space-y-1.5">
        {isUniform ? (
          <TextInput value={node.label} label={caption} multiline enterBreaks allowTab onCommit={(text) => save([{ ...(first ?? base), text }])} />
        ) : (
          <button type="button" onClick={editOnCanvas} title="Editar en el lienzo" className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-left text-sm text-ink-900 hover:border-accent/50">
            <RichText node={node} base={base} />
          </button>
        )}
        <div className="flex gap-1.5">
          {TEXT_FORMATS.map(({ mark, label, icon }) => {
            const on = hasMark(runs, mark);
            return (
              <button
                key={mark}
                type="button"
                aria-label={label}
                aria-pressed={on}
                title={label}
                disabled={!node.label}
                onClick={() => save(withMark(runs, mark, !on))}
                className={`flex size-8 shrink-0 items-center justify-center rounded-lg border text-xs disabled:opacity-40 ${on ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line text-ink-600 hover:border-accent/50 hover:text-accent'}`}
              >
                <FontAwesomeIcon icon={icon} />
              </button>
            );
          })}
          <button type="button" onClick={editOnCanvas} title="Dar formato a una parte o intercalar ecuaciones" className="flex h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-line text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent">
            <FontAwesomeIcon icon={faPen} className="text-[10px]" />
            En el lienzo
          </button>
        </div>
      </div>
    </FieldGroup>
  );
}
