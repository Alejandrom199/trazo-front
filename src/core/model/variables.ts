import type { Diagram, DiagramNode, DiagramVariable } from './diagram';
import {
  evaluateExpression,
  formatValue,
  isReservedWord,
  parseExpression,
  tokenize,
  TYPE_NAMES,
  typeOfExpression,
  variableKey,
  variablesIn,
  type Checked,
  type Expression,
  type VariableType,
  type VariableValue,
  type VariableValues,
} from './expression';
import { isElseGuard } from './walkMemory';

/**
 * Variables de un diagrama: datos con nombre, tipo y valor inicial que las
 * acciones cambian (asignaciones) y las decisiones leen (guardas).
 *
 * Reglas:
 * - Sin variables declaradas, toda guarda es texto: nada cambia.
 * - Una guarda se calcula solo si se lee como expresión y nombra una variable
 *   declarada; «pago aprobado» o «sí» siguen siendo texto que elige el usuario.
 * - Las asignaciones de una acción van una por línea y se hacen en orden.
 * - Una variable conserva su tipo: a un número no se le asigna un texto.
 */

/** Dónde guarda una acción sus asignaciones (en `props`), una por línea. */
export const ASSIGNMENTS_KEY = 'assignments';

export const readAssignments = (node: DiagramNode): string => {
  const text = node.props[ASSIGNMENTS_KEY];
  return typeof text === 'string' ? text.trim() : '';
};

/** Sus asignaciones en una lista, para mostrarlas. */
export const assignmentLines = (node: DiagramNode): string[] => readAssignments(node).split('\n').map((line) => line.trim()).filter(Boolean);

const typesOf = (variables: readonly DiagramVariable[]) => new Map<string, VariableType>(variables.map((variable) => [variableKey(variable.name), variable.type]));

export const initialValues = (variables: readonly DiagramVariable[]): VariableValues =>
  Object.fromEntries(variables.map((variable) => [variableKey(variable.name), variable.initial]));

// ── Declaración ────────────────────────────────────────────────────────────────

const VARIABLE_NAME = /^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u;
const MAX_NAME = 40;

export const matchesType = (value: unknown, type: VariableType): value is VariableValue =>
  type === 'number' ? typeof value === 'number' && Number.isFinite(value) : typeof value === (type === 'text' ? 'string' : 'boolean');

/** Por qué no sirve ese nombre, o null si sirve. `others`: las demás variables. */
export function variableNameProblem(name: string, others: readonly DiagramVariable[]): string | null {
  if (name === '') return 'Escribe un nombre.';
  if (name.length > MAX_NAME) return `Usa ${MAX_NAME} caracteres como mucho.`;
  if (!VARIABLE_NAME.test(name)) return 'Usa letras, números y «_», sin espacios y sin empezar por número.';
  if (isReservedWord(name)) return `«${name}» es una palabra de las expresiones: usa otro nombre.`;
  if (others.some((other) => variableKey(other.name) === variableKey(name))) return `Ya hay una variable «${name}».`;
  return null;
}

/** Agrega una variable numérica en 0, con un nombre libre. */
export function addVariable(diagram: Diagram): Diagram {
  let number = diagram.variables.length + 1;
  while (variableNameProblem(`variable${number}`, diagram.variables)) number += 1;
  return { ...diagram, variables: [...diagram.variables, { name: `variable${number}`, type: 'number', initial: 0 }] };
}

const DEFAULTS: Record<VariableType, VariableValue> = { number: 0, text: '', boolean: false };

/** Cambia el tipo o el valor inicial. Al cambiar de tipo, el valor vuelve al básico del nuevo tipo. */
export function updateVariable(diagram: Diagram, name: string, patch: { type?: VariableType; initial?: VariableValue | null }): Diagram {
  return {
    ...diagram,
    variables: diagram.variables.map((variable) => {
      if (variable.name !== name) return variable;
      const type = patch.type ?? variable.type;
      const initial = patch.initial !== undefined ? patch.initial : variable.initial;
      return { ...variable, type, initial: initial === null || matchesType(initial, type) ? initial : DEFAULTS[type] };
    }),
  };
}

/** Quita la variable; lo que la usaba queda señalado en Problemas. */
export const removeVariable = (diagram: Diagram, name: string): Diagram => ({ ...diagram, variables: diagram.variables.filter((variable) => variable.name !== name) });

/** Cambia el nombre de una variable y el de todos sus usos en guardas y asignaciones. */
export function renameVariable(diagram: Diagram, from: string, to: string): Diagram {
  const rename = (text: string) => replaceName(text, from, to);
  return {
    ...diagram,
    variables: diagram.variables.map((variable) => (variable.name === from ? { ...variable, name: to } : variable)),
    nodes: diagram.nodes.map((node) => {
      const text = readAssignments(node);
      const renamed = text.split('\n').map(rename).join('\n');
      return renamed === text ? node : { ...node, props: { ...node.props, [ASSIGNMENTS_KEY]: renamed } };
    }),
    // Una guarda que es texto («intentos agotados») no se toca aunque contenga la palabra.
    edges: diagram.edges.map((edge) => (edge.guard && readGuard(edge.guard, diagram.variables).kind !== 'text' ? { ...edge, guard: rename(edge.guard) } : edge)),
  };
}

function replaceName(text: string, from: string, to: string): string {
  const tokens = tokenize(text);
  if (!tokens.ok) return text;
  return [...tokens.value].reverse().reduce((current, token) =>
    token.kind === 'name' && variableKey(token.text) === variableKey(from) ? current.slice(0, token.start) + to + current.slice(token.start + token.text.length) : current, text);
}

// ── Asignaciones ───────────────────────────────────────────────────────────────

export interface Assignment {
  name: string;
  expression: Expression;
}

/** Una línea «variable = expresión», revisada contra las variables declaradas. */
function readAssignment(line: string, variables: readonly DiagramVariable[]): Checked<Assignment> {
  const parts = /^\s*([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*:?=(?!=)(.*)$/u.exec(line);
  if (!parts) return { ok: false, error: 'Escríbela como «variable = valor», p. ej. «intentos = intentos + 1».' };
  const target = variables.find((variable) => variableKey(variable.name) === variableKey(parts[1]!));
  if (!target) return { ok: false, error: `«${parts[1]}» no está entre las variables del diagrama.` };
  const expression = parseExpression(parts[2]!);
  if (!expression.ok) return expression;
  const type = typeOfExpression(expression.value, typesOf(variables));
  if (!type.ok) return type;
  if (type.value !== target.type) return { ok: false, error: `«${target.name}» es un ${TYPE_NAMES[target.type]} y se le asigna un ${TYPE_NAMES[type.value]}.` };
  return { ok: true, value: { name: target.name, expression: expression.value } };
}

/** Las asignaciones de una acción, línea por línea; las vacías se saltan. */
export const parseAssignments = (text: string, variables: readonly DiagramVariable[]): { line: string; result: Checked<Assignment> }[] =>
  text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => ({ line, result: readAssignment(line, variables) }));

export interface AssignmentRun {
  values: VariableValues;
  /** Lo que cambió, para contarlo: «intentos pasa de 0 a 1». */
  changes: string[];
  problems: string[];
}

/** Hace las asignaciones en orden. La que falla se salta: su variable conserva el valor que tenía. */
export function runAssignments(text: string, variables: readonly DiagramVariable[], values: VariableValues): AssignmentRun {
  const run: AssignmentRun = { values: { ...values }, changes: [], problems: [] };
  for (const { line, result } of parseAssignments(text, variables)) {
    const outcome = result.ok ? evaluateExpression(result.value.expression, run.values) : result;
    if (!result.ok || !outcome.ok) {
      run.problems.push(`no se pudo hacer «${line}»: ${outcome.ok ? '' : outcome.error}`);
      continue;
    }
    const { name } = result.value;
    const before = run.values[variableKey(name)] ?? null;
    run.values[variableKey(name)] = outcome.value;
    run.changes.push(before === outcome.value ? `${name} sigue en ${formatValue(outcome.value)}` : before === null ? `${name} toma ${formatValue(outcome.value)}` : `${name} pasa de ${formatValue(before)} a ${formatValue(outcome.value)}`);
  }
  return run;
}

// ── Guardas ────────────────────────────────────────────────────────────────────

/** text: la elige el usuario. condition: se calcula. invalid: quiere ser una condición, pero tiene un error. */
export type GuardReading = { kind: 'text' } | { kind: 'condition'; expression: Expression } | { kind: 'invalid'; error: string };

const TEXT: GuardReading = { kind: 'text' };

export function readGuard(guard: string, variables: readonly DiagramVariable[]): GuardReading {
  if (variables.length === 0 || isElseGuard(guard)) return TEXT;
  const types = typesOf(variables);
  const compares = /[<>=≠≤≥]/.test(guard);
  const parsed = parseExpression(guard);
  if (!parsed.ok) {
    const tokens = tokenize(guard);
    const mentions = tokens.ok ? tokens.value.some((token) => token.kind === 'name' && types.has(variableKey(token.text))) : true;
    return compares && mentions ? { kind: 'invalid', error: parsed.error } : TEXT;
  }
  const names = variablesIn(parsed.value);
  // «disponible» o «3» sin variables declaradas de por medio es texto; «stock > 0» sí quería ser una condición.
  if (!names.some((name) => types.has(variableKey(name))) && !(compares && names.length > 0)) return TEXT;
  const type = typeOfExpression(parsed.value, types);
  if (!type.ok) return { kind: 'invalid', error: type.error };
  if (type.value !== 'boolean') return { kind: 'invalid', error: `Una guarda se cumple o no se cumple, y esta da un ${TYPE_NAMES[type.value]}. Compárala con algo, p. ej. «${guard.trim()} ${type.value === 'number' ? '> 0' : '= "texto"'}».` };
  return { kind: 'condition', expression: parsed.value };
}

/** «intentos vale 2 y máximo vale 3». */
function describeValues(expressions: readonly Expression[], variables: readonly DiagramVariable[], values: VariableValues): string {
  const keys = [...new Set(expressions.flatMap(variablesIn).map(variableKey))];
  const parts = keys.map((key) => {
    const value = values[key] ?? null;
    const name = variables.find((variable) => variableKey(variable.name) === key)?.name ?? key;
    return value === null ? `${name} no tiene valor` : `${name} vale ${formatValue(value)}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : (parts[0] ?? '');
}

/**
 * Qué dicen las variables en una decisión:
 * - one: se cumple una sola salida (o ninguna, y hay [else]).
 * - several: se cumplen varias a la vez; las guardas se solapan.
 * - none: no se cumple ninguna y no hay [else]: el proceso no puede seguir.
 * - open: alguna salida es texto o no se pudo calcular; elige el usuario.
 */
export type GuardDecision =
  | { kind: 'one'; edgeId: string; reason: string }
  | { kind: 'several'; edgeIds: string[]; reason: string }
  | { kind: 'none'; reason: string }
  | { kind: 'open'; problems: string[] };

/** null: ninguna salida usa variables. */
export function decideByVariables(exits: readonly { edgeId: string; guard: string }[], variables: readonly DiagramVariable[], values: VariableValues): GuardDecision | null {
  const conditions: Expression[] = [];
  const problems: string[] = [];
  const met: string[] = [];
  let otherwise: string | null = null;
  let unknown = false;
  for (const { edgeId, guard } of exits) {
    if (isElseGuard(guard)) {
      otherwise ??= edgeId;
      continue;
    }
    const reading = readGuard(guard, variables);
    if (reading.kind === 'condition') conditions.push(reading.expression);
    const result = reading.kind === 'condition' ? evaluateExpression(reading.expression, values) : null;
    if (result?.ok) {
      if (result.value === true) met.push(edgeId);
      continue;
    }
    unknown = true;
    const error = reading.kind === 'invalid' ? reading.error : result && !result.ok ? result.error : null;
    if (error) problems.push(`no se puede calcular [${guard}]: ${error}`);
  }
  if (conditions.length === 0 && problems.length === 0) return null;

  if (unknown) return { kind: 'open', problems };
  const reason = `${describeValues(conditions, variables, values)}.`;
  if (met.length === 1) return { kind: 'one', edgeId: met[0]!, reason };
  if (met.length > 1) return { kind: 'several', edgeIds: met, reason };
  return otherwise ? { kind: 'one', edgeId: otherwise, reason } : { kind: 'none', reason };
}

/**
 * Las variables que pueden cambiar el camino: las que leen las guardas y las que
 * sirven para calcularlas. Las demás (un total que solo se muestra) no abren caminos.
 */
export function decisiveKeys(guards: readonly string[], assignments: readonly string[], variables: readonly DiagramVariable[]): string[] {
  const keys = new Set(guards.flatMap((guard) => {
    const reading = readGuard(guard, variables);
    return reading.kind === 'condition' ? variablesIn(reading.expression).map(variableKey) : [];
  }));
  const parsed = assignments.flatMap((text) => parseAssignments(text, variables)).flatMap(({ result }) => (result.ok ? [result.value] : []));
  for (let size = -1; size !== keys.size; ) {
    size = keys.size;
    for (const { name, expression } of parsed) if (keys.has(variableKey(name))) for (const used of variablesIn(expression)) keys.add(variableKey(used));
  }
  return [...keys].sort();
}
