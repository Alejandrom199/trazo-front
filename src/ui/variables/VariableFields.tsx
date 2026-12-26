import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { CSSProperties } from 'react';
import { effectsAt, readExit, variablesChangedAt, type Diagram, type DiagramEdge, type DiagramNode } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { FieldGroup, inputClass } from '@/ui/explanation/formFields';
import { DecisionLinkSelect } from './DecisionEditor';
import { VariableIcon } from './VariableIcon';
import { openVariables } from './variablesAccess';

/** «total», «total, envío» o «total y 2 más». */
const summarize = (names: string[]) => (names.length > 2 ? `${names[0]} y ${names.length - 1} más` : names.join(', '));

/**
 * Botoncito junto a la figura o la flecha que cambia una variable: al pulsarlo se abre en el
 * panel. En la imagen exportada, donde no se puede pulsar, dice el cambio completo.
 */
export function VariableChip({ elementId, className, style }: { elementId: string; className: string; style?: CSSProperties }) {
  const variables = useDiagramStore((state) => state.diagram?.variables);
  const names = variables ? variablesChangedAt(variables, elementId) : [];
  if (!variables || names.length === 0) return null;
  const effects = effectsAt(variables, elementId).join('; ');
  return (
    <button
      type="button"
      data-variable-chip={elementId}
      aria-label={`Cambia variables: ${effects}`}
      title={effects}
      onClick={(event) => {
        event.stopPropagation();
        openVariables(names[0]);
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      className={`nodrag nopan trazo-secondary-detail pointer-events-auto absolute flex h-5 items-center gap-1 rounded-full border border-accent/40 bg-surface px-2 text-[11px] font-medium whitespace-nowrap text-accent hover:border-accent ${className}`}
      style={style}
    >
      <VariableIcon className="text-xs" />
      <span className="trazo-chip-short">{summarize(names)}</span>
      <span className="trazo-chip-full">{effects}</span>
    </button>
  );
}

/** En las propiedades de una figura: según qué decide o qué variables cambia, y el botón que lleva al panel. */
export function NodeVariablesField({ node, diagram, module }: { node: DiagramNode; diagram: Diagram; module: DiagramModule }) {
  const names = variablesChangedAt(diagram.variables, node.id);
  const isDecision = module.variables!.decisions.includes(node.artifactType);
  const { variables } = diagram;
  // Con una sola variable no hay nada que elegir: se abre ya desplegada.
  const target = names[0] ?? (variables.length === 1 ? variables[0]!.name : undefined);
  return (
    <FieldGroup label={isDecision ? 'Decide según' : 'Variables'}>
      {isDecision && <DecisionLinkSelect node={node} diagram={diagram} module={module} className={`${inputClass} mb-1.5`} onLinked={() => openVariables()} />}
      <button type="button" onClick={() => openVariables(target)} className="flex h-9 w-full items-center gap-2 rounded-lg border border-line px-3 text-left text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent">
        <VariableIcon className="text-sm text-accent" />
        <span className="min-w-0 flex-1 truncate">{names.length > 0 ? `Cambia ${summarize(names)}` : variables.length === 0 ? 'Crear una variable' : 'Cambiar una variable aquí'}</span>
        <FontAwesomeIcon icon={faChevronDown} className="text-[10px] text-ink-400" />
      </button>
    </FieldGroup>
  );
}

/** Lleva al panel de variables desde donde se consultan o cuando no hay nada seleccionado. */
export function VariablesLink({ count }: { count: number }) {
  return (
    <button type="button" onClick={() => openVariables()} className="mt-1.5 text-xs font-medium text-accent hover:underline">
      {count === 0 ? 'Crear variables del diagrama' : `Ver las variables del diagrama (${count})`}
    </button>
  );
}

/** Debajo de una guarda: si se calcula con las variables o qué le falta para calcularse. */
export function GuardReadingNote({ edge, diagram }: { edge: DiagramEdge; diagram: Diagram }) {
  const reading = readExit(diagram, edge);
  return (
    <div>
      {reading.kind === 'invalid' && <p className="mt-1 text-[11px] leading-snug text-danger">{reading.error}</p>}
      {reading.kind === 'condition' && <p className="mt-1 text-[11px] leading-snug text-success">El recorrido la calcula con las variables.</p>}
      <VariablesLink count={diagram.variables.length} />
    </div>
  );
}
