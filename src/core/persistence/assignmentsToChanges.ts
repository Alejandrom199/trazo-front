import { parseExpression, variableKey, variablesIn, type ChangeEffect, type VariableChange } from '@/core/model';

/**
 * Paso de v6 a v7. Antes, una acción guardaba en `props.assignments` lo que cambiaba, una
 * línea por variable («intentos = intentos + 1»); ahora cada variable guarda sus cambios y
 * señala la figura. El recorrido da los mismos valores que antes.
 *
 * Una línea que no se puede llevar a ninguna variable (mal escrita, o de una que ya no
 * existe) no se pierde: queda en el comentario de la acción.
 */

const ASSIGNMENT = /^([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*:?=(?!=)(.*)$/u;

interface Assignment {
  key: string;
  /** Las variables que lee su expresión. */
  reads: string[];
  change: VariableChange;
}

export function assignmentsToChanges(raw: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.variables)) return raw;
  const variables = raw.variables.filter((entry): entry is Record<string, unknown> & { name: string } => isRecord(entry) && typeof entry.name === 'string');
  const typeByKey = new Map(variables.map((variable) => [variableKey(variable.name), variable.type]));
  const perNode: Assignment[][] = [];

  const nodes = raw.nodes.map((node: unknown) => {
    if (!isRecord(node) || !isRecord(node.props) || typeof node.props.assignments !== 'string' || typeof node.id !== 'string') return node;
    const { assignments, ...props } = node.props;
    const nodeId = node.id;
    const lost: string[] = [];
    const moved: Assignment[] = [];
    for (const line of (assignments as string).split('\n').map((text) => text.trim()).filter(Boolean)) {
      const parts = ASSIGNMENT.exec(line);
      const key = parts ? variableKey(parts[1]!) : '';
      if (!parts || !typeByKey.has(key)) {
        lost.push(line);
        continue;
      }
      const parsed = parseExpression(parts[2]!);
      moved.push({ key, reads: parsed.ok ? variablesIn(parsed.value).map(variableKey) : [], change: { when: { on: 'node', nodeId }, then: toEffect(key, parts[2]!.trim(), typeByKey.get(key)) } });
    }
    perNode.push(moved);
    const notes = [typeof node.notes === 'string' ? node.notes : '', ...(lost.length > 0 ? [`Cambio de variable sin convertir: ${lost.join('; ')}`] : [])].filter(Boolean).join('\n');
    return { ...node, props, notes };
  });

  return {
    ...raw,
    nodes,
    variables: inOrder(variables, perNode).map((variable) => ({ ...variable, changes: perNode.flat().filter((item) => item.key === variableKey(variable.name)).map((item) => item.change) })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** «intentos + 1» en la propia variable es sumar 1; «no activo», cambiar entre sí y no. */
function toEffect(key: string, expression: string, type: unknown): ChangeEffect {
  const parsed = parseExpression(expression);
  const isItself = (part: { kind: string; name?: string }) => part.kind === 'variable' && variableKey(part.name!) === key;
  if (parsed.ok && type === 'boolean' && parsed.value.kind === 'not' && isItself(parsed.value.operand)) return { do: 'toggle' };
  const step = type === 'number' ? /^\S+\s*([+-])\s*(\d+(?:\.\d+)?|[\p{L}_][\p{L}\p{M}\p{N}_]*)$/u.exec(expression) : null;
  if (step && parsed.ok && parsed.value.kind === 'binary' && isItself(parsed.value.left)) return { do: step[1] === '+' ? 'add' : 'subtract', value: step[2]! };
  return { do: 'set', value: expression };
}

/**
 * Los cambios de un mismo momento van en el orden de las variables. Si una acción calculaba
 * una con otra en el orden contrario, las variables se reordenan para que dé lo mismo.
 */
function inOrder<T extends { name: string }>(variables: T[], perNode: Assignment[][]): T[] {
  const before = perNode.flatMap((items) =>
    items.flatMap((later, index) => items.slice(0, index).filter((earlier) => earlier.key !== later.key && (later.reads.includes(earlier.key) || earlier.reads.includes(later.key))).map((earlier) => [earlier.key, later.key] as const)));
  const pending = [...variables];
  const ordered: T[] = [];
  while (pending.length > 0) {
    const waits = (key: string) => before.some(([first, second]) => second === key && first !== key && pending.some((other) => variableKey(other.name) === first));
    const free = pending.findIndex((variable) => !waits(variableKey(variable.name)));
    ordered.push(...pending.splice(Math.max(free, 0), 1));
  }
  return ordered;
}
