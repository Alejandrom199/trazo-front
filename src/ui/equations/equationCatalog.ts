/**
 * Lo que ofrece el editor de ecuaciones, por grupos. Las marcas son de MathLive:
 *   #?  un cuadrito vacío
 *   #0  lo seleccionado o, si no hay nada, un cuadrito
 *   #@  lo que está justo antes del cursor (la base de una potencia) o un cuadrito
 * En las funciones, \! quita el espacio que \left deja entre el nombre y el paréntesis.
 */
export interface EquationItem {
  latex: string;
  /** Nombre que se muestra al pasar el ratón; en un símbolo basta su orden de LaTeX. */
  name: string;
}

export interface EquationGroup {
  id: string;
  title: string;
  items: EquationItem[];
  /** Son matrices: se ofrecen los botones para agregar y quitar filas y columnas. */
  hasRows?: boolean;
}

const r = String.raw;
const named = (entries: [name: string, latex: string][]): EquationItem[] => entries.map(([name, latex]) => ({ name, latex }));
const symbols = (commands: string): EquationItem[] => commands.trim().split(/\s+/).map((latex) => ({ name: latex, latex }));

/**
 * Subíndices y superíndices: siempre a la vista, porque se usan con cualquier grupo.
 * El primer cuadrito recibe lo que esté seleccionado (con «bi» y la «i» marcada, b con subíndice i).
 */
export const SCRIPT_ITEMS: EquationItem[] = named([
  ['Subíndice', r`#@_{#?}`],
  ['Superíndice', r`#@^{#?}`],
  ['Subíndice y superíndice', r`#@_{#?}^{#?}`],
]);

export const EQUATION_GROUPS: EquationGroup[] = [
  {
    id: 'structures',
    title: 'Estructuras',
    items: named([
      ['Fracción', r`\frac{#0}{#?}`],
      ['Raíz cuadrada', r`\sqrt{#0}`],
      ['Raíz de cualquier índice', r`\sqrt[#?]{#0}`],
      ['Paréntesis', r`\left(#0\right)`],
      ['Corchetes', r`\left[#0\right]`],
      ['Llaves', r`\left\{#0\right\}`],
      ['Valor absoluto', r`\left|#0\right|`],
      ['Norma', r`\left\|#0\right\|`],
      ['Parte entera', r`\left\lfloor #0\right\rfloor`],
      ['Techo', r`\left\lceil #0\right\rceil`],
      ['Producto interno', r`\left\langle #0,#?\right\rangle`],
      ['Binomio', r`\binom{#0}{#?}`],
      ['Exponencial', r`e^{#0}`],
      ['Llave debajo', r`\underbrace{#0}_{#?}`],
      ['Llave encima', r`\overbrace{#0}^{#?}`],
    ]),
  },
  {
    id: 'variables',
    title: 'Variables',
    items: [
      ...symbols(r`x y z a b c d f g h i j k m n p q r s t u v w`),
      ...named([
        ['Variable con subíndice', r`#@_{#?}`],
        ['x sub i', r`x_i`],
        ['x sub 1', r`x_1`],
        ['x sub 2', r`x_2`],
        ['x sub n', r`x_n`],
        ['x al cuadrado', r`x^2`],
        ['Media de x', r`\bar{x}`],
        ['x estimada', r`\hat{x}`],
        ['Vector x', r`\vec{x}`],
      ]),
      ...symbols(r`A B C F N P R S T V W X Y Z`),
    ],
  },
  {
    id: 'derivatives',
    title: 'Derivadas',
    items: named([
      ['Derivada', r`\frac{d#0}{d#?}`],
      ['Operador derivada', r`\frac{d}{d#?}\left(#0\right)`],
      ['Segunda derivada', r`\frac{d^2#0}{d#?^2}`],
      ['Derivada de orden n', r`\frac{d^{#?}#0}{d#?^{#?}}`],
      ['Derivada parcial', r`\frac{\partial #0}{\partial #?}`],
      ['Operador derivada parcial', r`\frac{\partial}{\partial #?}\left(#0\right)`],
      ['Segunda derivada parcial', r`\frac{\partial^2#0}{\partial #?^2}`],
      ['Derivada parcial mixta', r`\frac{\partial^2#0}{\partial #?\,\partial #?}`],
      ['Derivada evaluada en un punto', r`\left.\frac{d#0}{d#?}\right|_{#?}`],
      ['Prima', r`#@'`],
      ['Segunda, con primas', r`#@''`],
      ['Derivada respecto al tiempo', r`\dot{#0}`],
      ['Segunda respecto al tiempo', r`\ddot{#0}`],
      ['Gradiente', r`\nabla #0`],
      ['Divergencia', r`\nabla\cdot #0`],
      ['Rotacional', r`\nabla\times #0`],
      ['Laplaciano', r`\nabla^2 #0`],
      ['Diferencial', r`d#0`],
    ]),
  },
  {
    id: 'integrals',
    title: 'Integrales',
    items: named([
      ['Integral', r`\int #0\,d#?`],
      ['Integral definida', r`\int_{#?}^{#?} #0\,d#?`],
      ['Integral doble', r`\iint #0\,d#?\,d#?`],
      ['Integral doble sobre una región', r`\iint_{#?} #0\,dA`],
      ['Integral triple', r`\iiint #0\,d#?\,d#?\,d#?`],
      ['Integral triple sobre una región', r`\iiint_{#?} #0\,dV`],
      ['Integral de contorno', r`\oint_{#?} #0\,d#?`],
      ['Integral impropia', r`\int_{-\infty}^{\infty} #0\,d#?`],
      ['Evaluar entre límites', r`\left[#0\right]_{#?}^{#?}`],
    ]),
  },
  {
    id: 'sums',
    title: 'Sumas y límites',
    items: named([
      ['Sumatoria', r`\sum_{#?}^{#?} #0`],
      ['Sumatoria sobre un conjunto', r`\sum_{#?} #0`],
      ['Productoria', r`\prod_{#?}^{#?} #0`],
      ['Límite', r`\lim_{#?\to #?} #0`],
      ['Límite al infinito', r`\lim_{#?\to\infty} #0`],
      ['Límite por la derecha', r`\lim_{#?\to #?^+} #0`],
      ['Límite por la izquierda', r`\lim_{#?\to #?^-} #0`],
      ['Máximo', r`\max_{#?} #0`],
      ['Mínimo', r`\min_{#?} #0`],
      ['Argumento del mínimo', r`\operatorname*{arg\,min}_{#?} #0`],
      ['Unión', r`\bigcup_{#?}^{#?} #0`],
      ['Intersección', r`\bigcap_{#?}^{#?} #0`],
    ]),
  },
  {
    id: 'functions',
    title: 'Funciones',
    items: named([
      ['Función', r`#@\!\left(#?\right)`],
      ['Seno', r`\operatorname{sen}\!\left(#0\right)`],
      ['Seno (sin)', r`\sin\!\left(#0\right)`],
      ['Coseno', r`\cos\!\left(#0\right)`],
      ['Tangente', r`\tan\!\left(#0\right)`],
      ['Cotangente', r`\cot\!\left(#0\right)`],
      ['Secante', r`\sec\!\left(#0\right)`],
      ['Cosecante', r`\csc\!\left(#0\right)`],
      ['Arcoseno', r`\arcsin\!\left(#0\right)`],
      ['Arcocoseno', r`\arccos\!\left(#0\right)`],
      ['Arcotangente', r`\arctan\!\left(#0\right)`],
      ['Seno hiperbólico', r`\sinh\!\left(#0\right)`],
      ['Coseno hiperbólico', r`\cosh\!\left(#0\right)`],
      ['Tangente hiperbólica', r`\tanh\!\left(#0\right)`],
      ['Logaritmo natural', r`\ln\!\left(#0\right)`],
      ['Logaritmo', r`\log\!\left(#0\right)`],
      ['Logaritmo en otra base', r`\log_{#?}\!\left(#0\right)`],
      ['Determinante', r`\det\!\left(#0\right)`],
      ['Probabilidad', r`P\!\left(#0\right)`],
      ['Probabilidad condicional', r`P\!\left(#0\mid #?\right)`],
      ['Valor esperado', r`\mathbb{E}\!\left[#0\right]`],
    ]),
  },
  {
    id: 'matrices',
    title: 'Matrices',
    hasRows: true,
    items: named([
      ['Matriz de 2 × 2', r`\begin{bmatrix}#? & #?\\ #? & #?\end{bmatrix}`],
      ['Matriz de 3 × 3', r`\begin{bmatrix}#? & #? & #?\\ #? & #? & #?\\ #? & #? & #?\end{bmatrix}`],
      ['Matriz entre paréntesis', r`\begin{pmatrix}#? & #?\\ #? & #?\end{pmatrix}`],
      ['Determinante de 2 × 2', r`\begin{vmatrix}#? & #?\\ #? & #?\end{vmatrix}`],
      ['Vector columna', r`\begin{bmatrix}#?\\ #?\\ #?\end{bmatrix}`],
      ['Vector fila', r`\begin{bmatrix}#? & #? & #?\end{bmatrix}`],
      ['Sistema de ecuaciones', r`\begin{cases}#?\\ #?\end{cases}`],
      ['Función por partes', r`\begin{cases}#? & #?\\ #? & #?\end{cases}`],
      ['Transpuesta', r`#@^{T}`],
      ['Inversa', r`#@^{-1}`],
    ]),
  },
  {
    id: 'accents',
    title: 'Acentos',
    items: named([
      ['Vector', r`\vec{#0}`],
      ['Vector con flecha larga', r`\overrightarrow{#0}`],
      ['Sombrero', r`\hat{#0}`],
      ['Sombrero ancho', r`\widehat{#0}`],
      ['Barra', r`\bar{#0}`],
      ['Línea encima', r`\overline{#0}`],
      ['Línea debajo', r`\underline{#0}`],
      ['Virgulilla', r`\tilde{#0}`],
      ['Negrita', r`\mathbf{#0}`],
      ['Letra de conjunto', r`\mathbb{#0}`],
      ['Letra caligráfica', r`\mathcal{#0}`],
      ['Texto normal', r`\mathrm{#0}`],
    ]),
  },
  {
    id: 'greek',
    title: 'Griego',
    items: symbols(r`
      \alpha \beta \gamma \delta \epsilon \varepsilon \zeta \eta \theta \vartheta \iota \kappa \lambda \mu \nu \xi \pi \rho \sigma \tau
      \upsilon \phi \varphi \chi \psi \omega \Gamma \Delta \Theta \Lambda \Xi \Pi \Sigma \Upsilon \Phi \Psi \Omega`),
  },
  {
    id: 'operators',
    title: 'Operadores',
    items: symbols(r`+ - \pm \mp \times \div \cdot \ast \star \circ \bullet \oplus \ominus \otimes \odot \partial \nabla \infty \ldots \cdots \vdots \ddots \prime \degree \angle \hbar \ell \Re \Im`),
  },
  {
    id: 'relations',
    title: 'Relaciones',
    items: symbols(r`= \neq < > \leq \geq \ll \gg \approx \sim \simeq \cong \equiv \propto \perp \parallel \mid \prec \succ`),
  },
  {
    id: 'sets',
    title: 'Conjuntos y lógica',
    items: symbols(r`\in \notin \ni \subset \subseteq \supset \supseteq \cup \cap \setminus \emptyset \forall \exists \nexists \neg \land \lor \therefore \because \mathbb{N} \mathbb{Z} \mathbb{Q} \mathbb{R} \mathbb{C}`),
  },
  {
    id: 'arrows',
    title: 'Flechas',
    items: symbols(r`\to \leftarrow \leftrightarrow \Rightarrow \Leftarrow \Leftrightarrow \uparrow \downarrow \updownarrow \mapsto \longrightarrow \Longrightarrow \nearrow \searrow \swarrow \nwarrow \rightleftharpoons`),
  },
  {
    id: 'formulas',
    title: 'Fórmulas',
    items: named([
      ['Teorema de Pitágoras', r`a^2+b^2=c^2`],
      ['Fórmula cuadrática', r`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`],
      ['Definición de derivada', r`f'(x)=\lim_{h\to 0}\frac{f(x+h)-f(x)}{h}`],
      ['Regla de la cadena', r`\frac{dz}{dx}=\frac{dz}{dy}\cdot\frac{dy}{dx}`],
      ['Regla del producto', r`(uv)'=u'v+uv'`],
      ['Integración por partes', r`\int u\,dv=uv-\int v\,du`],
      ['Teorema fundamental del cálculo', r`\int_{a}^{b} f(x)\,dx=F(b)-F(a)`],
      ['Serie de Taylor', r`f(x)=\sum_{n=0}^{\infty}\frac{f^{(n)}(a)}{n!}(x-a)^n`],
      ['Identidad de Euler', r`e^{i\pi}+1=0`],
      ['Binomio de Newton', r`(a+b)^n=\sum_{k=0}^{n}\binom{n}{k}a^{n-k}b^k`],
      ['Media', r`\bar{x}=\frac{1}{n}\sum_{i=1}^{n}x_i`],
      ['Desviación estándar', r`\sigma=\sqrt{\frac{1}{n}\sum_{i=1}^{n}(x_i-\bar{x})^2}`],
      ['Distribución normal', r`f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-\frac{(x-\mu)^2}{2\sigma^2}}`],
      ['Teorema de Bayes', r`P(A\mid B)=\frac{P(B\mid A)\,P(A)}{P(B)}`],
      ['Neurona', r`z=\sum_{i=1}^{n}w_i x_i+b`],
      ['Sigmoide', r`\sigma(z)=\frac{1}{1+e^{-z}}`],
      ['Softmax', r`\hat{y}_i=\frac{e^{z_i}}{\sum_{j}e^{z_j}}`],
      ['Descenso de gradiente', r`w\leftarrow w-\eta\frac{\partial L}{\partial w}`],
      ['Error cuadrático medio', r`L=\frac{1}{n}\sum_{i=1}^{n}(y_i-\hat{y}_i)^2`],
      ['Entropía cruzada', r`L=-\sum_{i}y_i\log\hat{y}_i`],
    ]),
  },
];

/** El LaTeX de un botón tal como se dibuja en él: cada marca es un cuadrito. */
export const previewLatex = (item: EquationItem): string => item.latex.replace(/#[?0@]/g, String.raw`\placeholder{}`);
