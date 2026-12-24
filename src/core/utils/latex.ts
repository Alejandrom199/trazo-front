import katex from 'katex';
import 'katex/dist/katex.min.css';

/** Órdenes que escribe el editor de ecuaciones (MathLive) y que KaTeX no trae. El cuadrito sin rellenar se ve como □. */
const EDITOR_MACROS: Record<string, string> = {
  '\\placeholder': '\\square',
  '\\differentialD': '\\mathrm{d}',
  '\\capitalDifferentialD': '\\mathrm{D}',
  '\\exponentialE': '\\mathrm{e}',
  '\\imaginaryI': '\\mathrm{i}',
  '\\imaginaryJ': '\\mathrm{j}',
  '\\mleft': '\\left',
  '\\mright': '\\right',
};

/**
 * LaTeX → HTML con las fuentes de KaTeX, las mismas del editor de ecuaciones: se ve igual
 * al escribir que en el lienzo. Lleva además MathML oculto para los lectores de pantalla;
 * no se usa para dibujar porque el navegador encima los acentos (ŷ, x̄) a la letra. Un LaTeX con errores se muestra en rojo en
 * lugar de fallar, salvo con `strict`. El HTML es el que genera KaTeX, que escapa lo
 * escrito y no admite enlaces ni HTML (trust: false).
 */
export function renderLatex(latex: string, { displayMode = true, strict = false } = {}): string {
  // KaTeX puede escribir en `macros`: se le da una copia.
  return katex.renderToString(latex, { output: 'htmlAndMathml', displayMode, throwOnError: strict, strict: 'ignore', trust: false, macros: { ...EDITOR_MACROS } });
}
