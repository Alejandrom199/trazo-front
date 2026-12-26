import type { Diagram, DiagramVariable } from './diagram';
import { isReservedWord, variableKey, type VariableType, type VariableValue, type VariableValues } from './expression';
import { fitsType, suggestedEffect } from './variableChanges';

/**
 * Variables de un diagrama: datos con nombre, tipo y valor inicial que viven
 * fuera de las figuras. Cada una sabe cuándo cambia (`changes`, ver
 * variableChanges.ts) y las decisiones se enlazan a ella para elegir el camino
 * (ver decisionLinks.ts).
 */

export const initialValues = (variables: readonly DiagramVariable[]): VariableValues =>
  Object.fromEntries(variables.map((variable) => [variableKey(variable.name), variable.initial]));

export const findVariable = (variables: readonly DiagramVariable[], name: string): DiagramVariable | undefined =>
  variables.find((variable) => variableKey(variable.name) === variableKey(name));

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
  return { ...diagram, variables: [...diagram.variables, { name: `variable${number}`, type: 'number', initial: 0, changes: [] }] };
}

const DEFAULTS: Record<VariableType, VariableValue> = { number: 0, text: '', boolean: false };

/**
 * Cambia el tipo, el valor inicial o los cambios. Al cambiar de tipo, el valor vuelve al básico
 * del nuevo tipo y un cambio que ya no tiene sentido (sumar a un texto) pasa a ser el habitual.
 */
export function updateVariable(diagram: Diagram, name: string, patch: Partial<Pick<DiagramVariable, 'type' | 'initial' | 'changes'>>): Diagram {
  return {
    ...diagram,
    variables: diagram.variables.map((variable) => {
      if (variable.name !== name) return variable;
      const { type, initial, changes } = { ...variable, ...patch };
      return {
        name,
        type,
        initial: initial === null || matchesType(initial, type) ? initial : DEFAULTS[type],
        changes: type === variable.type ? changes : changes.map((change) => (fitsType(change.then, type) ? change : { ...change, then: suggestedEffect(type) })),
      };
    }),
  };
}

/** Quita la variable con sus cambios; las decisiones que la usaban quedan señaladas en Problemas. */
export const removeVariable = (diagram: Diagram, name: string): Diagram => ({ ...diagram, variables: diagram.variables.filter((variable) => variable.name !== name) });

/** Los valores por los que fue pasando una variable, sin repetir los pasos en los que no cambió. */
export function valuesOver(history: readonly VariableValues[], name: string): (VariableValue | null)[] {
  const values = history.map((step) => step[variableKey(name)] ?? null);
  return values.filter((value, index) => index === 0 || value !== values[index - 1]);
}
