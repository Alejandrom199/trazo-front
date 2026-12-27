import type { NodeDetail } from '@/core/registry';
import { FieldGroup } from './formFields';

/** Lo que la app calcula de una figura a partir del diagrama (no se edita): p. ej. qué entra y qué sale de una capa. */
export function ComputedFacts({ detail }: { detail: NodeDetail | undefined }) {
  const facts = detail?.facts.filter((fact) => !fact.latex) ?? [];
  if (!detail || (facts.length === 0 && !detail.problem)) return null;
  return (
    <FieldGroup label="Calculado">
      <dl className="space-y-1 rounded-lg bg-canvas px-3 py-2 text-xs empty:hidden">
        {facts.map(({ name, value }) => (
          <div key={name} className="flex items-baseline gap-3">
            <dt className="text-ink-600">{name}</dt>
            <dd className="ml-auto text-right font-semibold text-ink-900 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {detail.problem && <p className="mt-1.5 text-[11px] leading-snug text-danger">{detail.problem}</p>}
    </FieldGroup>
  );
}
