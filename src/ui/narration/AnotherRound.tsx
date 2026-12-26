import { faRepeat } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { formatValue, variableKey, type DiagramVariable, type WalkState } from '@/core/model';

/** Al terminar, ofrece repetir el proceso con las variables como quedaron, y dice con cuánto empezaría. */
export function AnotherRound({ variables, finished, onStart }: { variables: readonly DiagramVariable[]; finished: WalkState; onStart: () => void }) {
  return (
    <li className="rounded-lg border border-accent/40 bg-accent-soft/40 p-2.5">
      <button type="button" onClick={onStart} title="Repite el proceso sin volver a los valores iniciales" className="flex w-full items-center gap-2 rounded-md bg-brand px-2.5 py-1.5 text-left text-sm font-medium text-white hover:opacity-90">
        <FontAwesomeIcon icon={faRepeat} className="text-xs" /> Otra vuelta
      </button>
      <p className="mt-1.5 px-1 text-xs text-ink-600">La vuelta {(finished.round ?? 1) + 1} empieza con los valores de ahora:</p>
      <ul className="mt-1 flex flex-wrap gap-1 px-1">
        {variables.map(({ name }) => (
          <li key={name} className="max-w-full truncate rounded-md bg-surface px-1.5 py-0.5 text-xs text-ink-600">
            {name} <strong className="font-semibold text-accent tabular-nums">{formatValue(finished.variables[variableKey(name)] ?? null)}</strong>
          </li>
        ))}
      </ul>
    </li>
  );
}
