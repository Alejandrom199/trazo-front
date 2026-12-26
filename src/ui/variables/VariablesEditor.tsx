import { faChevronDown, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import {
  addVariable, formatValue, removeVariable, renameVariable, updateVariable, valuesOver, variableNameProblem,
  type Diagram, type DiagramVariable, type VariableType, type VariableValue, type VariableValues,
} from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { inputClass, TextInput } from '@/ui/explanation/formFields';
import { useUiStore } from '@/ui/uiStore';
import { ChangesEditor } from './ChangesEditor';
import { DecisionsOfVariable } from './DecisionEditor';
import { AddButton, Caption, Problem } from './fields';
import { currentValue, useWalkedValues } from './variablesAccess';
import { TYPE_LABELS } from './variableTypes';

const TYPE_OPTIONS = Object.entries(TYPE_LABELS) as [VariableType, string][];
const captionClass = 'mb-0.5 block text-[11px] text-ink-600';

/** Las variables del diagrama, una por línea; al desplegar una se dice qué es, cuándo cambia y dónde decide. */
export function VariablesEditor({ diagram, module }: { diagram: Diagram; module: DiagramModule }) {
  const { variables } = diagram;
  const apply = useDiagramStore((state) => state.applyChange);
  const walked = useWalkedValues(diagram);
  const openName = useUiStore((state) => state.expandedVariable);
  const setOpenName = useUiStore((state) => state.setExpandedVariable);

  function add() {
    apply(addVariable);
    setOpenName(useDiagramStore.getState().diagram?.variables.at(-1)?.name ?? null);
  }

  return (
    <div>
      {variables.length === 0 ? (
        <p className="text-xs leading-relaxed text-ink-600">
          Una variable es un dato de este diagrama, como los intentos o el total. Créala aquí con su valor inicial; después dices cuándo cambia y a qué decisión la asignas.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {variables.map((variable) => {
            const { name } = variable;
            const isOpen = openName === name;
            return (
              <li key={name} className="rounded-lg border border-line bg-surface">
                <VariableSummary variable={variable} walked={walked} isOpen={isOpen} onToggle={() => setOpenName(isOpen ? null : name)} />
                {isOpen && <VariableDetail variable={variable} others={variables.filter((other) => other !== variable)} diagram={diagram} module={module} walked={walked} onRenamed={setOpenName} />}
              </li>
            );
          })}
        </ul>
      )}
      <AddButton onClick={add}>Agregar variable</AddButton>
    </div>
  );
}

/** Una línea con lo esencial: cómo se llama, de qué tipo es y cuánto vale (ahora, si hay un recorrido). */
function VariableSummary({ variable: { name, type, initial }, walked, isOpen, onToggle }: { variable: DiagramVariable; walked: VariableValues[] | null; isOpen: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-expanded={isOpen} onClick={onToggle} className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs hover:bg-raised">
      <span className="min-w-0 flex-1 truncate font-semibold text-ink-900" title={name}>{name}</span>
      <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 text-[11px] text-ink-600">{TYPE_LABELS[type]}</span>
      <span className="max-w-[40%] shrink-0 truncate text-ink-600 tabular-nums">
        {walked ? <>ahora <strong className="font-semibold text-accent">{formatValue(currentValue(walked, name))}</strong></> : <>empieza en <strong className="font-semibold text-ink-900">{formatValue(initial)}</strong></>}
      </span>
      <FontAwesomeIcon icon={faChevronDown} className={`shrink-0 text-[10px] text-ink-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
    </button>
  );
}

function VariableDetail({ variable, others, diagram, module, walked, onRenamed }: {
  variable: DiagramVariable;
  others: DiagramVariable[];
  diagram: Diagram;
  module: DiagramModule;
  walked: VariableValues[] | null;
  onRenamed: (name: string) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const apply = useDiagramStore((state) => state.applyChange);
  const { name, type, initial } = variable;

  function rename(next: string) {
    const found = variableNameProblem(next, others);
    setProblem(found);
    if (found) return;
    apply((current) => renameVariable(current, name, next));
    onRenamed(next);
  }
  const setInitial = (value: VariableValue | null) => {
    setProblem(null);
    apply((diagram) => updateVariable(diagram, name, { initial: value }));
  };
  function setTyped(text: string) {
    if (text === '') return setInitial(null);
    if (type === 'text') return setInitial(text);
    const number = Number(text.replace(',', '.'));
    if (Number.isFinite(number)) return setInitial(number);
    setProblem(`«${text}» no es un número.`);
  }

  return (
    <div className="border-t border-line p-2">
      <div className="flex gap-1.5">
        <div className="min-w-0 flex-1"><TextInput value={name} label={`Nombre de ${name}`} onCommit={rename} /></div>
        <button
          type="button"
          onClick={() => apply((diagram) => removeVariable(diagram, name))}
          aria-label={`Quitar ${name}`}
          title={`Quitar ${name}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-xs text-ink-400 hover:bg-danger-soft hover:text-danger"
        >
          <FontAwesomeIcon icon={faTrashCan} />
        </button>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        <div>
          <span className={captionClass}>Tipo</span>
          <select aria-label={`Tipo de ${name}`} value={type} onChange={(event) => { setProblem(null); apply((diagram) => updateVariable(diagram, name, { type: event.target.value as VariableType })); }} className={inputClass}>
            {TYPE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <span className={captionClass}>Empieza en</span>
          {type === 'boolean' ? (
            <select aria-label={`Valor inicial de ${name}`} value={String(initial)} onChange={(event) => setInitial(event.target.value === 'null' ? null : event.target.value === 'true')} className={inputClass}>
              <option value="true">Sí</option>
              <option value="false">No</option>
              <option value="null">Sin valor</option>
            </select>
          ) : (
            <TextInput value={initial === null ? '' : String(initial)} label={`Valor inicial de ${name}`} placeholder="Sin valor" onCommit={setTyped} />
          )}
        </div>
      </div>
      {problem && <div className="mt-1.5"><Problem>{problem}</Problem></div>}
      {walked && <WalkedValues name={name} walked={walked} />}
      <ChangesEditor variable={variable} diagram={diagram} module={module} />
      <Caption>Dónde decide</Caption>
      <DecisionsOfVariable name={name} diagram={diagram} module={module} />
    </div>
  );
}

/** Más valores que estos no caben en una línea: se muestran los últimos. */
const MAX_VALUES = 8;

/** Cuánto vale ahora en el recorrido y por qué valores pasó. */
function WalkedValues({ name, walked }: { name: string; walked: VariableValues[] }) {
  const values = valuesOver(walked, name);
  const earlier = values.slice(0, -1).slice(-MAX_VALUES);
  return (
    <p className="mt-2 rounded-md bg-accent-soft px-2 py-1.5 text-[11px] leading-snug text-ink-600">
      Ahora vale <strong className="font-semibold text-accent tabular-nums">{formatValue(currentValue(walked, name))}</strong>
      {earlier.length > 0 && <>. Antes: <span className="tabular-nums">{values.length - 1 > MAX_VALUES && '…, '}{earlier.map(formatValue).join(', ')}</span></>}
    </p>
  );
}
