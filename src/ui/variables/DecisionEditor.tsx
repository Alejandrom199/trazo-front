import { useState } from 'react';
import {
  decidingVariable, decisionsBy, findVariable, inputToValue, linkDecision, readCase, readExit, valueToInput, writeCase,
  type CaseOperator, type DecisionCase, type Diagram, type DiagramEdge, type DiagramNode, type DiagramVariable,
} from '@/core/model';
import { displayName, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { compactInputClass, TextInput } from '@/ui/explanation/formFields';
import { decisionsOf, exitsOfDecision } from './changeMoments';
import { Caption, Card, operationClass, Problem, Row } from './fields';
import { useCurrentStep } from './variablesAccess';

/** Una decisión del lienzo: según qué variable elige y qué camino toma en cada caso. */
export function DecisionEditor({ node, diagram, module }: { node: DiagramNode; diagram: Diagram; module: DiagramModule }) {
  const step = useCurrentStep(diagram);
  const suggested = step?.choice?.nodeId === node.id ? step.choice.suggested : null;
  const name = decidingVariable(diagram, node);
  const variable = name === null ? undefined : findVariable(diagram.variables, name);
  const exits = exitsOfDecision(diagram, module, node.id);
  return (
    <section aria-label="Cómo decide" className="rounded-lg bg-accent-soft/60 p-2.5">
      <h3 className="mb-2 text-xs font-semibold text-ink-900">{displayName(module, node)}</h3>
      <Row caption="Decide según"><DecisionLinkSelect node={node} diagram={diagram} module={module} className={compactInputClass} /></Row>
      {name === null && <p className="mt-2 text-[11px] leading-relaxed text-ink-600">{diagram.variables.length === 0 ? 'Agrega una variable aquí abajo para que esta decisión elija sola.' : 'En el recorrido eliges tú el camino. Enlázala a una variable para que elija sola.'}</p>}
      {variable && (
        <>
          <Caption>Por dónde sigue</Caption>
          {exits.length === 0 ? (
            <p className="text-[11px] leading-relaxed text-ink-600">Todavía no tiene salidas: dibuja sus flechas y aquí eliges cuándo se toma cada una.</p>
          ) : (
            <ul className="space-y-1.5">
              {exits.map((edge) => <ExitCard key={edge.id} edge={edge} variable={variable} diagram={diagram} module={module} isActive={suggested?.computed === true && suggested.edgeId === edge.id} />)}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

const MANUAL = 'elijo yo';

/** «Decide según»: enlaza la decisión a una variable, o la deja en manos de quien recorre. */
export function DecisionLinkSelect({ node, diagram, module, className, onLinked }: { node: DiagramNode; diagram: Diagram; module: DiagramModule; className: string; onLinked?: (name: string) => void }) {
  const name = decidingVariable(diagram, node);
  const variable = name === null ? undefined : findVariable(diagram.variables, name);
  function link(value: string) {
    const next = value === MANUAL ? null : value;
    useDiagramStore.getState().applyChange((current) => linkDecision(current, node.id, next, module.variables!.exits));
    if (next !== null) onLinked?.(next);
  }
  return (
    // «elijo yo» lleva un espacio, así que nunca choca con el nombre de una variable.
    <select aria-label="Decide según" value={name === null ? MANUAL : (variable?.name ?? '')} onChange={(event) => link(event.target.value)} className={className}>
      <option value={MANUAL}>Ninguna, elijo yo</option>
      {name !== null && !variable && <option value="" disabled>{name} (ya no existe)</option>}
      {diagram.variables.map((option) => <option key={option.name} value={option.name}>{option.name}</option>)}
    </select>
  );
}

const COMPARISONS: { operator: CaseOperator; label: string; onlyNumber?: boolean }[] = [
  { operator: '<', label: 'menor que', onlyNumber: true },
  { operator: '<=', label: 'menor o igual que', onlyNumber: true },
  { operator: '=', label: 'igual a' },
  { operator: '!=', label: 'distinto de' },
  { operator: '>=', label: 'mayor o igual que', onlyNumber: true },
  { operator: '>', label: 'mayor que', onlyNumber: true },
];

/** Los casos que se pueden elegir según el tipo; `item` es con lo que empieza cada uno. */
function caseOptions({ type }: DiagramVariable, current: DecisionCase): { key: string; label: string; item: DecisionCase }[] {
  const value = current.kind === 'compare' && type !== 'boolean' ? current.value : type === 'number' ? '0' : '""';
  const comparisons = type === 'boolean'
    ? [{ key: 'sí', label: 'sí', item: { kind: 'compare', operator: '=', value: 'sí' } as const }, { key: 'no', label: 'no', item: { kind: 'compare', operator: '=', value: 'no' } as const }]
    : COMPARISONS.filter((option) => type === 'number' || !option.onlyNumber).map(({ operator, label }) => ({ key: operator, label, item: { kind: 'compare', operator, value } as const }));
  return [...comparisons, { key: 'else', label: 'cualquier otro caso', item: { kind: 'else' } }, { key: 'custom', label: 'otra condición…', item: { kind: 'custom', text: '' } }];
}

const keyOf = (item: DecisionCase, { type }: DiagramVariable): string =>
  item.kind === 'compare' ? (type !== 'boolean' ? item.operator : item.operator === '=' && (item.value === 'sí' || item.value === 'no') ? item.value : 'custom') : item.kind === 'none' ? '' : item.kind;

function ExitCard({ edge, variable, diagram, module, isActive }: { edge: DiagramEdge; variable: DiagramVariable; diagram: Diagram; module: DiagramModule; isActive: boolean }) {
  const guard = edge.guard ?? '';
  const item = readCase(guard, variable);
  // «Otra condición» parte de lo que ya dice la flecha: se corrige en vez de escribirse de nuevo.
  const [isWriting, setIsWriting] = useState(false);
  const key = isWriting ? 'custom' : keyOf(item, variable);
  const reading = readExit(diagram, edge);
  const target = diagram.nodes.find((node) => node.id === edge.targetId);
  const options = caseOptions(variable, item);
  const save = (text: string) => useDiagramStore.getState().setEdgeGuard(edge.id, text === '' ? null : text);

  function choose(next: string) {
    setIsWriting(next === 'custom');
    if (next !== 'custom') save(writeCase(options.find((option) => option.key === next)!.item, variable));
  }

  return (
    <Card isActive={isActive}>
      <Row caption={item.kind === 'else' ? 'Si no' : 'Si es'}>
        <div className={item.kind === 'compare' && key !== 'custom' && variable.type !== 'boolean' ? operationClass : ''}>
          <select aria-label="En qué caso" value={key} onChange={(event) => choose(event.target.value)} className={compactInputClass}>
            {key === '' && <option value="" disabled>Elige cuándo</option>}
            {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
          {item.kind === 'compare' && key !== 'custom' && variable.type !== 'boolean' && (
            <TextInput compact value={valueToInput(item.value)} label="Valor del caso" onCommit={(text) => save(writeCase({ ...item, value: inputToValue(text, variable.type, diagram.variables) }, variable))} />
          )}
        </div>
      </Row>
      {key === 'custom' && <Row caption="Condición"><TextInput compact value={guard} label="Condición" placeholder="p. ej. total > 5 y activo" onCommit={save} /></Row>}
      <Row caption="Va a"><span className="truncate text-xs text-ink-900">{target ? displayName(module, target) : ''}</span></Row>
      {reading.kind === 'invalid' && <Problem>{reading.error}</Problem>}
      {reading.kind === 'text' && key === 'custom' && <p className="text-[11px] leading-snug text-ink-600">Es un texto: si llega aquí, en el recorrido eliges tú.</p>}
    </Card>
  );
}

/** Las decisiones que eligen según una variable (cada una lleva a su figura) y el desplegable para enlazar otra. */
export function DecisionsOfVariable({ name, diagram, module }: { name: string; diagram: Diagram; module: DiagramModule }) {
  const linked = decisionsBy(diagram, name);
  const others = decisionsOf(diagram, module).filter((decision) => !linked.includes(decision));
  const select = (nodeId: string) => useDiagramStore.getState().setSelection({ nodeIds: [nodeId], edgeIds: [] });

  function link(nodeId: string) {
    useDiagramStore.getState().applyChange((current) => linkDecision(current, nodeId, name, module.variables!.exits));
    // Queda seleccionada: su tarjeta, arriba, ya ofrece qué camino toma en cada caso.
    select(nodeId);
  }

  return (
    <div className="space-y-1.5">
      {linked.map((decision) => (
        <button key={decision.id} type="button" onClick={() => select(decision.id)} title="Ver qué camino toma en cada caso" className="flex h-8 w-full items-center rounded-md bg-canvas px-2 text-left text-xs text-ink-900 hover:text-accent">
          <span className="truncate">{displayName(module, decision)}</span>
        </button>
      ))}
      {others.length > 0 ? (
        <select aria-label={`Enlazar una decisión a ${name}`} value="" onChange={(event) => link(event.target.value)} className={compactInputClass}>
          <option value="" disabled>{linked.length === 0 ? 'Enlazar una decisión…' : 'Enlazar otra decisión…'}</option>
          {others.map((decision) => <option key={decision.id} value={decision.id}>{displayName(module, decision)}</option>)}
        </select>
      ) : linked.length === 0 && <p className="text-[11px] leading-relaxed text-ink-600">El diagrama todavía no tiene decisiones.</p>}
    </div>
  );
}
