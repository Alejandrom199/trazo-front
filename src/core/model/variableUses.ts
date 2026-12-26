import { DECISION_LINK_KEY, readDecisionLink, readExit } from './decisionLinks';
import type { Diagram, DiagramNode } from './diagram';
import { tokenize, variableKey, variablesIn } from './expression';
import type { ElementIds } from './operations';
import { effectExpression, type ChangeEffect } from './variableChanges';

/** Dónde aparece una variable en el resto del diagrama: qué decide, qué la nombra y qué hay que tocar al renombrarla o quitarla. */

const reads = (diagram: Diagram, edgeId: string): string[] => {
  const edge = diagram.edges.find((candidate) => candidate.id === edgeId)!;
  const reading = readExit(diagram, edge);
  return reading.kind === 'condition' ? variablesIn(reading.expression).map(variableKey) : [];
};

/** Las decisiones que eligen el camino con ella: enlazadas o porque una de sus salidas la nombra. */
export function decisionsBy(diagram: Diagram, name: string): DiagramNode[] {
  const key = variableKey(name);
  const readers = new Set(diagram.edges.filter((edge) => edge.guard && reads(diagram, edge.id).includes(key)).map((edge) => edge.sourceId));
  return diagram.nodes.filter((node) => {
    const link = readDecisionLink(node);
    return readers.has(node.id) || (typeof link === 'string' && variableKey(link) === key);
  });
}

/** Las figuras y flechas que la cambian y las que deciden con ella, para señalarlas en el lienzo. */
export function variableElements(diagram: Diagram, name: string): ElementIds {
  const triggers = diagram.variables.filter((variable) => variable.name === name).flatMap((variable) => variable.changes.map((change) => change.when));
  return {
    nodeIds: [...new Set([...triggers.flatMap((when) => (when.on === 'edge' ? [] : [when.nodeId])), ...decisionsBy(diagram, name).map((node) => node.id)])],
    edgeIds: [...new Set([
      ...triggers.flatMap((when) => (when.on === 'edge' ? [when.edgeId] : [])),
      ...diagram.edges.filter((edge) => edge.guard && reads(diagram, edge.id).includes(variableKey(name))).map((edge) => edge.id),
    ])],
  };
}

/** Quita la variable con sus cambios. Las decisiones que la usaban pasan a «elijo yo», con sus caminos como estaban escritos. */
export function removeVariable(diagram: Diagram, name: string): Diagram {
  const orphans = new Set(decisionsBy(diagram, name));
  return {
    ...diagram,
    variables: diagram.variables.filter((variable) => variable.name !== name),
    nodes: diagram.nodes.map((node) => (orphans.has(node) ? { ...node, props: { ...node.props, [DECISION_LINK_KEY]: null } } : node)),
  };
}

/** Cambia el nombre de una variable y el de todos sus usos: enlaces, guardas y valores de otros cambios. */
export function renameVariable(diagram: Diagram, from: string, to: string): Diagram {
  const rename = (text: string) => replaceName(text, from, to);
  const inEffect = (effect: ChangeEffect): ChangeEffect => ('value' in effect ? { ...effect, value: rename(effect.value) } : effect);
  return {
    ...diagram,
    variables: diagram.variables.map((variable) => ({
      ...variable,
      name: variable.name === from ? to : variable.name,
      changes: variable.changes.map((change) => ({ ...change, then: inEffect(change.then) })),
    })),
    nodes: diagram.nodes.map((node) => {
      const link = readDecisionLink(node);
      return typeof link === 'string' && variableKey(link) === variableKey(from) ? { ...node, props: { ...node.props, [DECISION_LINK_KEY]: to } } : node;
    }),
    // Una guarda que es texto («intentos agotados») no se toca aunque contenga la palabra.
    edges: diagram.edges.map((edge) => (edge.guard && readExit(diagram, edge).kind !== 'text' ? { ...edge, guard: rename(edge.guard) } : edge)),
  };
}

function replaceName(text: string, from: string, to: string): string {
  const tokens = tokenize(text);
  if (!tokens.ok) return text;
  return [...tokens.value].reverse().reduce((current, token) =>
    token.kind === 'name' && variableKey(token.text) === variableKey(from) ? current.slice(0, token.start) + to + current.slice(token.start + token.text.length) : current, text);
}

/**
 * Las variables que pueden cambiar el camino: las que leen las decisiones y las que
 * sirven para calcularlas. Las demás (un total que solo se muestra) no abren caminos.
 */
export function decisiveKeys(diagram: Diagram): string[] {
  const keys = new Set(diagram.edges.flatMap((edge) => (edge.guard ? reads(diagram, edge.id) : [])));
  const sources = diagram.variables.flatMap((variable) =>
    variable.changes.flatMap(({ then }) => {
      const expression = effectExpression(variable, then, diagram.variables);
      return expression.ok && expression.value ? [{ key: variableKey(variable.name), used: variablesIn(expression.value).map(variableKey) }] : [];
    }));
  for (let size = -1; size !== keys.size; ) {
    size = keys.size;
    for (const { key, used } of sources) if (keys.has(key)) for (const other of used) keys.add(other);
  }
  return [...keys].sort();
}

