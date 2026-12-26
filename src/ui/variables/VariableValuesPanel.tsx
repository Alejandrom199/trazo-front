import { faPen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { formatValue, variableKey, type DiagramVariable, type VariableValues } from '@/core/model';
import { ValueRows } from '@/ui/narration/ValueRows';
import { openVariables } from './variablesAccess';

/** Cuánto vale cada variable en este paso del recorrido; destaca las que cambiaron desde el anterior. */
export function VariableValuesPanel({ variables, values, previous }: { variables: readonly DiagramVariable[]; values: VariableValues; previous: VariableValues }) {
  const rows = variables.map(({ name }) => {
    const value = values[variableKey(name)] ?? null;
    const before = previous[variableKey(name)] ?? null;
    return { name, value: formatValue(value), before: before === null && value !== null ? '' : formatValue(before), empty: value === null };
  });
  return (
    <section aria-label="Valores de las variables" className="shrink-0 border-b border-line px-4 py-2">
      <div className="mb-1 flex items-center">
        <h3 className="text-[11px] font-semibold text-ink-600">Variables</h3>
        <button type="button" onClick={() => openVariables()} className="ml-auto flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[11px] font-medium text-accent hover:bg-accent-soft">
          <FontAwesomeIcon icon={faPen} className="text-[9px]" /> Editar
        </button>
      </div>
      <ValueRows rows={rows} />
    </section>
  );
}
