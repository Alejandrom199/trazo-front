import { faPen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { formatValue, variableKey, type DiagramVariable, type VariableValues } from '@/core/model';
import { openVariables } from './variablesAccess';

/** Cuánto vale cada variable en este paso del recorrido; destaca las que cambiaron desde el anterior. */
export function VariableValuesPanel({ variables, values, previous }: { variables: readonly DiagramVariable[]; values: VariableValues; previous: VariableValues }) {
  return (
    <section aria-label="Valores de las variables" className="shrink-0 border-b border-line px-4 py-2">
      <div className="flex items-center">
        <h3 className="text-[11px] font-semibold text-ink-600">Variables</h3>
        <button type="button" onClick={openVariables} className="ml-auto flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[11px] font-medium text-accent hover:bg-accent-soft">
          <FontAwesomeIcon icon={faPen} className="text-[9px]" /> Editar
        </button>
      </div>
      <dl className="mt-1 max-h-32 space-y-0.5 overflow-y-auto">
        {variables.map(({ name }) => {
          const value = values[variableKey(name)] ?? null;
          const before = previous[variableKey(name)] ?? null;
          const changed = value !== before;
          return (
            <div key={name} data-changed={changed} className={`flex items-baseline gap-2 rounded-md px-1.5 py-0.5 text-xs ${changed ? 'bg-accent-soft' : ''}`}>
              <dt className="min-w-0 flex-1 truncate text-ink-600" title={name}>{name}</dt>
              <dd className={`max-w-[60%] truncate text-right font-semibold tabular-nums ${changed ? 'text-accent' : value === null ? 'font-normal text-ink-400' : 'text-ink-900'}`} title={formatValue(value)}>
                {changed && <span className="font-normal text-ink-600">{formatValue(before)} → </span>}
                {formatValue(value)}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
