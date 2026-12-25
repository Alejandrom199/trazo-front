import { readNumberProperty, readSelectProperty, type ArtifactNodeProps } from '@/core/registry';
import { STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import {
  braceSide, calloutTail, chosenInk, chosenStroke, dimensionDirection, fillColor, lineStroke, shapeFill, shapeFontSize, solidFill, textAlign, topAlign,
} from '../properties';
import { INSET, lineEnds, shapeColorsOf, ShapeLabel, tipPath } from './FreeShapes';

/** Anotaciones: piezas para comentar, señalar y numerar lo que ya está dibujado. */

/** Parte del alto que ocupa el pico del globo. */
export const TAIL = 0.22;

/** Globo de diálogo: el pico sale por la esquina elegida. */
export function CalloutShape({ node, selected, label }: ArtifactNodeProps) {
  const { width: w, height: h } = node.size;
  const tail = readSelectProperty(node, calloutTail);
  const onTop = tail.startsWith('top');
  const onRight = tail.endsWith('Right');
  const depth = h * TAIL;
  const radius = Math.min(12, h / 6);
  // Se dibuja con el pico abajo a la izquierda y se voltea: así hay un solo contorno que mantener.
  const flip = `translate(${onRight ? w : 0} ${onTop ? h : 0}) scale(${onRight ? -1 : 1} ${onTop ? -1 : 1})`;
  const bottom = h - depth;
  const right = w - INSET;
  return (
    <div className="relative size-full">
      <svg width={w} height={h} style={shapeColorsOf(node, selected)} strokeWidth={STROKE_WIDTH} strokeLinejoin="round" className="absolute inset-0 overflow-visible">
        <path
          transform={flip}
          d={`M${INSET + radius} ${INSET} H${right - radius} Q${right} ${INSET} ${right} ${INSET + radius} V${bottom - radius} Q${right} ${bottom} ${right - radius} ${bottom} H${w * 0.36} L${w * 0.14} ${h - INSET} L${w * 0.2} ${bottom} H${INSET + radius} Q${INSET} ${bottom} ${INSET} ${bottom - radius} V${INSET + radius} Q${INSET} ${INSET} ${INSET + radius} ${INSET} Z`}
        />
      </svg>
      <ShapeLabel node={node} label={label} area={onTop ? { top: TAIL } : { bottom: TAIL }} />
    </div>
  );
}

/** Esquina doblada de la nota adhesiva. */
const FOLD = 16;

/** Nota adhesiva: un papel de color con la esquina levantada. */
export function StickyNoteShape({ node, selected, label }: ArtifactNodeProps) {
  const { width: w, height: h } = node.size;
  const fold = Math.min(FOLD, w * 0.25, h * 0.25);
  const stroke = chosenStroke(node) ?? (selected ? strokeFor(true) : 'transparent');
  return (
    <div className="relative size-full" style={{ filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / 0.16))' }}>
      <svg width={w} height={h} style={{ fill: fillColor(node, shapeFill), stroke }} strokeWidth={STROKE_WIDTH} strokeLinejoin="round" className="absolute inset-0 overflow-visible">
        <path d={`M${INSET} ${INSET} H${w - INSET} V${h - fold} L${w - fold} ${h - INSET} H${INSET} Z`} />
        <path d={`M${w - INSET} ${h - fold} H${w - fold} V${h - INSET} Z`} style={{ fill: 'rgb(0 0 0 / 0.14)' }} />
      </svg>
      <ShapeLabel node={node} label={label} align={textAlign} verticalAlign={topAlign} />
    </div>
  );
}

/** Zona resaltada: va detrás de todo, para agrupar a la vista lo que tenga encima. */
export function HighlightAreaShape({ node, selected, label }: ArtifactNodeProps) {
  const { width: w, height: h } = node.size;
  return (
    <div className="relative size-full">
      <svg width={w} height={h} style={shapeColorsOf(node, selected)} strokeWidth={STROKE_WIDTH} strokeDasharray="6 5" className="absolute inset-0 overflow-visible">
        <rect x={INSET} y={INSET} width={Math.max(0, w - INSET * 2)} height={Math.max(0, h - INSET * 2)} rx={12} />
      </svg>
      <ShapeLabel node={node} label={label} align={textAlign} verticalAlign={topAlign} />
    </div>
  );
}

/** Contorno de una llave o un corchete que abarca lo que tiene a su izquierda, en una caja de `depth` × `length`. */
const bracePaths = {
  brace: (depth: number, length: number) => {
    const half = depth / 2;
    const curve = Math.min(half, length / 4);
    const middle = length / 2;
    return `M0 0 Q${half} 0 ${half} ${curve} V${middle - curve} Q${half} ${middle} ${depth} ${middle} Q${half} ${middle} ${half} ${middle + curve} V${length - curve} Q${half} ${length} 0 ${length}`;
  },
  bracket: (depth: number, length: number) => `M0 0 H${depth} V${length} H0`,
};

/** Llave o corchete: agrupa lo que tiene a un lado. */
export function braceShape(form: keyof typeof bracePaths) {
  return function BraceShape({ node, selected }: ArtifactNodeProps) {
    const { width: w, height: h } = node.size;
    const side = readSelectProperty(node, braceSide);
    const [depth, length] = side === 'left' || side === 'right' ? [w, h] : [h, w];
    const turn = { left: undefined, right: `translate(${w} 0) scale(-1 1)`, top: 'matrix(0 1 1 0 0 0)', bottom: `matrix(0 -1 1 0 0 ${h})` }[side];
    return (
      <svg width={w} height={h} className="overflow-visible" style={{ fill: 'none', stroke: chosenStroke(node, lineStroke) ?? strokeFor(selected) }} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path transform={turn} d={bracePaths[form](depth, length)} />
      </svg>
    );
  };
}

/** Cota: una medida entre dos topes, con su valor en el centro de la línea. */
export function DimensionShape({ node, selected, label }: ArtifactNodeProps) {
  const { width: w, height: h } = node.size;
  const direction = readSelectProperty(node, dimensionDirection);
  const [start, end] = lineEnds(direction, node.size);
  const stops = direction === 'vertical' ? `M0 0 H${w} M0 ${h} H${w}` : `M0 0 V${h} M${w} 0 V${h}`;
  return (
    <div className="relative size-full">
      <svg width={w} height={h} className="absolute inset-0 overflow-visible" style={{ fill: 'none', stroke: chosenStroke(node, lineStroke) ?? strokeFor(selected) }} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round">
        <path d={`${stops} M${start.x} ${start.y} L${end.x} ${end.y} ${tipPath(start, end)} ${tipPath(end, start)}`} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center leading-tight text-ink-900" style={{ fontSize: readNumberProperty(node, shapeFontSize), color: chosenInk(node) ?? undefined }}>
        {/* El fondo del lienzo interrumpe la línea detrás del número. */}
        <div className="bg-board px-1.5">{label}</div>
      </div>
    </div>
  );
}

/** Sobre un color pleno de la paleta, el texto usa el fondo del tema: claro sobre oscuro y al revés. */
const INK_ON_SOLID = 'var(--shape-fill-base)';

const markerFill = solidFill('plain');

/** Número dentro de un círculo, para ordenar pasos o remitir a una explicación. */
export function MarkerShape({ node, selected, label }: ArtifactNodeProps) {
  const radius = Math.min(node.size.width, node.size.height) / 2 - INSET;
  return (
    <div className="relative size-full">
      <svg width={node.size.width} height={node.size.height} className="absolute inset-0 overflow-visible" style={{ fill: fillColor(node, markerFill), stroke: selected ? 'var(--color-ink-900)' : 'none' }} strokeWidth={STROKE_WIDTH}>
        <circle cx={node.size.width / 2} cy={node.size.height / 2} r={radius} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center leading-none font-semibold" style={{ fontSize: readNumberProperty(node, shapeFontSize), color: chosenInk(node) ?? INK_ON_SOLID }}>
        {label}
      </div>
    </div>
  );
}

/** Dibujos de las señales, en una caja de 24 × 24. */
const SIGNALS = {
  check: 'M7 12.5 L10.5 16 L17 8.5',
  cross: 'M8 8 L16 16 M16 8 L8 16',
  warning: 'M12 6.5 V13 M12 16.8 V17',
  question: 'M9 9.2 A3 3 0 1 1 13 12 Q12 12.6 12 14 M12 17.2 V17.4',
};

/** Señal: un visto bueno, un error, un aviso o una duda. `defaultColor` es el que trae al agregarla. */
export function signalShape(signal: keyof typeof SIGNALS, defaultColor: string) {
  const property = solidFill(defaultColor);
  return function SignalShape({ node, selected }: ArtifactNodeProps) {
    return (
      <svg width={node.size.width} height={node.size.height} viewBox="0 0 24 24" className="overflow-visible">
        <circle cx={12} cy={12} r={11} style={{ fill: fillColor(node, property), stroke: selected ? 'var(--color-ink-900)' : 'none' }} strokeWidth={0.8} />
        <path d={SIGNALS[signal]} style={{ fill: 'none', stroke: INK_ON_SOLID }} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  };
}
