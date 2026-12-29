import { isEquationRun, readRichText, type DiagramNode, type TextMarks, type TextRun } from '@/core/model';
import type { NodeKind } from '@/core/registry';
import { Equation } from './Equation';

/** Clases de cada formato; en el editor los ponen las etiquetas <b>, <i>, <u> y <s>. */
function marksClass({ bold, italic, underline, strike }: TextRun): string {
  // Subrayado y tachado son la misma propiedad CSS: juntos necesitan su propia regla.
  const decoration = underline && strike ? '[text-decoration:underline_line-through]' : underline ? 'underline' : strike ? 'line-through' : '';
  return [bold && 'font-semibold', italic && 'italic', decoration].filter(Boolean).join(' ');
}

/** Un texto con su formato y sus ecuaciones en la misma línea. */
export function RichText({ node, base }: { node: DiagramNode; base: TextMarks }) {
  return (
    <span className="whitespace-pre-wrap break-words" style={{ tabSize: 4 }}>
      {readRichText(node, base).map((run, index) =>
        isEquationRun(run) ? (
          <Equation key={index} latex={run.equation} owner={node} inline />
        ) : (
          <span key={index} className={marksClass(run) || undefined}>
            {run.text}
          </span>
        ),
      )}
    </span>
  );
}

/** La etiqueta de un nodo en modo lectura, como la recibe su figura. */
export function NodeLabel({ node, kind }: { node: DiagramNode; kind: NodeKind }) {
  if (kind.richText) return <RichText node={node} base={kind.richText.base} />;
  return <span className="whitespace-pre-wrap break-words" style={{ tabSize: 4 }}>{node.label}</span>;
}
