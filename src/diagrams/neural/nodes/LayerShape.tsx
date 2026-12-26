import type { ReactNode } from 'react';
import type { ArtifactNodeProps } from '@/core/registry';
import { SHAPE_FILL, STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import { NeuralArtifact as N } from '../artifactTypes';
import { LAYERS } from '../layers';

/**
 * Una capa: tarjeta con el símbolo de lo que hace, su nombre, cómo está configurada y la
 * forma del dato que sale. El color de la franja dice de qué familia es. En miniatura solo
 * va el símbolo.
 */
export function LayerShape({ node, selected, label, detail, preview }: ArtifactNodeProps) {
  const { color, symbol } = LOOK[node.artifactType] ?? LOOK[N.dense]!;
  const card = { border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}`, background: SHAPE_FILL };
  if (preview) {
    return (
      <div className="relative size-full overflow-hidden rounded-md" style={card}>
        <Glyph color={color} className="absolute inset-0 m-auto h-[70%] max-w-[80%]">{symbol}</Glyph>
      </div>
    );
  }
  const summary = LAYERS[node.artifactType]?.summary(node) ?? '';
  return (
    <div className="relative flex size-full items-center gap-2 overflow-hidden rounded-xl pr-2 pl-3.5" style={card}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: color }} />
      <Glyph color={color} className="size-6 shrink-0">{symbol}</Glyph>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] leading-tight font-semibold text-ink-900">{label}</div>
        <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-ink-600" title={summary}>{summary}</p>
        {detail?.problem
          ? <p className="mt-1 truncate text-[11px] leading-tight font-semibold text-danger" title={detail.problem}>No encaja</p>
          : detail?.short && <p className="mt-1 truncate text-[11px] leading-tight font-semibold text-ink-900 tabular-nums" title="Forma del dato que sale">{detail.short}</p>}
      </div>
    </div>
  );
}

function Glyph({ color, className, children }: { color: string; className: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const GRAY = 'var(--color-mark-gray)';
const RED = 'var(--color-mark-red)';
const PURPLE = 'var(--color-mark-purple)';
const BLUE = 'var(--color-mark-blue)';
const TEAL = 'var(--color-mark-teal)';
const ORANGE = 'var(--color-mark-orange)';
const GREEN = 'var(--color-mark-green)';

const dots = (points: [number, number][], radius = 1.9) => points.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={radius} fill="currentColor" stroke="none" />);

/** Color de familia y símbolo de cada capa: imagen en azul, secuencia en turquesa, activación y regularización en naranja, uniones en verde. */
const LOOK: Record<string, { color: string; symbol: ReactNode }> = {
  [N.input]: { color: GRAY, symbol: <path d="M3 12h11M10 8l4 4-4 4M16 4h4v16h-4" /> },
  [N.output]: { color: GRAY, symbol: <path d="M8 4H4v16h4M10 12h11M17 8l4 4-4 4" /> },
  [N.loss]: { color: RED, symbol: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12h.01" /></> },
  [N.dense]: { color: PURPLE, symbol: <><path d="M5 6l14 0M5 6l14 12M5 18l14-12M5 18h14M5 12l14-6M5 12l14 6" strokeWidth="1" /><g color={PURPLE}>{dots([[5, 6], [5, 12], [5, 18], [19, 6], [19, 18]], 2.2)}</g></> },
  [N.conv]: { color: BLUE, symbol: <><rect x="3" y="3" width="18" height="18" rx="1.5" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" strokeWidth="1" /><rect x="3" y="3" width="12" height="12" fill={BLUE} fillOpacity="0.35" /></> },
  [N.pooling]: { color: BLUE, symbol: <><rect x="2.5" y="5" width="11" height="14" rx="1.5" /><path d="M13.5 5l5 4.5M13.5 19l5-4.5" strokeWidth="1" /><rect x="17" y="9.5" width="4.5" height="5" rx="1" fill={BLUE} /></> },
  [N.flatten]: { color: BLUE, symbol: <><rect x="2.5" y="7" width="8" height="10" rx="1" /><path d="M13 12h3" /><path d="M20 3v18" strokeWidth="3.5" strokeDasharray="2.5 4" strokeLinecap="butt" /></> },
  [N.upsample]: { color: BLUE, symbol: <><rect x="2.5" y="9.5" width="4.5" height="5" rx="1" fill={BLUE} /><path d="M7 9.5l4-4.5M7 14.5l4 4.5" strokeWidth="1" /><rect x="11" y="5" width="10.5" height="14" rx="1.5" /></> },
  [N.embedding]: { color: TEAL, symbol: <><path d="M3 5h5M3 12h5M3 19h5" strokeWidth="2.6" /><path d="M10 12h2" /><rect x="14" y="3.5" width="7" height="17" rx="1.5" /><path d="M14 9h7M14 15h7M17.5 3.5v17" strokeWidth="1" /></> },
  [N.recurrent]: { color: TEAL, symbol: <><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M16 11V7a4 4 0 0 0-8 0v1M5.5 5.5L8 8l2.5-2.5" /></> },
  [N.attention]: { color: TEAL, symbol: <><path d="M4 17C5 6 19 6 20 17M4 17c1-6 7-6 8 0M12 17c1-6 7-6 8 0" strokeWidth="1.4" /><g color={TEAL}>{dots([[4, 18], [12, 18], [20, 18]], 2.2)}</g></> },
  [N.activation]: { color: ORANGE, symbol: <path d="M3 18h8l9-13M3 21.5h18" /> },
  [N.normalization]: { color: ORANGE, symbol: <path d="M3 19c6 0 5-14 9-14s3 14 9 14M12 5v14" /> },
  [N.dropout]: { color: ORANGE, symbol: <><g color={ORANGE}>{dots([[6, 6], [18, 12], [6, 18]], 2.6)}</g><path d="M16 4l4 4M20 4l-4 4M4 10l4 4M8 10l-4 4M16 16l4 4M20 16l-4 4" /></> },
  [N.add]: { color: GREEN, symbol: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v9M7.5 12h9" /></> },
  [N.concat]: { color: GREEN, symbol: <><rect x="3" y="4" width="8" height="16" rx="1.5" fill={GREEN} fillOpacity="0.35" /><rect x="13" y="4" width="8" height="16" rx="1.5" /></> },
};
