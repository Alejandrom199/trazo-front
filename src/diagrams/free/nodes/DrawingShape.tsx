import { drawingPath, drawingPoints } from '@/core/model';
import { CONTAINER_GRIP_CLASS, readNumberProperty, readSelectProperty, type ArtifactNodeProps } from '@/core/registry';
import { drawingTip, drawingWidth, lineStroke, swatchOf } from '../properties';

/** El marcador deja ver lo que tiene debajo. */
const MARKER_OPACITY = 0.4;

/** Ancho mínimo por el que se agarra un trazo: uno fino sería difícil de acertar. */
const GRIP_WIDTH = 14;

/** Un trazo a mano alzada. Solo la tinta recibe el ratón: lo que rodea se sigue pudiendo elegir. */
export function DrawingShape({ node }: ArtifactNodeProps) {
  const path = drawingPath(drawingPoints(node));
  const width = readNumberProperty(node, drawingWidth);
  const opacity = readSelectProperty(node, drawingTip) === 'marker' ? MARKER_OPACITY : 1;
  return (
    <svg width={node.size.width} height={node.size.height} fill="none" strokeLinecap="round" strokeLinejoin="round" className="block overflow-visible">
      <path d={path} style={{ stroke: swatchOf(node, lineStroke) }} strokeWidth={width} opacity={opacity} />
      <path d={path} stroke="transparent" strokeWidth={Math.max(width, GRIP_WIDTH)} className={`${CONTAINER_GRIP_CLASS} cursor-move`} data-export-ignore />
    </svg>
  );
}
