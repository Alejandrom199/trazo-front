import type { DiagramVariable } from './diagram';
import {
  evaluateExpression, formatValue, parseExpression, TYPE_NAMES, typeOfExpression, variableKey, variablesIn,
  type Checked, type Expression, type VariableType, type VariableValue, type VariableValues,
} from './expression';

/**
 * Cuándo cambia una variable: reglas «cuando pase esto, entonces esto otro» que
 * viven en la variable y solo señalan la figura o la flecha.
 *
 * Reglas:
 * - Un cambio ocurre al pasar por una figura, al salir por un camino o cuando un
 *   subproceso termina con cierto resultado.
 * - Los cambios de un mismo momento se hacen en el orden de la lista: de arriba
 *   abajo, variable por variable. Las decisiones eligen después.
 * - Una variable conserva su tipo, y un cambio que no se puede calcular se salta
 *   y se avisa: la variable se queda como estaba.
 * - Que cambie una variable no dispara cambios en otra: así no hay bucles ocultos.
 */

export type ChangeTrigger =
  /** El recorrido pasa por una figura. */
  | { on: 'node'; nodeId: string }
  /** El recorrido sale por un camino. */
  | { on: 'edge'; edgeId: string }
  /** El subproceso de esa figura termina con ese resultado. */
  | { on: 'outcome'; nodeId: string; outcome: string };

/** `value` es una expresión: «1», «máximo» o «total * 2». */
export type ChangeEffect = { do: 'set'; value: string } | { do: 'add'; value: string } | { do: 'subtract'; value: string } | { do: 'toggle' } | { do: 'reset' };

export interface VariableChange {
  when: ChangeTrigger;
  then: ChangeEffect;
}

const EFFECTS_BY_TYPE: Record<VariableType, readonly ChangeEffect['do'][]> = {
  number: ['add', 'subtract', 'set', 'reset'],
  text: ['set', 'reset'],
  boolean: ['set', 'toggle', 'reset'],
};

const SUGGESTED: Record<VariableType, ChangeEffect> = { number: { do: 'add', value: '1' }, text: { do: 'set', value: '""' }, boolean: { do: 'toggle' } };

/** Con qué empieza un cambio nuevo, ya válido para su tipo. */
export const suggestedEffect = (type: VariableType): ChangeEffect => SUGGESTED[type];

/** Si ese cambio tiene sentido para el tipo, mirando solo la operación o el tipo de un valor escrito tal cual. */
export function fitsType(effect: ChangeEffect, type: VariableType): boolean {
  if (!EFFECTS_BY_TYPE[type].includes(effect.do)) return false;
  if (!('value' in effect)) return true;
  const parsed = parseExpression(effect.value);
  if (!parsed.ok || variablesIn(parsed.value).length > 0) return true;
  const result = typeOfExpression(parsed.value, new Map());
  return !result.ok || result.value === type;
}

/** Identifica un «cuándo», p. ej. como valor de una opción. */
export const triggerKey = (trigger: ChangeTrigger): string =>
  trigger.on === 'edge' ? `edge:${trigger.edgeId}` : trigger.on === 'node' ? `node:${trigger.nodeId}` : `outcome:${trigger.nodeId}:${trigger.outcome}`;

/** Los mismos cambios señalando a otras figuras y flechas (al crear un diagrama desde un ejemplo). */
export const remapChanges = (changes: readonly VariableChange[], nodeId: (id: string) => string, edgeId: (id: string) => string): VariableChange[] =>
  changes.map(({ when, then }) => ({ when: when.on === 'edge' ? { ...when, edgeId: edgeId(when.edgeId) } : { ...when, nodeId: nodeId(when.nodeId) }, then: { ...then } }));

export const typesOf = (variables: readonly DiagramVariable[]): Map<string, VariableType> =>
  new Map(variables.map((variable) => [variableKey(variable.name), variable.type]));

/** Lo que valdrá la variable, como expresión ya revisada; null si se queda sin valor. */
export function effectExpression(variable: DiagramVariable, effect: ChangeEffect, variables: readonly DiagramVariable[]): Checked<Expression | null> {
  const expression = buildExpression(variable, effect);
  if (!expression.ok || expression.value === null) return expression;
  const type = typeOfExpression(expression.value, typesOf(variables));
  if (!type.ok) return type;
  if (type.value !== variable.type) return { ok: false, error: `«${variable.name}» es un ${TYPE_NAMES[variable.type]} y recibiría un ${TYPE_NAMES[type.value]}.` };
  return expression;
}

function buildExpression({ name, initial }: DiagramVariable, effect: ChangeEffect): Checked<Expression | null> {
  const itself: Expression = { kind: 'variable', name };
  if (effect.do === 'reset') return { ok: true, value: initial === null ? null : { kind: 'value', value: initial } };
  if (effect.do === 'toggle') return { ok: true, value: { kind: 'not', operand: itself } };
  if (effect.value.trim() === '') return { ok: false, error: 'Falta escribir el valor.' };
  const value = parseExpression(effect.value);
  if (!value.ok || effect.do === 'set') return value;
  return { ok: true, value: { kind: 'binary', operator: effect.do === 'add' ? '+' : '-', left: itself, right: value.value } };
}

/** «intentos suma 1», para nombrar un cambio sin hacerlo. */
export function describeEffect(name: string, effect: ChangeEffect): string {
  switch (effect.do) {
    case 'add': return `${name} suma ${effect.value}`;
    case 'subtract': return `${name} resta ${effect.value}`;
    case 'set': return `${name} pasa a valer ${effect.value}`;
    case 'toggle': return `${name} cambia entre sí y no`;
    case 'reset': return `${name} vuelve a su valor inicial`;
  }
}

const targetOf = (when: ChangeTrigger): string => (when.on === 'edge' ? when.edgeId : when.nodeId);

/** Lo que cambia por una figura o una flecha, para leerlo junto a ella: «intentos suma 1». */
export const effectsAt = (variables: readonly DiagramVariable[], elementId: string): string[] =>
  variables.flatMap(({ name, changes }) =>
    changes.flatMap(({ when, then }) => {
      if (targetOf(when) !== elementId) return [];
      const effect = describeEffect(name, then);
      return [when.on === 'outcome' ? `si termina en «${when.outcome}», ${effect}` : effect];
    }));

/** Los nombres de las variables que cambian por una figura o una flecha. */
export const variablesChangedAt = (variables: readonly DiagramVariable[], elementId: string): string[] =>
  variables.filter(({ changes }) => changes.some(({ when }) => targetOf(when) === elementId)).map((variable) => variable.name);

/** Los cambios que dispara algo, en el orden en que se hacen. */
const changesOn = (variables: readonly DiagramVariable[], fires: (trigger: ChangeTrigger) => boolean): { variable: DiagramVariable; index: number; change: VariableChange }[] =>
  variables.flatMap((variable) => variable.changes.flatMap((change, index) => (fires(change.when) ? [{ variable, index, change }] : [])));

/** Identifica un cambio dentro del diagrama, para señalar el que acaba de hacerse. */
export const changeKey = (name: string, index: number): string => `${variableKey(name)}:${index}`;

export interface ChangesRun {
  values: VariableValues;
  /** Lo que cambió, para contarlo: «intentos pasa de 0 a 1». */
  changes: string[];
  problems: string[];
  /** Los cambios hechos (changeKey). */
  applied: string[];
}

/** Hace, en orden, los cambios que dispara algo que acaba de pasar. */
export function runChanges(variables: readonly DiagramVariable[], fires: (trigger: ChangeTrigger) => boolean, values: VariableValues): ChangesRun {
  const run: ChangesRun = { values: { ...values }, changes: [], problems: [], applied: [] };
  for (const { variable, index, change } of changesOn(variables, fires)) {
    const { name } = variable;
    const expression = effectExpression(variable, change.then, variables);
    const result: Checked<VariableValue | null> = !expression.ok || expression.value === null ? (expression as Checked<null>) : evaluateExpression(expression.value, run.values);
    if (!result.ok) {
      run.problems.push(`no se pudo hacer «${describeEffect(name, change.then)}»: ${result.error}`);
      continue;
    }
    run.changes.push(describeChange(name, run.values[variableKey(name)] ?? null, result.value));
    run.values[variableKey(name)] = result.value;
    run.applied.push(changeKey(name, index));
  }
  return run;
}

function describeChange(name: string, before: VariableValue | null, after: VariableValue | null): string {
  if (before === after) return `${name} sigue ${after === null ? '' : 'en '}${formatValue(after)}`;
  if (after === null) return `${name} se queda sin valor`;
  return before === null ? `${name} toma ${formatValue(after)}` : `${name} pasa de ${formatValue(before)} a ${formatValue(after)}`;
}

// ── Escribir un valor en un campo ──────────────────────────────────────────────

/** Un texto suelto se escribe sin comillas; lo demás, tal como es la expresión. */
export function valueToInput(value: string): string {
  const parsed = parseExpression(value);
  return parsed.ok && parsed.value.kind === 'value' && typeof parsed.value.value === 'string' ? parsed.value.value : value;
}

/** Lo escrito en un campo, como expresión: un texto se pone entre comillas salvo que ya sea una expresión de texto. */
export function inputToValue(input: string, type: VariableType, variables: readonly DiagramVariable[]): string {
  const text = input.trim();
  if (type === 'number') return text.replace(/^(-?\d+),(\d+)$/, '$1.$2');
  if (type === 'boolean') return text;
  const parsed = parseExpression(text);
  const result = parsed.ok ? typeOfExpression(parsed.value, typesOf(variables)) : null;
  return result?.ok && result.value === 'text' ? text : `"${text.replaceAll('"', '')}"`;
}
