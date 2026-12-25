import { lazy, Suspense } from 'react';
import type { DiagramNode } from '@/core/model';
import { centeredSpacingStyle } from './letterSpacing';

const LatexSource = ({ latex }: { latex: string }) => <code className="text-[0.7em]">{latex}</code>;

/**
 * KaTeX pesa: se descarga la primera vez que un diagrama muestra una ecuación.
 * Si no se puede (sin conexión y sin haberlo usado antes), se ve el LaTeX tal cual.
 */
const MathMarkup = lazy(() => import('./MathMarkup').catch(() => ({ default: LatexSource })));

/** Una ecuación dibujada, al tamaño de letra de donde esté y con el espaciado de su dueño (el nodo o la flecha). La usan las figuras y el texto de las flechas; con `inline`, va dentro de un renglón de texto. */
export function Equation({ latex, owner, inline = false }: { latex: string; owner: Pick<DiagramNode, 'props'>; inline?: boolean }) {
  return (
    <span className="inline-block" style={centeredSpacingStyle(owner)}>
      <Suspense fallback={<LatexSource latex={latex} />}>
        <MathMarkup latex={latex} inline={inline} />
      </Suspense>
    </span>
  );
}
