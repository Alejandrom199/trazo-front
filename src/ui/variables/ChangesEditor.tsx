import { faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo } from 'react';
import {
  changeKey, effectExpression, inputToValue, suggestedEffect, triggerKey, updateVariable, valueToInput,
  type ChangeEffect, type Diagram, type DiagramVariable, type VariableChange, type VariableType,
} from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { compactInputClass, TextInput } from '@/ui/explanation/formFields';
import { useCallOutcomes } from '@/ui/scenarios/ScenariosView';
import { changeMoments, selectedMoment, type ChangeMoment, type MomentGroup } from './changeMoments';
import { AddButton, Caption, Card, operationClass, Problem, Row } from './fields';
import { useCurrentStep } from './variablesAccess';

/** «Cuándo cambia»: cada tarjeta es una regla «cuando pase esto, entonces esto otro». */
export function ChangesEditor({ variable, diagram, module }: { variable: DiagramVariable; diagram: Diagram; module: DiagramModule }) {
  const outcomesOf = useCallOutcomes();
  const selection = useDiagramStore((state) => state.selection);
  const groups = useMemo(() => changeMoments(diagram, module, outcomesOf), [diagram, module, outcomesOf]);
  const applied = useCurrentStep(diagram)?.appliedChanges ?? [];
  const { name, type, changes } = variable;
  const save = (next: VariableChange[]) => useDiagramStore.getState().applyChange((current) => updateVariable(current, name, { changes: next }));
  const selected = selectedMoment(groups, selection);

  function add() {
    const taken = new Set(changes.map((change) => triggerKey(change.when)));
    const free = groups.flatMap((group) => group.moments).filter((moment) => !taken.has(moment.key));
    const moment = selected && !taken.has(selected.key) ? selected : (free[0] ?? selected ?? groups[0]!.moments[0]!);
    save([...changes, { when: moment.trigger, then: suggestedEffect(type) }]);
  }

  return (
    <section aria-label={`Cuándo cambia ${name}`}>
      <Caption>Cuándo cambia</Caption>
      {changes.length > 0 && (
        <ul className="space-y-1.5">
          {changes.map((change, index) => (
            <ChangeCard
              key={index}
              change={change}
              variable={variable}
              diagram={diagram}
              groups={groups}
              selected={selected}
              isActive={applied.includes(changeKey(name, index))}
              onChange={(patch) => save(changes.map((other, position) => (position === index ? { ...other, ...patch } : other)))}
              onRemove={() => save(changes.filter((_, position) => position !== index))}
            />
          ))}
        </ul>
      )}
      {groups.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-ink-600">Agrega figuras al lienzo: una variable cambia cuando el recorrido pasa por ellas.</p>
      ) : (
        <AddButton onClick={add}>{changes.length === 0 ? 'Agregar un cambio' : 'Agregar otro cambio'}</AddButton>
      )}
    </section>
  );
}

function ChangeCard({ change, variable, diagram, groups, selected, isActive, onChange, onRemove }: {
  change: VariableChange;
  variable: DiagramVariable;
  diagram: Diagram;
  groups: MomentGroup[];
  selected: ChangeMoment | null;
  isActive: boolean;
  onChange: (patch: Partial<VariableChange>) => void;
  onRemove: () => void;
}) {
  const key = triggerKey(change.when);
  const moments = groups.flatMap((group) => group.moments);
  const isKnown = moments.some((moment) => moment.key === key);
  // El resultado de un subproceso puede no encontrarse si su diagrama no está abierto: no es que falte la figura.
  const isMissing = !isKnown && (change.when.on !== 'outcome' || !diagram.nodes.some((node) => change.when.on === 'outcome' && node.id === change.when.nodeId));
  const expression = effectExpression(variable, change.then, diagram.variables);

  return (
    <Card isActive={isActive}>
      <div className="flex h-6 items-center gap-2 text-[11px] text-ink-600">
        <span className="flex-1">Cuando el recorrido</span>
        <button type="button" onClick={onRemove} aria-label="Quitar este cambio" title="Quitar este cambio" className="flex size-8 shrink-0 items-center justify-center rounded-md text-xs text-ink-400 hover:bg-danger-soft hover:text-danger">
          <FontAwesomeIcon icon={faTrashCan} />
        </button>
      </div>
      {/* A todo lo ancho: aquí van los nombres de las figuras. */}
      <select aria-label="Cuándo cambia" title={moments.find((moment) => moment.key === key)?.label} value={isKnown ? key : ''} onChange={(event) => onChange({ when: moments.find((moment) => moment.key === event.target.value)!.trigger })} className={compactInputClass}>
        {!isKnown && <option value="" disabled>{change.when.on === 'outcome' && !isMissing ? `termina el subproceso con «${change.when.outcome}»` : 'Ya no existe: elige otro momento'}</option>}
        {groups.map((group) => (
          <optgroup key={group.title} label={group.title}>
            {group.moments.map((moment) => <option key={moment.key} value={moment.key}>{moment.label}</option>)}
          </optgroup>
        ))}
      </select>
      {selected && selected.key !== key && (
        <button type="button" onClick={() => onChange({ when: selected.trigger })} className="block max-w-full truncate text-left text-[11px] font-medium text-accent hover:underline" title={selected.label}>
          Usar lo seleccionado en el lienzo
        </button>
      )}
      <Row caption="Entonces">
        <EffectFields effect={change.then} variable={variable} diagram={diagram} onChange={(then) => onChange({ then })} />
      </Row>
      {isMissing ? <Problem>Lo que lo provocaba ya no está en el diagrama.</Problem> : !expression.ok && <Problem>{expression.error}</Problem>}
    </Card>
  );
}

interface EffectOption {
  key: string;
  label: string;
  effect: ChangeEffect;
}

/** Qué puede hacer un cambio según el tipo de la variable. */
const EFFECTS: Record<VariableType, EffectOption[]> = {
  number: [
    { key: 'add', label: 'suma', effect: { do: 'add', value: '1' } },
    { key: 'subtract', label: 'resta', effect: { do: 'subtract', value: '1' } },
    { key: 'set', label: 'pasa a valer', effect: { do: 'set', value: '0' } },
    { key: 'reset', label: 'vuelve a su valor inicial', effect: { do: 'reset' } },
  ],
  text: [
    { key: 'set', label: 'pasa a valer', effect: { do: 'set', value: '""' } },
    { key: 'reset', label: 'vuelve a su valor inicial', effect: { do: 'reset' } },
  ],
  boolean: [
    { key: 'yes', label: 'pasa a ser sí', effect: { do: 'set', value: 'sí' } },
    { key: 'no', label: 'pasa a ser no', effect: { do: 'set', value: 'no' } },
    { key: 'toggle', label: 'cambia entre sí y no', effect: { do: 'toggle' } },
    { key: 'reset', label: 'vuelve a su valor inicial', effect: { do: 'reset' } },
    { key: 'set', label: 'se calcula con…', effect: { do: 'set', value: '' } },
  ],
};

const optionOf = (effect: ChangeEffect, type: VariableType): string =>
  type === 'boolean' && effect.do === 'set' ? (effect.value === 'sí' ? 'yes' : effect.value === 'no' ? 'no' : 'set') : effect.do;

function EffectFields({ effect, variable: { name, type }, diagram, onChange }: { effect: ChangeEffect; variable: DiagramVariable; diagram: Diagram; onChange: (effect: ChangeEffect) => void }) {
  const chosen = optionOf(effect, type);
  const hasValue = 'value' in effect && chosen !== 'yes' && chosen !== 'no';

  function choose(key: string) {
    const next = EFFECTS[type].find((option) => option.key === key)!.effect;
    // Entre sumar, restar y valer, lo ya escrito se conserva.
    onChange(hasValue && 'value' in next && type !== 'boolean' ? { ...next, value: effect.value } : next);
  }

  return (
    <div className={hasValue ? operationClass : ''}>
      <select aria-label="Qué le pasa" value={chosen} onChange={(event) => choose(event.target.value)} className={compactInputClass}>
        {EFFECTS[type].map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
      </select>
      {hasValue && (
        <TextInput
          compact
          value={valueToInput(effect.value)}
          label={`Valor del cambio de ${name}`}
          placeholder={type === 'number' ? 'p. ej. 1' : type === 'text' ? 'p. ej. aprobado' : 'p. ej. total > 100'}
          onCommit={(text) => onChange({ ...effect, value: inputToValue(text, type, diagram.variables) })}
        />
      )}
    </div>
  );
}
