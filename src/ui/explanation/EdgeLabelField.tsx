import { editEdgeEquation, setEdgeLabelFormat } from '@/canvas/edgeActions';
import { isEquationLabel, type DiagramEdge, type EdgeLabelFormat } from '@/core/model';
import { readNumberProperty, type EdgeKind } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { letterSpacing } from '@/diagrams/shared/letterSpacing';
import { EquationButton } from './EquationButton';
import { Field, FieldGroup, Segmented, SliderField, TextInput } from './formFields';

const FORMATS: { value: EdgeLabelFormat; label: string }[] = [
  { value: 'text', label: 'Texto' },
  { value: 'equation', label: 'Ecuación' },
];

/** Lo que dice una flecha: un texto o, si su tipo lo admite, una ecuación. */
export function EdgeLabelField({ edge, kind }: { edge: DiagramEdge; kind: EdgeKind }) {
  const isEquation = isEquationLabel(edge);
  return (
    <div className="space-y-2">
      <Field label={kind.textCaption ?? 'Texto'}>
        <TextInput
          value={edge.label}
          placeholder={isEquation ? 'LaTeX, p. ej. w_1 x + b' : 'p. ej. validar(usuario)'}
          onCommit={(label) => useDiagramStore.getState().updateEdge(edge.id, { label })}
        />
      </Field>
      {kind.richText && (
        <FieldGroup label="Escribir como">
          <Segmented
            value={isEquation ? 'equation' : 'text'}
            options={FORMATS}
            onChange={(format) => (format === 'equation' ? editEdgeEquation(edge.id) : setEdgeLabelFormat(edge.id, format))}
          />
        </FieldGroup>
      )}
      {isEquation && <EquationButton onClick={() => editEdgeEquation(edge.id)} />}
      {kind.richText && edge.label && (
        <SliderField
          property={letterSpacing}
          value={readNumberProperty(edge, letterSpacing)}
          onStart={useDiagramStore.getState().checkpoint}
          onChange={(value) => useDiagramStore.getState().setEdgeProps(edge.id, { ...edge.props, [letterSpacing.key]: value })}
        />
      )}
    </div>
  );
}
