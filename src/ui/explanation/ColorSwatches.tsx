import { useEffect, useRef, useState } from 'react';
import { colorChannels, PALETTE, parseColor, readEdgeColor, readMovingDot, toHex, updateEdge, withAlpha, withEdgeColor, withMovingDot, type DiagramEdge, type DotDirection } from '@/core/model';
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
  /** Deja escribir además un color propio (hex, rgb o rgba) y ajustar su opacidad (A). */
  allowsCustom?: boolean;
  onChange: (value: string) => void;
  /** Al empezar y continuar un arrastre del control de opacidad (A), para agruparlo en un solo paso de deshacer. */
  onStart?: () => void;
  onLiveChange?: (value: string) => void;
}

/** Convierte cualquier color CSS pintado por el navegador (oklch, color-mix, rgb, hex…) a #rrggbb o rgba(…). */
function resolveElementColor(element: Element | null): string | null {
  if (!element || typeof document === 'undefined') return null;
  const css = getComputedStyle(element).backgroundColor;
  if (!css || css === 'transparent' || css === 'rgba(0, 0, 0, 0)') return null;
  const direct = parseColor(css);
  if (direct) return direct;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 255] = ctx.getImageData(0, 0, 1, 1).data;
  return withAlpha(`rgb(${red}, ${green}, ${blue})`, alpha / 255);
}

/** Muestras de color de las que se elige una y, si se admite, un color propio con opacidad (RGBA). */
export function ColorSwatches({ label, hint, value, options, allowsCustom = false, onChange, onStart, onLiveChange }: ColorSwatchesProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const [swatchColor, setSwatchColor] = useState<string | null>(null);
  const activeOption = options.find((option) => option.value === value);

  useEffect(() => {
    if (!allowsCustom || parseColor(value) || activeOption?.swatch === 'transparent') {
      setSwatchColor(null);
      return;
    }
    const activeButton = groupRef.current?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]') ?? null;
    setSwatchColor(resolveElementColor(activeButton));
  }, [allowsCustom, value, activeOption?.swatch]);

  const resolveActive = () => {
    const activeButton = groupRef.current?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]') ?? null;
    return resolveElementColor(activeButton);
  };

  return (
    <FieldGroup label={label} hint={hint}>
      <div ref={groupRef} role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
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
      {allowsCustom && (
        <CustomColor
          label={label}
          value={parseColor(value)}
          isTransparent={activeOption?.swatch === 'transparent'}
          swatchColor={swatchColor}
          resolveActive={resolveActive}
          onChange={onChange}
          onStart={onStart}
          onLiveChange={onLiveChange}
        />
      )}
    </FieldGroup>
  );
}

/** Color que muestra el selector del navegador cuando todavía no hay uno propio. */
const STARTING_COLOR = '#7c3aed';

interface CustomColorProps {
  label: string;
  /** null = se usa una muestra. */
  value: string | null;
  isTransparent: boolean;
  swatchColor: string | null;
  resolveActive: () => string | null;
  onChange: (value: string) => void;
  onStart?: () => void;
  onLiveChange?: (value: string) => void;
}

/** Un color propio: con el selector del navegador, escrito a mano (hex, rgb, rgba) y control de opacidad (A). */
function CustomColor({ label, value, isTransparent, swatchColor, resolveActive, onChange, onStart, onLiveChange }: CustomColorProps) {
  const [draft, setDraft] = useState(value ?? '');
  const [invalid, setInvalid] = useState(false);
  const gestureBase = useRef<string | null>(null);
  const gestureStarted = useRef(false);

  useEffect(() => {
    setDraft(value ?? '');
    setInvalid(false);
    // Si el usuario eligió otra muestra o borró el color, reinicia el color base del arrastre.
    if (!value) {
      gestureBase.current = null;
      gestureStarted.current = false;
    }
  }, [value]);

  const commit = () => {
    const color = parseColor(draft);
    setInvalid(draft.trim() !== '' && color === null);
    if (color && color !== value) onChange(color);
    // Escrito de otra forma (#F80) o borrado: se muestra el que está puesto.
    else if (color || !draft.trim()) setDraft(value ?? '');
  };

  const baseColor = gestureBase.current ?? value ?? swatchColor ?? STARTING_COLOR;
  const alpha = value ? colorChannels(value).alpha : isTransparent ? 0 : swatchColor ? colorChannels(swatchColor).alpha : 1;

  const startAlpha = () => {
    if (!gestureBase.current) gestureBase.current = value ?? resolveActive() ?? STARTING_COLOR;
    if (!gestureStarted.current) {
      onStart?.();
      gestureStarted.current = true;
    }
  };
  const changeAlpha = (nextAlpha: number) => {
    startAlpha();
    const next = withAlpha(gestureBase.current ?? baseColor, nextAlpha);
    (onLiveChange ?? onChange)(next);
  };
  const endAlpha = () => {
    gestureBase.current = null;
    gestureStarted.current = false;
  };

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        <ColorWell label={`Elegir otro color: ${label.toLowerCase()}`} value={value} alpha={alpha} onChange={onChange} />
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
      <AlphaSlider label={label} color={baseColor} alpha={alpha} onStart={startAlpha} onChange={changeAlpha} onEnd={endAlpha} />
      {invalid && <p className="mt-1 text-[11px] text-danger">Ese color no es válido. Prueba con #7c3aed o rgba(124, 58, 237, 0.5).</p>}
    </div>
  );
}

/** Control deslizante para el canal A (opacidad) de RGBA sobre una cuadrícula de transparencia. */
export function AlphaSlider({
  label,
  color,
  alpha,
  onStart,
  onChange,
  onEnd,
}: {
  label: string;
  /** Color base en #rrggbb o rgba(…) para pintar el degradado. */
  color: string;
  /** Opacidad entre 0 y 1. */
  alpha: number;
  onStart?: () => void;
  onChange: (alpha: number) => void;
  onEnd?: () => void;
}) {
  const { red, green, blue } = colorChannels(color);
  const percent = Math.round(Math.min(1, Math.max(0, alpha)) * 100);
  const track = `linear-gradient(to right, rgba(${red}, ${green}, ${blue}, 0), rgba(${red}, ${green}, ${blue}, 1)), repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%) 0 0 / 8px 8px`;
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="w-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-ink-400" title="Opacidad (canal A de RGBA)">
        A
      </span>
      <div className="relative flex h-4 flex-1 items-center rounded-full border border-line" style={{ background: track }}>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={percent}
          aria-label={`Opacidad (A): ${label.toLowerCase()}`}
          onPointerDown={onStart}
          onChange={(event) => onChange(Number(event.target.value) / 100)}
          onPointerUp={onEnd}
          onKeyUp={onEnd}
          onBlur={onEnd}
          className="trazo-alpha-slider m-0 size-full cursor-pointer appearance-none bg-transparent"
        />
      </div>
      <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-ink-600">{percent}%</span>
    </div>
  );
}

function ColorWell({ label, value, alpha, onChange }: { label: string; value: string | null; alpha: number; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef({ onChange, alpha });
  latest.current = { onChange, alpha };
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    // El onChange de React salta con cada movimiento del selector; el evento nativo, una sola vez al
    // cerrarlo: así elegir un color es un solo paso de deshacer.
    const commit = () => latest.current.onChange(withAlpha(element.value, latest.current.alpha));
    element.addEventListener('change', commit);
    return () => element.removeEventListener('change', commit);
  }, []);
  useEffect(() => {
    if (input.current) input.current.value = value ? toHex(value) : STARTING_COLOR;
  }, [value]);
  return (
    <span
      className={`relative flex size-8 shrink-0 overflow-hidden rounded-lg border border-line ${value ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : ''}`}
      style={value ? { background: 'repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%) 0 0 / 8px 8px' } : undefined}
    >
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
  const write = (value: string) =>
    useDiagramStore.getState().updateEdges(edges.map((edge) => ({ id: edge.id, patch: { props: withEdgeColor(edge, value === THEME_COLOR ? null : value) } })));
  const slide = (value: string) =>
    useDiagramStore.getState().adjustLayout((diagram) =>
      edges.reduce((current, edge) => updateEdge(current, edge.id, { props: withEdgeColor(edge, value === THEME_COLOR ? null : value) }), diagram),
    );
  return (
    <ColorSwatches
      label="Color"
      value={commonValue(edges.map((edge) => readEdgeColor(edge)?.id ?? THEME_COLOR))}
      options={EDGE_SWATCHES}
      allowsCustom
      onChange={write}
      onStart={useDiagramStore.getState().checkpoint}
      onLiveChange={slide}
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
