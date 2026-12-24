import { PALETTE, readEdgeColor, withEdgeColor, type DiagramEdge } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { commonValue } from '@/ui/selection/selectionSummary';
import { FieldGroup } from './formFields';

export interface Swatch {
  value: string;
  label: string;
  /** Color CSS de la muestra; 'transparent' se dibuja tachada. */
  swatch?: string;
}

/** Muestras de color de las que se elige una. value null = varios valores distintos: ninguna marcada. */
export function ColorSwatches({ label, hint, value, options, onChange }: { label: string; hint?: string; value: string | null; options: readonly Swatch[]; onChange: (value: string) => void }) {
  return (
    <FieldGroup label={label} hint={hint}>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            aria-label={option.label}
            title={option.label}
            onClick={() => onChange(option.value)}
            className={`flex size-6.5 items-center justify-center rounded-full border border-ink-400/50 transition-shadow ${
              value === option.value ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'hover:ring-2 hover:ring-accent/30'
            }`}
            style={{ background: option.swatch }}
          >
            {option.swatch === 'transparent' && <span className="h-px w-5 -rotate-45 bg-ink-400" aria-hidden />}
          </button>
        ))}
      </div>
    </FieldGroup>
  );
}

const THEME_COLOR = 'theme';
const EDGE_SWATCHES: readonly Swatch[] = [
  { value: THEME_COLOR, label: 'Normal', swatch: 'var(--color-edge)' },
  ...PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: css })),
];

/** Color de una o varias flechas, sean del tipo que sean. */
export function EdgeColorField({ edges }: { edges: readonly DiagramEdge[] }) {
  return (
    <ColorSwatches
      label="Color"
      value={commonValue(edges.map((edge) => readEdgeColor(edge)?.id ?? THEME_COLOR))}
      options={EDGE_SWATCHES}
      onChange={(value) =>
        useDiagramStore.getState().updateEdges(edges.map((edge) => ({ id: edge.id, patch: { props: withEdgeColor(edge, value === THEME_COLOR ? null : value) } })))
      }
    />
  );
}
