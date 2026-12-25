import { useMemo } from 'react';
import { renderLatex } from '@/core/utils/latex';

/** Una ecuación dibujada con notación matemática. En su propio archivo para cargar KaTeX solo cuando hace falta. */
export default function MathMarkup({ latex, inline = false }: { latex: string; inline?: boolean }) {
  const markup = useMemo(() => renderLatex(latex, { displayMode: !inline }), [latex, inline]);
  return <span className="inline-block" dangerouslySetInnerHTML={{ __html: markup }} />;
}
