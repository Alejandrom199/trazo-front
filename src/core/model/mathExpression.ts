/**
 * Expresiones matemáticas numéricas para gráficas interactivas de 1D (y = f(x)) y
 * 2D (z = f(x, y)): sin eval() ni new Function(), seguro para archivos importados.
 *
 * Soporta:
 * - Números (incluye notación científica: 1e-3).
 * - Variables (x, y y parámetros libres como a, b, k, omega).
 * - Constantes: pi, π, e, tau.
 * - Operadores: + - * / % ^ (potencia asociativa a la derecha, -x^2 = -(x^2)).
 * - Multiplicación implícita básica: 2x, 3sin(x), 2(x+1), (x+1)(x-1).
 * - Funciones: sin/sen, cos, tan, csc, sec, cot, asin/arcsin, acos/arccos,
 *   atan/arctan, atan2, sinh, cosh, tanh, exp, ln, log, log2, sqrt, cbrt,
 *   pow, abs, sign, floor, ceil, round, min, max, clamp, sigmoid/sigma, relu, step.
 */

export type MathCheck<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): MathCheck<T> => ({ ok: true, value });
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export type MathBinaryOp = '+' | '-' | '*' | '/' | '%' | '^';

export type MathAst =
  | { kind: 'number'; value: number }
  | { kind: 'variable'; name: string }
  | { kind: 'unary'; op: '+' | '-'; operand: MathAst }
  | { kind: 'binary'; op: MathBinaryOp; left: MathAst; right: MathAst }
  | { kind: 'call'; name: string; args: MathAst[] };

type TokenKind = 'number' | 'name' | 'op' | 'lparen' | 'rparen' | 'comma';
interface Token {
  kind: TokenKind;
  text: string;
}

const CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI,
  'π': Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

interface MathFnSpec {
  minArgs: number;
  maxArgs: number;
  run: (args: number[]) => number;
}

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

const FUNCTIONS: Readonly<Record<string, MathFnSpec>> = {
  sin: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.sin(a) },
  sen: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.sin(a) },
  cos: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.cos(a) },
  tan: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.tan(a) },
  csc: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => 1 / Math.sin(a) },
  sec: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => 1 / Math.cos(a) },
  cot: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.cos(a) / Math.sin(a) },
  asin: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.asin(a) },
  arcsin: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.asin(a) },
  acos: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.acos(a) },
  arccos: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.acos(a) },
  atan: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.atan(a) },
  arctan: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.atan(a) },
  atan2: { minArgs: 2, maxArgs: 2, run: ([y = 0, x = 0]) => Math.atan2(y, x) },
  sinh: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.sinh(a) },
  cosh: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.cosh(a) },
  tanh: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.tanh(a) },
  exp: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.exp(a) },
  ln: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.log(a) },
  log: { minArgs: 1, maxArgs: 2, run: ([a = 0, base]) => (base === undefined ? Math.log10(a) : Math.log(a) / Math.log(base)) },
  log2: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.log2(a) },
  sqrt: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.sqrt(a) },
  cbrt: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.cbrt(a) },
  pow: { minArgs: 2, maxArgs: 2, run: ([a = 0, b = 0]) => Math.pow(a, b) },
  abs: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.abs(a) },
  sign: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.sign(a) },
  floor: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.floor(a) },
  ceil: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.ceil(a) },
  round: { minArgs: 1, maxArgs: 1, run: ([a = 0]) => Math.round(a) },
  min: { minArgs: 2, maxArgs: 12, run: (args) => Math.min(...args) },
  max: { minArgs: 2, maxArgs: 12, run: (args) => Math.max(...args) },
  clamp: { minArgs: 3, maxArgs: 3, run: ([v = 0, lo = 0, hi = 1]) => Math.min(hi, Math.max(lo, v)) },
  sigmoid: { minArgs: 1, maxArgs: 1, run: ([z = 0]) => sigmoid(z) },
  sigma: { minArgs: 1, maxArgs: 1, run: ([z = 0]) => sigmoid(z) },
  relu: { minArgs: 1, maxArgs: 1, run: ([z = 0]) => (z > 0 ? z : 0) },
  step: { minArgs: 1, maxArgs: 1, run: ([z = 0]) => (z >= 0 ? 1 : 0) },
};

const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);
const getFn = (name: string): MathFnSpec | undefined => (hasOwn(FUNCTIONS, name) ? FUNCTIONS[name] : undefined);
const getConst = (name: string): number | undefined => (hasOwn(CONSTANTS, name) ? CONSTANTS[name] : undefined);

const MAX_LENGTH = 400;
const MAX_DEPTH = 48;

const TOKEN_RE = /\s+|(?<number>(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)|(?<name>[\p{L}_π][\p{L}\p{N}_]*)|(?<op>[-+*/%^·×−])|(?<lparen>\()|(?<rparen>\))|(?<comma>,)/uy;

function tokenizeMath(source: string): MathCheck<Token[]> {
  if (source.length > MAX_LENGTH) return fail(`La expresión es demasiado larga (máximo ${MAX_LENGTH} caracteres).`);
  const raw: Token[] = [];
  TOKEN_RE.lastIndex = 0;
  while (TOKEN_RE.lastIndex < source.length) {
    const start = TOKEN_RE.lastIndex;
    const match = TOKEN_RE.exec(source);
    if (!match) return fail(`No se entiende «${source[start]}».`);
    const g = match.groups!;
    if (g.number !== undefined) raw.push({ kind: 'number', text: g.number });
    else if (g.name !== undefined) raw.push({ kind: 'name', text: g.name });
    else if (g.op !== undefined) {
      const normalized = g.op === '·' || g.op === '×' ? '*' : g.op === '−' ? '-' : g.op;
      raw.push({ kind: 'op', text: normalized });
    } else if (g.lparen !== undefined) raw.push({ kind: 'lparen', text: '(' });
    else if (g.rparen !== undefined) raw.push({ kind: 'rparen', text: ')' });
    else if (g.comma !== undefined) raw.push({ kind: 'comma', text: ',' });
  }

  // Inserta '*' implícito en casos claros: 2x, 3sin(x), 2(x+1), (x+1)(x-1), (x+1)x.
  const out: Token[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const prev = out.at(-1);
    const curr = raw[i]!;
    if (prev && needsImplicitMultiply(prev, curr)) out.push({ kind: 'op', text: '*' });
    out.push(curr);
  }
  return ok(out);
}

function needsImplicitMultiply(prev: Token, curr: Token): boolean {
  const prevEndsValue = prev.kind === 'number' || prev.kind === 'rparen' || (prev.kind === 'name' && getConst(prev.text.toLowerCase()) !== undefined);
  const currStartsValue = curr.kind === 'name' || curr.kind === 'lparen' || curr.kind === 'number';
  if (prev.kind === 'name' && curr.kind === 'lparen' && getFn(prev.text.toLowerCase())) return false;
  if (prev.kind === 'number' && curr.kind === 'number') return false;
  return prevEndsValue && currStartsValue;
}

class MathSyntaxError extends Error {}

class MathParser {
  private pos = 0;
  private depth = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): MathAst {
    if (this.tokens.length === 0) throw new MathSyntaxError('Escribe una expresión matemática.');
    const ast = this.additive();
    const extra = this.tokens[this.pos];
    if (extra) throw new MathSyntaxError(`Sobra «${extra.text}».`);
    return ast;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token | undefined {
    const token = this.tokens[this.pos];
    this.pos += 1;
    return token;
  }

  private nested(fn: () => MathAst): MathAst {
    this.depth += 1;
    if (this.depth > MAX_DEPTH) throw new MathSyntaxError('Demasiados niveles anidados.');
    const result = fn();
    this.depth -= 1;
    return result;
  }

  private additive(): MathAst {
    let left = this.multiplicative();
    while (this.peek()?.kind === 'op' && (this.peek()!.text === '+' || this.peek()!.text === '-')) {
      const op = this.next()!.text as '+' | '-';
      left = { kind: 'binary', op, left, right: this.multiplicative() };
    }
    return left;
  }

  private multiplicative(): MathAst {
    let left = this.unary();
    while (this.peek()?.kind === 'op' && (this.peek()!.text === '*' || this.peek()!.text === '/' || this.peek()!.text === '%')) {
      const op = this.next()!.text as '*' | '/' | '%';
      left = { kind: 'binary', op, left, right: this.unary() };
    }
    return left;
  }

  /** El signo unario va antes que la potencia: -x^2 se lee como -(x^2). */
  private unary(): MathAst {
    if (this.peek()?.kind === 'op' && (this.peek()!.text === '+' || this.peek()!.text === '-')) {
      const op = this.next()!.text as '+' | '-';
      return this.nested(() => ({ kind: 'unary', op, operand: this.unary() }));
    }
    return this.power();
  }

  /** Potencia asociativa a la derecha: 2^3^2 = 2^(3^2). */
  private power(): MathAst {
    const base = this.primary();
    if (this.peek()?.kind === 'op' && this.peek()!.text === '^') {
      this.next();
      return this.nested(() => ({ kind: 'binary', op: '^', left: base, right: this.unary() }));
    }
    return base;
  }

  private primary(): MathAst {
    const token = this.next();
    if (!token) throw new MathSyntaxError('Falta un valor al final.');
    if (token.kind === 'number') return { kind: 'number', value: Number(token.text) };
    if (token.kind === 'lparen') {
      return this.nested(() => {
        const inner = this.additive();
        if (this.next()?.kind !== 'rparen') throw new MathSyntaxError('Falta cerrar un paréntesis.');
        return inner;
      });
    }
    if (token.kind === 'name') {
      const lower = token.text.toLowerCase();
      if (this.peek()?.kind === 'lparen') {
        const spec = getFn(lower);
        if (!spec) throw new MathSyntaxError(`No se conoce la función «${token.text}».`);
        this.next(); // '('
        const args: MathAst[] = [];
        if (this.peek()?.kind !== 'rparen') {
          args.push(this.nested(() => this.additive()));
          while (this.peek()?.kind === 'comma') {
            this.next();
            args.push(this.nested(() => this.additive()));
          }
        }
        if (this.next()?.kind !== 'rparen') throw new MathSyntaxError(`Falta cerrar el paréntesis de «${token.text}».`);
        if (args.length < spec.minArgs || args.length > spec.maxArgs) {
          const expected = spec.minArgs === spec.maxArgs ? `${spec.minArgs}` : `${spec.minArgs} a ${spec.maxArgs}`;
          throw new MathSyntaxError(`«${token.text}» espera ${expected} argumento(s).`);
        }
        return { kind: 'call', name: lower, args };
      }
      const constVal = getConst(lower);
      if (constVal !== undefined) return { kind: 'number', value: constVal };
      if (getFn(lower) !== undefined) throw new MathSyntaxError(`«${token.text}» necesita paréntesis, p. ej. ${token.text}(x).`);
      return { kind: 'variable', name: token.text };
    }
    throw new MathSyntaxError(`Falta un valor antes de «${token.text}».`);
  }
}

export function parseMathExpression(source: string): MathCheck<MathAst> {
  const tokens = tokenizeMath(source);
  if (!tokens.ok) return tokens;
  try {
    return ok(new MathParser(tokens.value).parse());
  } catch (err) {
    if (err instanceof MathSyntaxError) return fail(err.message);
    throw err;
  }
}

export type MathScope = Readonly<Record<string, number>>;

export function evalMathAst(ast: MathAst, scope: MathScope): number {
  switch (ast.kind) {
    case 'number':
      return ast.value;
    case 'variable': {
      const val = hasOwn(scope, ast.name) ? scope[ast.name] : hasOwn(scope, ast.name.toLowerCase()) ? scope[ast.name.toLowerCase()] : undefined;
      return val !== undefined ? val : Number.NaN;
    }
    case 'unary': {
      const v = evalMathAst(ast.operand, scope);
      return ast.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evalMathAst(ast.left, scope);
      const r = evalMathAst(ast.right, scope);
      switch (ast.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': return l / r;
        case '%': return l % r;
        case '^': return Math.pow(l, r);
      }
    }
    case 'call': {
      const spec = getFn(ast.name);
      if (!spec) return Number.NaN;
      return spec.run(ast.args.map((arg) => evalMathAst(arg, scope)));
    }
  }
}

export interface CompiledMathExpression {
  source: string;
  ast: MathAst;
  /** Parámetros libres (excluyendo las variables indicadas, p. ej. ['x'] o ['x', 'y']). */
  params: string[];
  eval: (scope: MathScope) => number;
}

export function compileMathExpression(source: string, excludedVars: readonly string[] = ['x']): MathCheck<CompiledMathExpression> {
  const parsed = parseMathExpression(source);
  if (!parsed.ok) return parsed;
  const ast = parsed.value;
  const excluded = new Set(excludedVars.map((name) => name.toLowerCase()));
  const paramMap = new Map<string, string>();
  const collect = (node: MathAst) => {
    if (node.kind === 'variable') {
      const key = node.name.toLowerCase();
      if (!excluded.has(key) && !paramMap.has(key)) paramMap.set(key, node.name);
    } else if (node.kind === 'unary') collect(node.operand);
    else if (node.kind === 'binary') {
      collect(node.left);
      collect(node.right);
    } else if (node.kind === 'call') node.args.forEach(collect);
  };
  collect(ast);
  return ok({
    source,
    ast,
    params: [...paramMap.values()],
    eval: (scope: MathScope) => evalMathAst(ast, scope),
  });
}
