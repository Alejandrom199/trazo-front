/**
 * Expresiones de las variables de un diagrama: lo que se escribe en una
 * asignación («intentos + 1») o en una guarda («intentos < máximo y activo»).
 *
 * Es un lenguaje pequeño a propósito: números, textos entre comillas, sí/no,
 * variables, operaciones (+ - * / %), comparaciones (= != < <= > >=), y / o / no
 * y paréntesis. Sin funciones, listas ni bucles: eso lo cuenta el diagrama.
 * Etapas: separar en piezas → árbol → revisar tipos → calcular. Nunca ejecuta
 * código: el texto puede venir de un archivo importado.
 */

export type VariableType = 'number' | 'text' | 'boolean';
export type VariableValue = number | string | boolean;
/** Valor de cada variable por su clave (ver variableKey); null = todavía sin valor. */
export type VariableValues = Record<string, VariableValue | null>;

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };
const good = <T>(value: T): Checked<T> => ({ ok: true, value });
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Con esta clave se reconoce una variable: da igual escribirla con mayúsculas o sin tildes. */
export const variableKey = (name: string): string => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export const TYPE_NAMES: Record<VariableType, string> = { number: 'número', text: 'texto', boolean: 'sí/no' };

/** Un valor como se escribe en una expresión: 3, "Ana", sí. */
export const formatValue = (value: VariableValue | null): string =>
  value === null ? 'sin valor' : typeof value === 'boolean' ? (value ? 'sí' : 'no') : typeof value === 'string' ? `"${value}"` : String(value);

type Arithmetic = '+' | '-' | '*' | '/' | '%';
type Comparison = '=' | '!=' | '<' | '<=' | '>' | '>=';
type Operator = Arithmetic | Comparison | 'and' | 'or';

export type Expression =
  | { kind: 'value'; value: VariableValue }
  | { kind: 'variable'; name: string }
  | { kind: 'not' | 'negative'; operand: Expression }
  | { kind: 'binary'; operator: Operator; left: Expression; right: Expression };

export interface Token {
  kind: 'number' | 'text' | 'name' | 'symbol';
  text: string;
  start: number;
}

const PIECES = /\s+|(?<number>\d+(?:\.\d+)?)|(?<text>"[^"]*"|'[^']*'|“[^”]*”)|(?<name>[\p{L}_][\p{L}\p{M}\p{N}_]*)|(?<symbol><=|>=|!=|<>|==|[-+*/%=<>≤≥≠()])/uy;
/** Palabras del lenguaje: no pueden ser nombres de variable. */
const WORDS = new Map<string, 'and' | 'or' | 'not' | 'yes' | 'no'>([['y', 'and'], ['and', 'and'], ['o', 'or'], ['or', 'or'], ['not', 'not'], ['no', 'no'], ['si', 'yes'], ['true', 'yes'], ['verdadero', 'yes'], ['false', 'no'], ['falso', 'no']]);
const SAME_SYMBOL: Record<string, string> = { '==': '=', '<>': '!=', '≠': '!=', '≤': '<=', '≥': '>=' };
const COMPARISONS: ReadonlySet<string> = new Set(['=', '!=', '<', '<=', '>', '>=']);
/** Más anidado que esto no lo escribe nadie: evita agotar la pila con un archivo malicioso. */
const MAX_DEPTH = 50;
const MAX_LENGTH = 500;

const wordOf = (token: Token | undefined) => (token?.kind === 'name' ? WORDS.get(variableKey(token.text)) : undefined);
export const isReservedWord = (name: string): boolean => WORDS.has(variableKey(name));

/** Separa el texto en piezas con su posición. */
export function tokenize(source: string): Checked<Token[]> {
  if (source.length > MAX_LENGTH) return bad(`Es demasiado larga: el máximo son ${MAX_LENGTH} caracteres.`);
  const tokens: Token[] = [];
  PIECES.lastIndex = 0;
  while (PIECES.lastIndex < source.length) {
    const start = PIECES.lastIndex;
    const match = PIECES.exec(source);
    if (!match) return bad(/["'“]/.test(source[start]!) ? 'Falta cerrar las comillas.' : `No se entiende «${source[start]}».`);
    const kind = (['number', 'text', 'name', 'symbol'] as const).find((name) => match.groups?.[name] !== undefined);
    if (kind) tokens.push({ kind, text: match[0], start });
  }
  return good(tokens);
}

/** Error de escritura; solo se usa dentro de parseExpression. */
class SyntaxProblem extends Error {}

class Parser {
  private index = 0;
  private depth = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): Expression {
    if (this.tokens.length === 0) throw new SyntaxProblem('Está vacía.');
    const expression = this.or();
    const extra = this.tokens[this.index];
    if (extra) throw new SyntaxProblem(`Sobra «${extra.text}» o falta un operador antes.`);
    return expression;
  }

  private or(): Expression {
    let left = this.and();
    while (wordOf(this.tokens[this.index]) === 'or') {
      this.index += 1;
      left = { kind: 'binary', operator: 'or', left, right: this.and() };
    }
    return left;
  }

  private and(): Expression {
    let left = this.not();
    while (wordOf(this.tokens[this.index]) === 'and') {
      this.index += 1;
      left = { kind: 'binary', operator: 'and', left, right: this.not() };
    }
    return left;
  }

  private not(): Expression {
    const word = wordOf(this.tokens[this.index]);
    // «no» niega lo que sigue («no activo»); solo, es el valor («activo = no»).
    if (word !== 'not' && !(word === 'no' && variableKey(this.tokens[this.index]!.text) === 'no' && this.startsOperand(this.tokens[this.index + 1]))) return this.comparison();
    this.index += 1;
    return this.nested(() => ({ kind: 'not', operand: this.not() }));
  }

  private startsOperand(token: Token | undefined): boolean {
    if (!token) return false;
    const word = wordOf(token);
    return token.kind === 'symbol' ? token.text === '(' : word !== 'and' && word !== 'or';
  }

  private comparison(): Expression {
    const left = this.sum();
    const operator = this.symbol(COMPARISONS);
    if (!operator) return left;
    const right = this.sum();
    if (this.symbol(COMPARISONS)) throw new SyntaxProblem('Compara de dos en dos: «a < b y b < c».');
    return { kind: 'binary', operator: operator as Comparison, left, right };
  }

  private sum(): Expression {
    return this.chain(new Set(['+', '-']), () => this.product());
  }

  private product(): Expression {
    return this.chain(new Set(['*', '/', '%']), () => this.operand());
  }

  private chain(operators: ReadonlySet<string>, next: () => Expression): Expression {
    let left = next();
    for (let operator = this.symbol(operators); operator; operator = this.symbol(operators)) {
      left = { kind: 'binary', operator: operator as Arithmetic, left, right: next() };
    }
    return left;
  }

  private operand(): Expression {
    const token = this.tokens[this.index];
    if (!token) throw new SyntaxProblem('Falta un valor al final.');
    this.index += 1;
    if (token.kind === 'number') return { kind: 'value', value: Number(token.text) };
    if (token.kind === 'text') return { kind: 'value', value: token.text.slice(1, -1) };
    if (token.kind === 'name') {
      const word = wordOf(token);
      if (word === 'yes' || word === 'no') return { kind: 'value', value: word === 'yes' };
      if (word) throw new SyntaxProblem(`Falta un valor antes de «${token.text}».`);
      return { kind: 'variable', name: token.text };
    }
    if (token.text === '-') return this.nested(() => ({ kind: 'negative', operand: this.operand() }));
    if (token.text !== '(') throw new SyntaxProblem(`Falta un valor antes de «${token.text}».`);
    return this.nested(() => {
      const inside = this.or();
      if (this.tokens[this.index]?.text !== ')') throw new SyntaxProblem('Falta cerrar un paréntesis.');
      this.index += 1;
      return inside;
    });
  }

  private symbol(accepted: ReadonlySet<string>): string | null {
    const token = this.tokens[this.index];
    if (token?.kind !== 'symbol') return null;
    const text = SAME_SYMBOL[token.text] ?? token.text;
    if (!accepted.has(text)) return null;
    this.index += 1;
    return text;
  }

  private nested(read: () => Expression): Expression {
    this.depth += 1;
    if (this.depth > MAX_DEPTH) throw new SyntaxProblem('Tiene demasiados niveles anidados.');
    const result = read();
    this.depth -= 1;
    return result;
  }
}

export function parseExpression(source: string): Checked<Expression> {
  const tokens = tokenize(source);
  if (!tokens.ok) return tokens;
  try {
    return good(new Parser(tokens.value).parse());
  } catch (problem) {
    if (problem instanceof SyntaxProblem) return bad(problem.message);
    throw problem;
  }
}

/** Nombres de las variables que usa, sin repetir y en orden de aparición. */
export function variablesIn(expression: Expression): string[] {
  const names = new Map<string, string>();
  const visit = (part: Expression): void => {
    if (part.kind === 'variable') {
      if (!names.has(variableKey(part.name))) names.set(variableKey(part.name), part.name);
    } else if (part.kind === 'binary') {
      visit(part.left);
      visit(part.right);
    } else if (part.kind !== 'value') visit(part.operand);
  };
  visit(expression);
  return [...names.values()];
}

/** Tipo del resultado, o por qué no tiene sentido (variable sin declarar, sumar un texto con un número…). */
export function typeOfExpression(expression: Expression, types: ReadonlyMap<string, VariableType>): Checked<VariableType> {
  const expect = (part: Expression, wanted: VariableType, use: string): Checked<VariableType> => {
    const type = typeOfExpression(part, types);
    if (!type.ok || type.value === wanted) return type;
    return bad(`${use} necesita un ${TYPE_NAMES[wanted]} y recibe un ${TYPE_NAMES[type.value]}.`);
  };
  switch (expression.kind) {
    case 'value':
      return good(typeof expression.value === 'number' ? 'number' : typeof expression.value === 'string' ? 'text' : 'boolean');
    case 'variable': {
      const type = types.get(variableKey(expression.name));
      return type ? good(type) : bad(`«${expression.name}» no está entre las variables del diagrama. Si es un texto, ponlo entre comillas.`);
    }
    case 'not':
      return expect(expression.operand, 'boolean', '«no»');
    case 'negative':
      return expect(expression.operand, 'number', 'El signo «-»');
    case 'binary': {
      const { operator, left, right } = expression;
      if (operator === 'and' || operator === 'or') {
        const use = operator === 'and' ? '«y»' : '«o»';
        const first = expect(left, 'boolean', use);
        return first.ok ? expect(right, 'boolean', use) : first;
      }
      const leftType = typeOfExpression(left, types);
      if (!leftType.ok) return leftType;
      const rightType = typeOfExpression(right, types);
      if (!rightType.ok) return rightType;
      if (leftType.value !== rightType.value) return bad(`«${operator}» no se puede usar entre un ${TYPE_NAMES[leftType.value]} y un ${TYPE_NAMES[rightType.value]}.`);
      if (operator === '=' || operator === '!=') return good('boolean');
      if (operator === '+' && leftType.value === 'text') return good('text');
      if (leftType.value !== 'number') return bad(`«${operator}» solo se usa entre números.`);
      return good(COMPARISONS.has(operator) ? 'boolean' : 'number');
    }
  }
}

/** Quita el ruido de los decimales binarios: 0.1 + 0.2 es 0.3. */
const tidy = (value: number): number => Number(value.toPrecision(12));

/** Calcula una expresión ya revisada por typeOfExpression. Falla si falta un valor o se divide entre cero. */
export function evaluateExpression(expression: Expression, values: VariableValues): Checked<VariableValue> {
  switch (expression.kind) {
    case 'value':
      return good(expression.value);
    case 'variable': {
      const value = values[variableKey(expression.name)] ?? null;
      return value === null ? bad(`«${expression.name}» todavía no tiene valor.`) : good(value);
    }
    case 'not':
    case 'negative': {
      const operand = evaluateExpression(expression.operand, values);
      if (!operand.ok) return operand;
      return good(expression.kind === 'not' ? !operand.value : -(operand.value as number));
    }
    case 'binary': {
      const { operator } = expression;
      const left = evaluateExpression(expression.left, values);
      if (!left.ok) return left;
      // «y» y «o» no miran el segundo lado si el primero ya decide.
      if (operator === 'and' && left.value === false) return left;
      if (operator === 'or' && left.value === true) return left;
      const right = evaluateExpression(expression.right, values);
      if (!right.ok) return right;
      return operate(operator, left.value, right.value);
    }
  }
}

function operate(operator: Operator, left: VariableValue, right: VariableValue): Checked<VariableValue> {
  if (operator === 'and' || operator === 'or') return good(right);
  if (operator === '=') return good(left === right);
  if (operator === '!=') return good(left !== right);
  if (operator === '+' && typeof left === 'string') {
    const joined = left + String(right);
    return joined.length > MAX_LENGTH ? bad('El texto resultante es demasiado largo.') : good(joined);
  }
  const a = left as number;
  const b = right as number;
  switch (operator) {
    case '<': return good(a < b);
    case '<=': return good(a <= b);
    case '>': return good(a > b);
    case '>=': return good(a >= b);
    default: {
      if ((operator === '/' || operator === '%') && b === 0) return bad('No se puede dividir entre cero.');
      const result = tidy(operator === '+' ? a + b : operator === '-' ? a - b : operator === '*' ? a * b : operator === '/' ? a / b : a % b);
      return Number.isFinite(result) ? good(result) : bad('El número resultante es demasiado grande.');
    }
  }
}
