import type { CSSProperties, ReactNode } from 'react';
import { readNumberProperty, readSelectProperty, type ArtifactNodeProps, type PolygonPoints } from '@/core/registry';
import { spacingOf, spacingStyle } from '@/diagrams/shared/letterSpacing';
import { centeredLabelClass, STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import { chosenStroke, fillColor, lineDirection, lineStroke, lineTips, shapeFontSize } from '../properties';

interface Box {
  width: number;
  height: number;
}

/** Aire para que el trazo no se salga de la caja. */
const INSET = 1;

/** Figura SVG al tamaño del nodo con su texto centrado. `labelTop` baja el texto (fracción del alto). */
function shape(draw: (box: Box) => ReactNode, labelTop = 0) {
  return function FreeShape({ node, selected, label }: ArtifactNodeProps) {
    const { width, height } = node.size;
    const style: CSSProperties = { fill: fillColor(node), stroke: chosenStroke(node) ?? strokeFor(selected) };
    return (
      <div className="relative size-full">
        <svg width={width} height={height} style={style} strokeWidth={STROKE_WIDTH} strokeLinejoin="round" className="absolute inset-0 overflow-visible">
          {draw({ width, height })}
        </svg>
        {/* `left` compensa el espacio que queda tras la última letra, para que el texto siga centrado. */}
        <div className={centeredLabelClass} style={{ top: `${labelTop * 100}%`, left: `${spacingOf(node)}em`, fontSize: readNumberProperty(node, shapeFontSize), ...spacingStyle(node) }}>
          {label}
        </div>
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
  shape(({ width, height }) => {
    const toPixels = ([x, y]: readonly [number, number]) => `${INSET + x * (width - INSET * 2)},${INSET + y * (height - INSET * 2)}`;
    return <polygon points={points.map(toPixels).join(' ')} />;
  }, labelTop);

/** Alto de la tapa del cilindro, en proporción a la figura. */
const lidOf = ({ width, height }: Box) => Math.min(width * 0.12, height * 0.18);

export const CylinderShape = shape((box) => {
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
}, 0.15);

export const CloudShape = shape(({ width, height }) => (
  <path
    // Contorno dibujado en una caja de 100 × 60; el trazo no se deforma al estirarla.
    transform={`scale(${width / 100} ${height / 60})`}
    vectorEffect="non-scaling-stroke"
    d="M25 57 A17 17 0 0 1 15 27 A17 17 0 0 1 36 11 A20 20 0 0 1 70 13 A15 15 0 0 1 88 31 A14 14 0 0 1 80 57 Z"
  />
));

/** Largo de los trazos de una punta de flecha y su apertura. */
const TIP_LENGTH = 9;
const TIP_ANGLE = Math.PI / 7;

type Point = { x: number; y: number };

function tipPath(tip: Point, from: Point): string {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const wing = (turn: number) => `${tip.x - TIP_LENGTH * Math.cos(angle + turn)} ${tip.y - TIP_LENGTH * Math.sin(angle + turn)}`;
  return `M${wing(TIP_ANGLE)} L${tip.x} ${tip.y} L${wing(-TIP_ANGLE)}`;
}

function lineEnds(direction: string, { width: w, height: h }: Box): [Point, Point] {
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
