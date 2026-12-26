import type { Diagram, DiagramEdge, DiagramNode, DiagramVariable } from './diagram';
import {
  evaluateExpression, formatValue, parseExpression, tokenize, TYPE_NAMES, typeOfExpression, variableKey, variablesIn,
  type Expression, type VariableValues,
} from './expression';
import { typesOf } from './variableChanges';
import { findVariable } from './variables';
import { isElseGuard, normalizeAnswer } from './walkMemory';

/**
 * Decisiones enlazadas a una variable: la decisión guarda a cuál y cada salida
 * dice, en su guarda, en qué caso se toma.
 *
 * Reglas:
 * - Sin variables declaradas, toda guarda es texto: nada cambia.
 * - Una guarda se calcula solo si se lee como expresión y nombra una variable
 *   declarada; «pago aprobado» sigue siendo texto que elige el usuario.
 * - Sin enlace, una decisión se calcula si sus guardas nombran variables. Con
 *   «elijo yo» (null) nunca se calcula, aunque las nombren.
 */

// ── Enlace ─────────────────────────────────────────────────────────────────────

/** Dónde guarda una decisión su enlace (en `props`). */
export const DECISION_LINK_KEY = 'decidesBy';

/** El nombre de una variable; null: elige el usuario; undefined: no se ha dicho. */
export type DecisionLink = string | null | undefined;

export function readDecisionLink(node: DiagramNode | undefined): DecisionLink {
  const link = node?.props[DECISION_LINK_KEY];
  return typeof link === 'string' || link === null ? link : undefined;
}

const exitsOf = (diagram: Diagram, nodeId: string): DiagramEdge[] => diagram.edges.filter((edge) => edge.sourceId === nodeId);

/** Cómo se lee la guarda de una flecha, según la decisión de la que sale. */
export const readExit = (diagram: Diagram, edge: DiagramEdge): GuardReading =>
  readGuard(edge.guard ?? '', diagram.variables, readDecisionLink(diagram.nodes.find((node) => node.id === edge.sourceId)));

/** Según qué variable decide: la enlazada o, si no se ha dicho, la primera que nombran sus salidas. null: elige el usuario. */
export function decidingVariable(diagram: Diagram, node: DiagramNode): string | null {
  const link = readDecisionLink(node);
  if (link !== undefined) return link;
  const conditions = exitsOf(diagram, node.id).map((edge) => readExit(diagram, edge));
  const first = conditions.flatMap((reading) => (reading.kind === 'condition' ? variablesIn(reading.expression) : []))[0];
  return first === undefined ? null : (findVariable(diagram.variables, first)?.name ?? null);
}

/**
 * Enlaza una decisión a una variable (null: elige el usuario) y propone el caso de las salidas
 * que no lo tienen: sí y no, o una comparación y «en cualquier otro caso». Lo escrito se respeta;
 * con una variable de texto, [aprobado] pasa a ser que valga «aprobado», y los casos de la
 * variable anterior pasan a la nueva si es del mismo tipo. `exitTypes`: qué
 * flechas son salidas (la que une una nota no lo es).
 */
export function linkDecision(diagram: Diagram, nodeId: string, name: string | null, exitTypes: readonly string[]): Diagram {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return diagram;
  const linked: Diagram = { ...diagram, nodes: diagram.nodes.map((candidate) => (candidate === node ? { ...node, props: { ...node.props, [DECISION_LINK_KEY]: name } } : candidate)) };
  const variable = name === null ? undefined : findVariable(diagram.variables, name);
  if (!variable) return linked;

  const previousName = decidingVariable(diagram, node);
  const previous = previousName === null ? undefined : findVariable(diagram.variables, previousName);
  const exits = exitsOf(diagram, nodeId).filter((edge) => exitTypes.includes(edge.artifactType));
  const kept = new Map<string, string>(exits.map((edge) => {
    const guard = edge.guard?.trim() ?? '';
    const current = previous && previous !== variable ? readCase(guard, previous) : null;
    if (current?.kind !== 'compare') {
      const isPlainText = variable.type === 'text' && guard !== '' && !isElseGuard(guard) && readGuard(guard, diagram.variables).kind === 'text';
      return [edge.id, isPlainText ? writeCase({ kind: 'compare', operator: '=', value: `"${guard.replaceAll('"', '')}"` }, variable) : guard];
    }
    return [edge.id, previous!.type === variable.type ? writeCase(current, variable) : ''];
  }));
  const taken = [...kept.values()].map((guard) => JSON.stringify(readCase(guard, variable)));
  const proposals = suggestedCases(variable).filter((proposal) => !taken.includes(JSON.stringify(proposal)));
  return {
    ...linked,
    edges: diagram.edges.map((edge) => {
      if (!kept.has(edge.id)) return edge;
      const guard = kept.get(edge.id) || (proposals.length > 0 ? writeCase(proposals.shift()!, variable) : '');
      return guard === (edge.guard ?? '') ? edge : { ...edge, guard: guard || null };
    }),
  };
}

// ── Casos ──────────────────────────────────────────────────────────────────────

export type CaseOperator = '<' | '<=' | '=' | '!=' | '>=' | '>';

/** En qué caso se toma una salida, para elegirlo en vez de escribirlo. */
export type DecisionCase =
  | { kind: 'none' }
  | { kind: 'compare'; operator: CaseOperator; value: string }
  | { kind: 'else' }
  /** Una condición o un texto que no cabe en lo anterior. */
  | { kind: 'custom'; text: string };

const YES = { kind: 'compare', operator: '=', value: 'sí' } as const satisfies DecisionCase;
const NO = { kind: 'compare', operator: '=', value: 'no' } as const satisfies DecisionCase;
const ELSE = { kind: 'else' } as const satisfies DecisionCase;
const CASE_OPERATORS: ReadonlySet<string> = new Set<CaseOperator>(['<', '<=', '=', '!=', '>=', '>']);

function suggestedCases({ type, initial }: DiagramVariable): DecisionCase[] {
  if (type === 'boolean') return [YES, NO];
  return [type === 'number' ? { kind: 'compare', operator: '>', value: '0' } : { kind: 'compare', operator: '=', value: `"${initial ?? ''}"` }, ELSE];
}

/** Sí o no, escrito como sea; null si es otra cosa. */
function yesOrNo(guard: string): boolean | null {
  const answer = normalizeAnswer(guard);
  return answer === 'si' ? true : answer === 'no' ? false : null;
}

export function readCase(guard: string, variable: DiagramVariable): DecisionCase {
  const text = guard.trim();
  if (text === '') return { kind: 'none' };
  if (isElseGuard(text)) return ELSE;
  const isLinked = (expression: Expression) => expression.kind === 'variable' && variableKey(expression.name) === variableKey(variable.name);
  const parsed = parseExpression(text);
  if (variable.type === 'boolean') {
    const answer = yesOrNo(text);
    if (answer !== null) return answer ? YES : NO;
    if (parsed.ok && isLinked(parsed.value)) return YES;
    if (parsed.ok && parsed.value.kind === 'not' && isLinked(parsed.value.operand)) return NO;
  }
  // Con la variable sola a la izquierda, el valor es todo lo que va tras el operador.
  if (parsed.ok && parsed.value.kind === 'binary' && isLinked(parsed.value.left) && CASE_OPERATORS.has(parsed.value.operator)) {
    const tokens = tokenize(text);
    const start = tokens.ok ? tokens.value[2]?.start : undefined;
    if (start !== undefined && tokens.ok && tokens.value[0]!.kind === 'name') {
      const value = text.slice(start).trim();
      const answer = variable.type === 'boolean' && parsed.value.operator === '=' ? yesOrNo(value) : null;
      return answer === null ? { kind: 'compare', operator: parsed.value.operator as CaseOperator, value } : answer ? YES : NO;
    }
  }
  return { kind: 'custom', text };
}

export function writeCase(item: DecisionCase, variable: DiagramVariable): string {
  switch (item.kind) {
    case 'none': return '';
    case 'else': return 'else';
    case 'custom': return item.text;
    case 'compare': return variable.type === 'boolean' && item.operator === '=' && yesOrNo(item.value) !== null ? item.value : `${variable.name} ${item.operator} ${item.value}`;
  }
}

// ── Guardas ────────────────────────────────────────────────────────────────────

/** text: la elige el usuario. condition: se calcula. invalid: quiere ser una condición, pero tiene un error. */
export type GuardReading = { kind: 'text' } | { kind: 'condition'; expression: Expression } | { kind: 'invalid'; error: string };

const TEXT: GuardReading = { kind: 'text' };

/** `link`: a qué está enlazada la decisión de la que sale. Enlazada a una variable de sí o no, [sí] y [no] son su valor. */
export function readGuard(guard: string, variables: readonly DiagramVariable[], link?: DecisionLink): GuardReading {
  if (link === null || variables.length === 0 || isElseGuard(guard)) return TEXT;
  const linked = link === undefined ? undefined : findVariable(variables, link);
  const answer = linked?.type === 'boolean' ? yesOrNo(guard) : null;
  if (linked && answer !== null) return { kind: 'condition', expression: { kind: 'binary', operator: '=', left: { kind: 'variable', name: linked.name }, right: { kind: 'value', value: answer } } };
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

/** null: ninguna salida usa variables, o el usuario prefirió elegir. */
export function decideByVariables(exits: readonly { edgeId: string; guard: string }[], variables: readonly DiagramVariable[], values: VariableValues, link?: DecisionLink): GuardDecision | null {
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
    const reading = readGuard(guard, variables, link);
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
