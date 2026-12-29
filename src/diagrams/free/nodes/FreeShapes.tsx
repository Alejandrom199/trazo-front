import type { CSSProperties, ReactNode } from 'react';
import type { DiagramNode } from '@/core/model';
import { readNumberProperty, readSelectProperty, readTextProperty, type ArtifactNodeProps, type PolygonPoints, type SelectPropertyDefinition } from '@/core/registry';
import { spacingOf, spacingStyle } from '@/diagrams/shared/letterSpacing';
import { centeredLabelClass, STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import {
  chosenInk, chosenStroke, fillColor, flexAlign, lineDirection, lineStroke, lineTips, middleAlign, shapeAlign, shapeFontSize,
  windowBarFill, windowBarTextColor, windowTitle, windowTitleAlign, windowTitleFontSize,
} from '../properties';

export interface Box {
  width: number;
  height: number;
}

/** Aire para que el trazo no se salga de la caja. */
export const INSET = 1;

/** Parte de la caja que ocupa el texto, en fracciones medidas desde cada lado. */
interface LabelArea {
  top?: number;
  bottom?: number;
}

interface LabelProps {
  node: DiagramNode;
  label: ReactNode;
  area?: LabelArea;
  align?: SelectPropertyDefinition;
  verticalAlign?: SelectPropertyDefinition;
}

/** El texto de una figura, con su tamaño, color, alineación y espaciado. */
export function ShapeLabel({ node, label, area = {}, align = shapeAlign, verticalAlign = middleAlign }: LabelProps) {
  const textAlign = readSelectProperty(node, align) as CSSProperties['textAlign'];
  const style: CSSProperties = {
    top: `${(area.top ?? 0) * 100}%`,
    bottom: `${(area.bottom ?? 0) * 100}%`,
    // Compensa el espacio que queda tras la última letra, para que el texto siga centrado.
    left: textAlign === 'center' ? `${spacingOf(node)}em` : 0,
    fontSize: readNumberProperty(node, shapeFontSize),
    color: chosenInk(node) ?? undefined,
    alignItems: flexAlign(readSelectProperty(node, verticalAlign)),
    ...spacingStyle(node),
  };
  return (
    <div className={`${centeredLabelClass} py-1.5`} style={style}>
      <div className="w-full" style={{ textAlign }}>
        {label}
      </div>
    </div>
  );
}

export const shapeColorsOf = (node: DiagramNode, selected: boolean): CSSProperties => ({ fill: fillColor(node), stroke: chosenStroke(node) ?? strokeFor(selected) });

/** Figura SVG al tamaño del nodo con su texto. `labelArea` deja libre la parte de la figura donde no cabe. */
export function shape(draw: (box: Box, node: DiagramNode) => ReactNode, labelArea?: LabelArea) {
  return function FreeShape({ node, selected, label }: ArtifactNodeProps) {
    const { width, height } = node.size;
    return (
      <div className="relative size-full">
        <svg width={width} height={height} style={shapeColorsOf(node, selected)} strokeWidth={STROKE_WIDTH} strokeLinejoin="round" className="absolute inset-0 overflow-visible">
          {draw({ width, height }, node)}
        </svg>
        <ShapeLabel node={node} label={label} area={labelArea} />
      </div>
    );
  };
}

const rectangle = (radius: number) => ({ width, height }: Box) => (
  <rect x={INSET} y={INSET} width={Math.max(0, width - INSET * 2)} height={Math.max(0, height - INSET * 2)} rx={Math.min(radius, height / 4)} />
);

export const RectangleShape = shape(rectangle(0));
export const RoundedRectangleShape = shape(rectangle(14));

export const EllipseShape = shape(({ width, height }) => (
  <ellipse cx={width / 2} cy={height / 2} rx={Math.max(0, width / 2 - INSET)} ry={Math.max(0, height / 2 - INSET)} />
));

export const polygonShape = (points: PolygonPoints, labelTop = 0) =>
  shape(
    ({ width, height }) => {
      const toPixels = ([x, y]: readonly [number, number]) => `${INSET + x * (width - INSET * 2)},${INSET + y * (height - INSET * 2)}`;
      return <polygon points={points.map(toPixels).join(' ')} />;
    },
    { top: labelTop },
  );

/** Alto de la tapa del cilindro, en proporción a la figura. */
const lidOf = ({ width, height }: Box) => Math.min(width * 0.12, height * 0.18);

export const CylinderShape = shape(
  (box) => {
    const { width: w, height: h } = box;
    const ry = lidOf(box);
    const rx = w / 2 - INSET;
    const right = w - INSET;
    return (
      <>
        <path d={`M${INSET} ${ry + INSET} V${h - ry - INSET} A${rx} ${ry} 0 0 0 ${right} ${h - ry - INSET} V${ry + INSET}`} />
        <ellipse cx={w / 2} cy={ry + INSET} rx={rx} ry={ry} />
      </>
    );
  },
  { top: 0.15 },
);

export const CloudShape = shape(({ width, height }) => (
  <path
    // Contorno dibujado en una caja de 100 × 60; el trazo no se deforma al estirarla.
    transform={`scale(${width / 100} ${height / 60})`}
    vectorEffect="non-scaling-stroke"
    d="M25 57 A17 17 0 0 1 15 27 A17 17 0 0 1 36 11 A20 20 0 0 1 70 13 A15 15 0 0 1 88 31 A14 14 0 0 1 80 57 Z"
  />
));

/** Alto de la onda del borde inferior de un documento, en proporción a la figura. */
const WAVE = 0.12;

export const DocumentShape = shape(
  ({ width: w, height: h }) => {
    const base = h * (1 - WAVE);
    return <path d={`M${INSET} ${INSET} H${w - INSET} V${base} C${w * 0.75} ${base - h * WAVE * 1.4}, ${w * 0.55} ${base - h * WAVE * 0.2}, ${w * 0.45} ${base + h * WAVE * 0.35} S${w * 0.15} ${h * 1.03}, ${INSET} ${base + h * WAVE * 0.3} Z`} />;
  },
  { bottom: WAVE },
);

/** Separación de las barras laterales de un proceso definido aparte. */
const SIDE_BAR = 0.09;

export const PredefinedProcessShape = shape((box) => (
  <>
    {rectangle(0)(box)}
    <path d={`M${box.width * SIDE_BAR} ${INSET} V${box.height - INSET} M${box.width * (1 - SIDE_BAR)} ${INSET} V${box.height - INSET}`} />
  </>
));

export const DelayShape = shape(({ width: w, height: h }) => {
  const radius = Math.min(h / 2, w / 2) - INSET;
  return <path d={`M${INSET} ${INSET} H${w - INSET - radius} A${radius} ${h / 2 - INSET} 0 0 1 ${w - INSET - radius} ${h - INSET} H${INSET} Z`} />;
});

/** Fondo de un cubo: cuánto se ve de su cara superior y lateral. */
export const CUBE_DEPTH = 0.16;

export const CubeShape = shape(
  ({ width: w, height: h }) => {
    const depth = Math.min(w, h) * CUBE_DEPTH;
    return (
      <>
        <path d={`M${INSET} ${depth} L${depth} ${INSET} H${w - INSET} V${h - depth} L${w - depth} ${h - INSET} H${INSET} Z`} />
        <path d={`M${INSET} ${depth} H${w - depth} V${h - INSET} M${w - depth} ${depth} L${w - INSET} ${INSET}`} fill="none" />
      </>
    );
  },
  { top: CUBE_DEPTH },
);

/** Alto que ocupa la silueta; debajo va el nombre. */
export const PERSON_HEIGHT = 0.72;

export const PersonShape = shape(
  ({ width: w, height: h }) => {
    const figureHeight = h * PERSON_HEIGHT;
    const head = Math.min(w * 0.2, figureHeight * 0.24);
    const shoulders = Math.min(w * 0.42, figureHeight * 0.55);
    const center = w / 2;
    const neck = head * 2 + INSET + 3;
    return (
      <>
        <circle cx={center} cy={head + INSET} r={head} />
        <path d={`M${center - shoulders} ${figureHeight} C${center - shoulders} ${neck}, ${center + shoulders} ${neck}, ${center + shoulders} ${figureHeight} Z`} />
      </>
    );
  },
  { top: PERSON_HEIGHT },
);

/** Alto base de la barra de título de una ventana. */
const TITLE_BAR = 28;
/** Los tres controles circulares de la esquina superior izquierda. */
const WINDOW_DOTS = ['var(--color-mark-red)', 'var(--color-mark-yellow)', 'var(--color-mark-green)'] as const;

/**
 * Ventana con dos zonas independientes: barra de título (con sus tres controles,
 * título, fondo y color propios) y pantalla interior debajo (nunca encima de la barra).
 */
export function WindowShape({ node, selected, label, preview }: ArtifactNodeProps) {
  const stroke = chosenStroke(node) ?? strokeFor(selected);
  const titleFontSize = readNumberProperty(node, windowTitleFontSize);
  const bar = Math.min(Math.max(TITLE_BAR, titleFontSize + 14), node.size.height * 0.45);
  const dot = Math.max(4, Math.min(8, bar * 0.28));
  const title = readTextProperty(node, windowTitle);
  const titleAlign = readSelectProperty(node, windowTitleAlign) as CSSProperties['textAlign'];
  const titleInk = chosenInk(node, windowBarTextColor, windowBarFill) ?? undefined;
  return (
    <div
      className="flex size-full flex-col overflow-hidden"
      style={{ border: `${STROKE_WIDTH}px solid ${stroke}`, borderRadius: 8 }}
    >
      <div
        className="flex shrink-0 items-center gap-2.5 px-2.5"
        style={{ height: bar, borderBottom: `${STROKE_WIDTH}px solid ${stroke}`, background: fillColor(node, windowBarFill) }}
      >
        <div className="flex shrink-0 items-center" style={{ gap: Math.max(3, Math.round(dot * 0.65)) }} aria-hidden>
          {WINDOW_DOTS.map((color) => (
            <span key={color} className="rounded-full" style={{ width: dot, height: dot, background: color }} />
          ))}
        </div>
        {!preview && (
          <div
            className="min-w-0 flex-1 truncate font-medium leading-none text-ink-900"
            style={{ fontSize: titleFontSize, textAlign: titleAlign, color: titleInk }}
          >
            {title}
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1" style={{ background: fillColor(node) }}>
        {!preview && <ShapeLabel node={node} label={label} />}
      </div>
    </div>
  );
}

/** Largo de los trazos de una punta de flecha y su apertura. */
const TIP_LENGTH = 9;
const TIP_ANGLE = Math.PI / 7;

export type Point = { x: number; y: number };

export function tipPath(tip: Point, from: Point): string {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const wing = (turn: number) => `${tip.x - TIP_LENGTH * Math.cos(angle + turn)} ${tip.y - TIP_LENGTH * Math.sin(angle + turn)}`;
  return `M${wing(TIP_ANGLE)} L${tip.x} ${tip.y} L${wing(-TIP_ANGLE)}`;
}

export function lineEnds(direction: string, { width: w, height: h }: Box): [Point, Point] {
  switch (direction) {
    case 'vertical':
      return [{ x: w / 2, y: 0 }, { x: w / 2, y: h }];
    case 'down':
      return [{ x: 0, y: 0 }, { x: w, y: h }];
    case 'up':
      return [{ x: 0, y: h }, { x: w, y: 0 }];
    default:
      return [{ x: 0, y: h / 2 }, { x: w, y: h / 2 }];
  }
}

/** Línea suelta (no une nodos): ejes, separadores, cotas. */
export function LineShape({ node, selected }: ArtifactNodeProps) {
  const [start, end] = lineEnds(readSelectProperty(node, lineDirection), node.size);
  const tips = readSelectProperty(node, lineTips);
  return (
    <svg width={node.size.width} height={node.size.height} className="overflow-visible" style={{ fill: 'none', stroke: chosenStroke(node, lineStroke) ?? strokeFor(selected) }} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${start.x} ${start.y} L${end.x} ${end.y}`} />
      {tips !== 'none' && <path d={tipPath(end, start)} />}
      {tips === 'both' && <path d={tipPath(start, end)} />}
    </svg>
  );
}
