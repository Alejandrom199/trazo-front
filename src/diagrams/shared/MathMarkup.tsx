import { useMemo } from 'react';
import { renderLatex } from '@/core/utils/latex';

/** Una ecuación dibujada con notación matemática. En su propio archivo para cargar KaTeX solo cuando hace falta. */
export default function MathMarkup({ latex }: { latex: string }) {
  const markup = useMemo(() => renderLatex(latex), [latex]);
  return <span className="inline-block" dangerouslySetInnerHTML={{ __html: markup }} />;
}
