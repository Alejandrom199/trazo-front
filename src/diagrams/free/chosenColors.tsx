import type { CSSProperties } from 'react';
import type { DiagramNode } from '@/core/model';
import { readSelectProperty, type ArtifactNodeProps, type NodeKind } from '@/core/registry';
import { letterSpacing, spacingStyle } from '@/diagrams/shared/letterSpacing';
import { chosenInk, chosenStroke, fillColor, shapeFill, shapeStroke, textColor } from './properties';

/**
 * Una figura de cualquier diagrama a la que se le pueden elegir relleno, borde y color de
 * texto. Se dibuja igual: solo cambian las variables del tema con las que se pinta.
 * `originalType` es su clave de origen, porque algunas se dibujan según su tipo (alt, opt, loop).
 */
export function withChosenColors(kind: NodeKind, originalType: string): NodeKind {
  const Original = kind.component;
  return {
    ...kind,
    component: (props: ArtifactNodeProps) => (
      <div className="contents" style={{ ...shapeColors(props.node), ...spacingStyle(props.node) }}>
        <Original {...props} node={{ ...props.node, artifactType: originalType }} />
      </div>
    ),
    properties: [...kind.properties, shapeFill, shapeStroke, ...(kind.hasLabel ? [textColor, letterSpacing] : [])],
  };
}

function shapeColors(node: DiagramNode): CSSProperties {
  const stroke = chosenStroke(node);
  const ink = chosenInk(node);
  const hasFill = readSelectProperty(node, shapeFill) !== shapeFill.defaultValue;
  return {
    ...(hasFill ? { '--color-shape-fill': fillColor(node) } : {}),
    // El de acento es el del contorno al seleccionarla: así el color elegido se ve al momento.
    ...(stroke ? { '--color-shape-stroke': stroke, '--color-accent': stroke } : {}),
    ...(ink ? { '--color-ink-900': ink, '--color-ink-600': ink } : {}),
  } as CSSProperties;
}
