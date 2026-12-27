import type { ArtifactNodeProps } from '@/core/registry';
import { Equation } from '@/diagrams/shared/Equation';
import { MUTED_STROKE, SHAPE_FILL, STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';

/** Tarjeta «Paso a paso»: qué se calcula, la ecuación, de dónde sale, con números y qué pasos la alimentan. */
export function LessonCardShape({ node, selected, label, detail, preview }: ArtifactNodeProps) {
  const frame = { border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}`, background: SHAPE_FILL };
  if (preview) {
    return <div className="flex size-full items-center justify-center rounded-md font-serif text-[9px] leading-none text-ink-900 italic" style={frame}>z = wx + b</div>;
  }
  return (
    <div className="flex size-full flex-col overflow-hidden rounded-lg text-[15px] text-ink-900" style={frame}>
      <div className="flex shrink-0 items-baseline gap-3 px-4 py-2" style={{ borderBottom: `1px solid ${MUTED_STROKE}` }}>
        <span className="text-[17px] font-semibold">{detail?.short || label}</span>
        {detail?.short && <span className="ml-auto text-[12px] text-ink-600">{label}</span>}
      </div>
      {!detail || detail.problem ? <p className="px-4 py-3 text-ink-600">{detail?.problem ?? 'Se llena sola en un diagrama de red neuronal.'}</p> : (
        <dl className="grid min-h-0 flex-1 grid-cols-[7rem_1fr] content-evenly items-center gap-x-3 gap-y-1.5 px-4 py-2">
          {detail.facts.map(({ name, value, latex }) => (
            <div key={name} className="contents">
              <dt className="text-[13px] font-semibold text-ink-600">{name}</dt>
              <dd className="min-w-0 leading-snug">{latex ? <Equation latex={value} owner={node} /> : value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
