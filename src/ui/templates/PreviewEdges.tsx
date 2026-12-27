import { useId } from 'react';
import { isEquationLabel, isLooseEnd, readEdgeColor, readLabelOffset, type Diagram, type DiagramEdge } from '@/core/model';
import type { DiagramModule, EdgeDetail, EdgeKind } from '@/core/registry';
import type { CanvasPresentation } from '@/canvas/canvasView';
import { connectionPath } from '@/canvas/connectionPath';
import type { Rect } from '@/canvas/edgeGeometry';
import { sourceDiamondPath } from '@/canvas/edgeMarkers';
import { dashArrayFor, type EdgePath } from '@/canvas/edgePath';
import { Equation } from '@/diagrams/shared/Equation';

interface PreviewEdgesProps {
  diagram: Diagram;
  module: DiagramModule;
  rects: ReadonlyMap<string, Rect>;
  /** Lo que todavía no llega en el paso que se muestra y lo que se señala en él. */
  presentation: Pick<CanvasPresentation, 'pendingIds' | 'currentIds'>;
}

/**
 * Flechas de una vista previa que se lee, no solo se reconoce: con su punta, su rombo y su texto, como
 * en el lienzo. En una miniatura no hacen falta (ver TemplatePreview).
 */
export function PreviewEdges({ diagram, module, rects, presentation: { pendingIds, currentIds } }: PreviewEdgesProps) {
  const id = useId();
  const details = module.describeEdges?.(diagram);
  const drawn = diagram.edges.flatMap((edge) => {
    const source = rects.get(edge.sourceId);
    const target = rects.get(edge.targetId);
    return source && target ? [{ edge, kind: module.edgeKinds[edge.artifactType], path: connectionPath(diagram, module, edge, source, target) }] : [];
  });
  const fade = (edge: DiagramEdge) => `transition-opacity duration-300 motion-reduce:transition-none ${pendingIds.has(edge.id) ? 'opacity-0' : ''}`;

  return (
    <>
      <svg className="absolute top-0 left-0 overflow-visible" width={1} height={1}>
        {drawn.map(({ edge, kind, path }, index) => {
          const isCurrent = currentIds.has(edge.id);
          const color = isCurrent ? 'var(--color-accent)' : (readEdgeColor(edge)?.css ?? 'var(--color-edge)');
          const [start, toward] = [path.controlPoints[0], path.sourceHeading];
          const markerId = `${id}-${index}`;
          return (
            <g key={edge.id} className={fade(edge)}>
              {kind?.arrow && <Arrowhead id={markerId} arrow={kind.arrow} color={color} />}
              <path
                d={path.d}
                style={{ fill: 'none', stroke: color }}
                strokeWidth={isCurrent ? 2.5 : 1.5}
                strokeDasharray={dashArrayFor(edge.lineStyle ?? (kind?.dashed ? 'dashed' : 'solid'))}
                markerEnd={kind?.arrow && !endsLoose(diagram, edge) ? `url(#${markerId})` : undefined}
              />
              {kind?.sourceMarker && start && toward && <path d={sourceDiamondPath(start, toward)} strokeWidth={1.2} strokeLinejoin="round" style={{ stroke: color, fill: kind.sourceMarker === 'diamond-filled' ? color : 'var(--color-board)' }} />}
            </g>
          );
        })}
      </svg>
      {drawn.map(({ edge, kind, path }) => <EdgeLabel key={edge.id} edge={edge} kind={kind} path={path} detail={details?.get(edge.id)} className={fade(edge)} />)}
    </>
  );
}

const endsLoose = (diagram: Diagram, edge: DiagramEdge) => diagram.nodes.some((node) => node.id === edge.targetId && isLooseEnd(node));

function Arrowhead({ id, arrow, color }: { id: string; arrow: NonNullable<EdgeKind['arrow']>; color: string }) {
  const fill = arrow === 'open' ? 'none' : arrow === 'filled' ? color : 'var(--color-board)';
  return (
    <marker id={id} markerWidth="12" markerHeight="12" refX="10.5" refY="6" orient="auto" markerUnits="userSpaceOnUse">
      <path d={arrow === 'open' ? 'M3 2 L10.5 6 L3 10' : 'M1.5 1.5 L10.5 6 L1.5 10.5 Z'} style={{ fill, stroke: color }} strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
    </marker>
  );
}

function EdgeLabel({ edge, kind, path, detail, className }: { edge: DiagramEdge; kind: EdgeKind | undefined; path: EdgePath; detail: EdgeDetail | undefined; className: string }) {
  const value = kind?.text === 'guard' ? edge.guard && `[${edge.guard}]` : kind?.text && edge.label;
  if (!value) return null;
  const offset = readLabelOffset(edge);
  const isAbove = kind?.layout === 'horizontal';
  const position = { x: path.label.x + offset.x, y: path.label.y + offset.y - (isAbove ? 2 : 0) };
  return (
    <div
      className={`absolute top-0 left-0 rounded-md px-1.5 py-0.5 text-center text-xs whitespace-nowrap ${isAbove ? 'text-ink-900' : 'bg-board text-ink-600'} ${className}`}
      style={{ transform: `translate(-50%, ${isAbove ? '-100%' : '-50%'}) translate(${position.x}px, ${position.y}px)` }}
    >
      {kind?.text !== 'guard' && isEquationLabel(edge) ? <Equation latex={value} owner={edge} /> : value}
      {detail?.note && <span className="block text-[11px] leading-tight font-semibold tabular-nums text-accent">{detail.note.text}</span>}
    </div>
  );
}
