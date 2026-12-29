import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { EdgeRouting, LineStyle } from '@/core/model';
import type { NumberPropertyDefinition } from '@/core/registry';
import { dashArrayFor } from '@/canvas/edgePath';

/**
 * Campos de los formularios de propiedades (un elemento o varios a la vez).
 * Cada campo confirma al pulsar Enter o al salir de él; Escape descarta lo escrito.
 */

export const ROUTING_OPTIONS: { value: EdgeRouting; label: string; icon: ReactNode }[] = [
  { value: 'orthogonal', label: 'Ortogonal', icon: <RoutingIcon d="M3 15 V8 H15 V3" /> },
  { value: 'straight', label: 'Recta', icon: <RoutingIcon d="M3 15 L9 5 L15 12" /> },
  { value: 'curved', label: 'Curva', icon: <RoutingIcon d="M3 15 C5 3, 13 3, 15 12" /> },
];

export const LINE_OPTIONS: { value: LineStyle; label: string; icon: ReactNode }[] = [
  { value: 'solid', label: 'Continua', icon: <LineIcon /> },
  { value: 'dashed', label: 'Discontinua', icon: <LineIcon dash={dashArrayFor('dashed')} /> },
  { value: 'dotted', label: 'Punteada', icon: <LineIcon dash={dashArrayFor('dotted')} round /> },
];

function RoutingIcon({ d }: { d: string }) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LineIcon({ dash, round = false }: { dash?: string; round?: boolean }) {
  return (
    <svg width={22} height={18} viewBox="0 0 22 18" aria-hidden>
      <line x1={2} y1={9} x2={20} y2={9} stroke="currentColor" strokeWidth={2} strokeDasharray={dash} strokeLinecap={round ? 'round' : 'butt'} />
    </svg>
  );
}

/** Grupo de botones excluyentes (como pestañas pequeñas). value null = ninguno marcado (valores mezclados). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T | null;
  options: { value: T; label: string; icon?: ReactNode; disabled?: boolean }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      className="grid gap-1 rounded-lg bg-canvas p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={option.disabled}
          title={option.label}
          onClick={() => onChange(option.value)}
          className={`flex min-w-0 flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            value === option.value ? 'bg-surface font-medium text-accent shadow-sm' : 'text-ink-600 hover:text-ink-900'
          }`}
        >
          {option.icon}
          {/* En un span: un texto suelto dentro de un flex no se recorta con «…». */}
          <span className="max-w-full truncate">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Como Field, pero sin <label>: para grupos de botones (una etiqueta activaría el primero). */
export function FieldGroup({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-400">{hint}</span>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-400">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:border-accent/50 focus:ring-2 focus:ring-accent/15 disabled:bg-canvas disabled:text-ink-400';

export const compactInputClass =
  'h-8 w-full min-w-0 rounded-md border border-line bg-surface px-2 text-xs text-ink-900 outline-none placeholder:text-ink-400 focus:border-accent/50 focus:ring-2 focus:ring-accent/15';

/** Enter confirma (en multilínea, Mayús+Enter salta de línea; con `enterBreaks` salta siempre y se guarda al salir); Escape descarta lo escrito. */
function useDraft<T>(value: T, onCommit: (value: T) => void, equals: (a: T, b: T) => boolean = Object.is) {
  const [draft, setDraft] = useState<{ base: T; text: T } | null>(null);
  // El borrador solo vale mientras el valor externo no cambie (p. ej. al deshacer).
  const current = draft && equals(draft.base, value) ? draft.text : value;
  return {
    current,
    change: (text: T) => setDraft({ base: value, text }),
    commit: () => {
      if (draft && !equals(draft.text, value)) onCommit(draft.text);
      setDraft(null);
    },
    discard: () => setDraft(null),
  };
}

export function TextInput({
  value,
  multiline = false,
  enterBreaks = false,
  allowTab = false,
  placeholder,
  label,
  compact = false,
  onCommit,
}: {
  value: string;
  multiline?: boolean;
  enterBreaks?: boolean;
  /** En multilínea, Tab inserta una tabulación (y Mayús+Tab la quita) en lugar de cambiar de campo. */
  allowTab?: boolean;
  placeholder?: string;
  /** Nombre accesible, si no va dentro de un <Field>. */
  label?: string;
  /** Más bajo, para ir dentro de una tarjeta junto a otros controles. */
  compact?: boolean;
  onCommit: (value: string) => void;
}) {
  const draft = useDraft(value, (text) => onCommit(allowTab ? text.replace(/^[ \n\r]+|[ \n\r]+$/g, '') : text.trim()));
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      draft.discard();
    }
    if (event.key === 'Enter' && !(multiline && (event.shiftKey || (enterBreaks && !event.ctrlKey)))) {
      event.preventDefault();
      draft.commit();
    }
    if (allowTab && multiline && event.key === 'Tab') {
      event.preventDefault();
      const target = event.currentTarget;
      const text = draft.current;
      const start = target.selectionStart ?? text.length;
      const end = target.selectionEnd ?? start;
      if (event.shiftKey) {
        if (start > 0 && text[start - 1] === '\t') {
          draft.change(text.slice(0, start - 1) + text.slice(start));
          requestAnimationFrame(() => target.setSelectionRange(start - 1, Math.max(start - 1, end - 1)));
        }
      } else {
        draft.change(`${text.slice(0, start)}\t${text.slice(end)}`);
        requestAnimationFrame(() => target.setSelectionRange(start + 1, start + 1));
      }
    }
  };
  const shared = {
    value: draft.current,
    placeholder,
    'aria-label': label,
    onChange: (event: { target: { value: string } }) => draft.change(event.target.value),
    onBlur: draft.commit,
    onKeyDown,
    style: allowTab && multiline ? { tabSize: 4 } : undefined,
    className: compact ? compactInputClass : inputClass,
  };
  return multiline ? <textarea rows={3} {...shared} className={`${inputClass} resize-none`} /> : <input {...shared} />;
}

/**
 * Barra para un número que se elige a ojo. Cambia en vivo: `onStart` avisa al empezar cada
 * gesto (un arrastre, una tecla mantenida) para que entero sea un solo paso de deshacer.
 */
export function SliderField({
  property: { label, min, max, defaultValue, unit = '', sliderEnds },
  value,
  onStart,
  onChange,
}: {
  property: NumberPropertyDefinition;
  /** null = valores mezclados. */
  value: number | null;
  onStart: () => void;
  onChange: (value: number) => void;
}) {
  const inGesture = useRef(false);
  const endGesture = () => {
    inGesture.current = false;
  };
  const change = (next: number) => {
    if (next === value) return;
    if (!inGesture.current) onStart();
    inGesture.current = true;
    onChange(next);
  };
  const reset = () => {
    endGesture();
    change(defaultValue);
    endGesture();
  };
  return (
    <div>
      <div className="mb-1 flex h-5 items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</span>
        <span className="flex items-center gap-2 text-[11px] text-ink-600">
          {value !== defaultValue && (
            <button type="button" onClick={reset} className="rounded px-1 text-accent hover:underline">
              Restablecer
            </button>
          )}
          <span className="tabular-nums">{value === null ? 'Varios' : `${value}${unit}`}</span>
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value ?? defaultValue}
        onChange={(event) => change(Number(event.target.value))}
        onPointerUp={endGesture}
        onKeyUp={endGesture}
        onBlur={endGesture}
        className="block w-full accent-[var(--color-accent)]"
      />
      {sliderEnds && (
        <div className="flex justify-between text-[11px] text-ink-400" aria-hidden>
          <span>{sliderEnds[0]}</span>
          <span>{sliderEnds[1]}</span>
        </div>
      )}
    </div>
  );
}

/** Campo numérico. value null = valores mezclados: se muestra vacío con `placeholder` ("Varios"). */
export function NumberInput({
  prefix,
  value,
  min = -Infinity,
  max = Infinity,
  disabled,
  placeholder,
  onCommit,
}: {
  prefix: string;
  value: number | null;
  min?: number;
  max?: number;
  disabled?: boolean;
  placeholder?: string;
  onCommit: (value: number) => void;
}) {
  const shown = value === null ? '' : String(Math.round(value));
  const draft = useDraft(shown, (text) => {
    const parsed = Number(text);
    if (text.trim() === '' || !Number.isFinite(parsed)) return;
    onCommit(Math.min(max, Math.max(min, parsed)));
  });
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] font-medium text-ink-400">{prefix}</span>
      <input
        type="number"
        inputMode="numeric"
        disabled={disabled}
        placeholder={placeholder}
        value={draft.current}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={draft.commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') draft.commit();
          if (event.key === 'Escape') {
            event.stopPropagation();
            draft.discard();
          }
        }}
        className={`${inputClass} pl-8 tabular-nums`}
      />
    </div>
  );
}

/** Lo que dice un campo cuando los elegidos difieren. */
export const MIXED = 'Varios';

interface SelectFieldProps {
  label: string;
  hint?: string;
  /** null si los elegidos difieren. */
  value: string | null;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

/** No puede ser el de ninguna opción: «» sí lo es en algunas. */
const MIXED_VALUE = ' ';

/** Una opción entre varias. */
export function SelectField({ label, hint, value, options, onChange }: SelectFieldProps) {
  return (
    <Field label={label} hint={hint}>
      <select value={value ?? MIXED_VALUE} onChange={(event) => onChange(event.target.value)} className={inputClass}>
        {value === null && <option value={MIXED_VALUE} disabled>{MIXED}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
