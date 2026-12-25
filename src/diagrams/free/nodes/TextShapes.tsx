import type { CSSProperties } from 'react';
import { readNumberProperty, readSelectProperty, type ArtifactNodeProps, type NumberPropertyDefinition } from '@/core/registry';
import { Equation } from '@/diagrams/shared/Equation';
import { spacingStyle } from '@/diagrams/shared/letterSpacing';
import { chosenInk, equationFontSize, flexAlign, middleAlign, textAlign } from '../properties';

/** En la paleta un texto no se lee a ese tamaño: se muestra un símbolo. */
function Glyph({ children }: { children: string }) {
  // Los largos (dy/dx) van más pequeños para caber en la miniatura sin partirse.
  const size = children.length > 4 ? 'text-[13px]' : 'text-[17px]';
  return <span className={`flex size-full items-center justify-center font-serif leading-none whitespace-nowrap text-ink-900 ${size}`}>{children}</span>;
}

/** Sin borde propio, así que al seleccionarlo se marca su caja. */
const outlineFor = (selected: boolean) => (selected ? 'outline outline-1 outline-dashed outline-accent/60' : '');

/** Texto suelto, sin figura alrededor. */
export function textShape(fontSize: NumberPropertyDefinition, glyph: string) {
  return function TextShape({ node, selected, label, preview }: ArtifactNodeProps) {
    if (preview) return <Glyph>{glyph}</Glyph>;
    const style: CSSProperties = {
      fontSize: readNumberProperty(node, fontSize),
      color: chosenInk(node) ?? undefined,
      alignItems: flexAlign(readSelectProperty(node, middleAlign)),
      textAlign: readSelectProperty(node, textAlign) as CSSProperties['textAlign'],
      ...spacingStyle(node),
    };
    return (
      <div className={`flex size-full rounded-sm px-1 leading-snug text-ink-900 ${outlineFor(selected)}`} style={style}>
        <div className="w-full">{label}</div>
      </div>
    );
  };
}

/** Ecuación con notación matemática. Se guarda en LaTeX y se edita en el editor de ecuaciones (doble clic). */
export function equationShape(glyph: string) {
  return function EquationShape({ node, selected, preview }: ArtifactNodeProps) {
    if (preview) return <Glyph>{glyph}</Glyph>;
    const latex = node.label.trim();
    return (
      <div
        className={`flex size-full items-center justify-center rounded-sm text-center text-ink-900 ${outlineFor(selected)}`}
        style={{ fontSize: readNumberProperty(node, equationFontSize) }}
      >
        {latex ? (
          <Equation latex={latex} owner={node} />
        ) : (
          <span className="text-[13px] text-ink-400">Doble clic para escribir la ecuación</span>
        )}
      </div>
    );
  };
}
