import { useEffect, useRef, useState } from 'react';
import { PALETTE, parseColor, readEdgeColor, readMovingDot, toHex, withEdgeColor, withMovingDot, type DiagramEdge, type DotDirection } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { commonValue } from '@/ui/selection/selectionSummary';
import { FieldGroup, inputClass, SelectField } from './formFields';

export interface Swatch {
  value: string;
  label: string;
  /** Color CSS de la muestra; 'transparent' se dibuja tachada. */
  swatch?: string;
}

interface ColorSwatchesProps {
  label: string;
  hint?: string;
  /** null = varios valores distintos: ninguna marcada. */
  value: string | null;
  options: readonly Swatch[];
  /** Deja escribir además un color propio (hex, rgb o rgba). */
  allowsCustom?: boolean;
  onChange: (value: string) => void;
}

/** Muestras de color de las que se elige una y, si se admite, un color propio. */
export function ColorSwatches({ label, hint, value, options, allowsCustom = false, onChange }: ColorSwatchesProps) {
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
      {allowsCustom && <CustomColor label={label} value={parseColor(value)} onChange={onChange} />}
    </FieldGroup>
  );
}

/** Color que muestra el selector del navegador cuando todavía no hay uno propio. */
const STARTING_COLOR = '#7c3aed';

interface CustomColorProps {
  label: string;
  /** null = se usa una muestra. */
  value: string | null;
  onChange: (value: string) => void;
}

/** Un color propio: con el selector del navegador o escrito a mano. */
function CustomColor({ label, value, onChange }: CustomColorProps) {
  const [draft, setDraft] = useState(value ?? '');
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(value ?? '');
    setInvalid(false);
  }, [value]);

  const commit = () => {
    const color = parseColor(draft);
    setInvalid(draft.trim() !== '' && color === null);
    if (color && color !== value) onChange(color);
    // Escrito de otra forma (#F80) o borrado: se muestra el que está puesto.
    else if (color || !draft.trim()) setDraft(value ?? '');
  };

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        <ColorWell label={`Elegir otro color: ${label.toLowerCase()}`} value={value} onChange={onChange} />
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === 'Enter' && commit()}
          aria-label={`${label} en hex o rgba`}
          aria-invalid={invalid}
          placeholder="#7c3aed o rgba(…)"
          spellCheck={false}
          className={`${inputClass} font-mono text-xs`}
        />
      </div>
      {invalid && <p className="mt-1 text-[11px] text-danger">Ese color no es válido. Prueba con #7c3aed o rgba(124, 58, 237, 0.5).</p>}
    </div>
  );
}

function ColorWell({ label, value, onChange }: CustomColorProps) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    // El onChange de React salta con cada movimiento del selector; el evento nativo, una sola vez al
    // cerrarlo: así elegir un color es un solo paso de deshacer.
    const commit = () => latest.current(element.value);
    element.addEventListener('change', commit);
    return () => element.removeEventListener('change', commit);
  }, []);
  useEffect(() => {
    if (input.current) input.current.value = value ? toHex(value) : STARTING_COLOR;
  }, [value]);
  return (
    <span className={`relative flex size-8 shrink-0 overflow-hidden rounded-lg border border-line ${value ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : ''}`}>
      <span
        className="pointer-events-none absolute inset-0"
        style={{ background: value ?? 'conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)' }}
        aria-hidden
      />
      <input ref={input} type="color" defaultValue={STARTING_COLOR} aria-label={label} title={label} className="size-full cursor-pointer opacity-0" />
    </span>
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
      allowsCustom
      onChange={(value) =>
        useDiagramStore.getState().updateEdges(edges.map((edge) => ({ id: edge.id, patch: { props: withEdgeColor(edge, value === THEME_COLOR ? null : value) } })))
      }
    />
  );
}

const DOT_OPTIONS: { value: DotDirection | ''; label: string }[] = [
  { value: '', label: 'Ninguno' },
  { value: 'forward', label: 'Avanza hacia la punta' },
  { value: 'backward', label: 'Vuelve hacia el origen' },
];

/** Punto que recorre la flecha, para señalar por dónde va un dato o por dónde vuelve su respuesta (ver core/model/edgeMotion). */
export function EdgeMotionField({ edges }: { edges: readonly DiagramEdge[] }) {
  const move = (chosen: string) => {
    const direction = chosen === '' ? null : (chosen as DotDirection);
    useDiagramStore.getState().updateEdges(edges.map((edge) => ({ id: edge.id, patch: { props: withMovingDot(edge.props, direction) } })));
  };
  return <SelectField label="Punto en movimiento" value={commonValue(edges.map((edge) => readMovingDot(edge) ?? ''))} options={DOT_OPTIONS} onChange={move} />;
}
