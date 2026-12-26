export interface ValueRow {
  name: string;
  value: string;
  /** Cuánto valía en el paso anterior (vacío si no tenía valor); sin él, no se compara. */
  before?: string;
  /** Todavía no tiene valor. */
  empty?: boolean;
}

/** Valores del recorrido, uno por línea; los que cambiaron en este paso se destacan con su valor anterior. */
export function ValueRows({ rows }: { rows: ValueRow[] }) {
  return (
    <dl className="max-h-32 space-y-0.5 overflow-y-auto">
      {rows.map(({ name, value, before, empty }) => {
        const changed = before !== undefined && value !== before;
        return (
          <div key={name} data-changed={changed} className={`flex items-baseline gap-2 rounded-md px-1.5 py-0.5 text-xs ${changed ? 'bg-accent-soft' : ''}`}>
            <dt className="min-w-0 flex-1 truncate text-ink-600" title={name}>{name}</dt>
            <dd className={`max-w-[70%] truncate text-right font-semibold tabular-nums ${changed ? 'text-accent' : empty ? 'font-normal text-ink-400' : 'text-ink-900'}`} title={value}>
              {changed && before !== '' && <span className="font-normal text-ink-600">de {before} a </span>}
              {value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
