import { isEquationRun, TEXT_MARKS, type RichRun, type TextMark, type TextMarks } from '@/core/model';

/** Traduce entre los tramos de un texto y el contenido del campo donde se escribe (contenteditable). */

const TAG_OF: Record<TextMark, string> = { bold: 'b', italic: 'i', underline: 'u', strike: 's' };

/** Etiquetas con que el navegador escribe cada formato, según cómo se aplicó. */
const MARK_OF_TAG: Record<string, TextMark> = { B: 'bold', STRONG: 'bold', I: 'italic', EM: 'italic', U: 'underline', S: 'strike', STRIKE: 'strike', DEL: 'strike' };

const BLOCK_TAGS = new Set(['DIV', 'P']);

/** Una ecuación dentro del campo: una pieza que se borra entera y se edita con un clic. */
export function createEquationChip(latex: string): HTMLElement {
  const chip = document.createElement('span');
  chip.contentEditable = 'false';
  chip.className = 'trazo-equation-chip';
  paintEquationChip(chip, latex);
  return chip;
}

export function paintEquationChip(chip: HTMLElement, latex: string): void {
  chip.dataset.latex = latex;
  chip.title = 'Clic para editar la ecuación';
  // Mientras se descarga KaTeX (o si no se puede), se ve el LaTeX.
  chip.textContent = latex;
  import('@/core/utils/latex')
    .then(({ renderLatex }) => {
      if (chip.dataset.latex === latex) chip.innerHTML = renderLatex(latex, { displayMode: false });
    })
    .catch(() => undefined);
}

export function runsToDom(runs: readonly RichRun[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const run of runs) {
    if (isEquationRun(run)) {
      fragment.append(createEquationChip(run.equation));
      continue;
    }
    let content: Node = document.createTextNode(run.text);
    for (const mark of TEXT_MARKS.filter((candidate) => run[candidate])) {
      const element = document.createElement(TAG_OF[mark]);
      element.append(content);
      content = element;
    }
    fragment.append(content);
  }
  return fragment;
}

export function domToRuns(root: Node): RichRun[] {
  const runs: RichRun[] = [];
  const lastText = () => {
    const last = runs.at(-1);
    return last && !isEquationRun(last) ? last.text : '';
  };
  const visit = (parent: Node, marks: TextMarks) => {
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        // El navegador guarda como «espacio duro» algunos espacios seguidos.
        runs.push({ text: (child.textContent ?? '').replace(/\u00a0/g, ' '), ...marks });
        continue;
      }
      if (!(child instanceof HTMLElement)) continue;
      if (child.dataset.latex !== undefined) {
        runs.push({ equation: child.dataset.latex });
      } else if (child.tagName === 'BR') {
        runs.push({ text: '\n', ...marks });
      } else {
        // Un bloque empieza en su propia línea.
        if (BLOCK_TAGS.has(child.tagName) && runs.length > 0 && !lastText().endsWith('\n')) runs.push({ text: '\n', ...marks });
        const mark = MARK_OF_TAG[child.tagName];
        visit(child, mark ? { ...marks, [mark]: true } : marks);
      }
    }
  };
  visit(root, {});
  return runs;
}
