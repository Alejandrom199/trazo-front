import type { ArtifactNodeProps, NodeDetail } from '@/core/registry';
import { MUTED_STROKE, SHAPE_FILL, STROKE_SELECTED, STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import { FACT, factOf } from '../describe';
import { parseNumber, usesSigmoid } from '../neurons';

const ON = 'var(--color-mark-purple)';
const ERROR = 'var(--color-danger)';

/** Cuánto se pinta una neurona del todo encendida (a = 1). */
const FULL_TINT = 34;
const tint = (color: string, amount: number) => `color-mix(in oklab, ${color} ${Math.round(amount * FULL_TINT)}%, ${SHAPE_FILL})`;

/** Contorno de las figuras redondas de la red: grueso en la que está haciendo su cuenta. */
function outline(color: string, { selected, detail, preview }: Pick<ArtifactNodeProps, 'selected' | 'detail' | 'preview'>) {
  const stroke = selected ? STROKE_SELECTED : detail?.active || preview ? color : strokeFor(false);
  return { borderRadius: '50%', border: `${detail?.active ? 3 : STROKE_WIDTH}px solid ${stroke}`, ...(detail?.active ? { boxShadow: `0 0 0 4px color-mix(in oklab, ${color} 22%, transparent)` } : {}) };
}

const Problem = ({ detail }: { detail: NodeDetail }) => <span className="text-[10px] leading-tight font-semibold text-danger" title={detail.problem}>Revisa</span>;

/**
 * Una neurona, partida como en los libros: a la izquierda lo que suma (z) y a la derecha lo que
 * entrega (a). Debajo, su sesgo y, en la vuelta, su culpa (δ). Se pinta según cuánto se enciende.
 * Una entrada solo tiene su valor.
 */
export function NeuronShape({ node, selected, label, detail, preview }: ArtifactNodeProps) {
  const value = detail?.short ?? '';
  const [sum, bias, newBias, delta] = [FACT.sum, FACT.bias, FACT.newBias, FACT.delta].map((name) => factOf(detail, name));
  const isComputed = bias !== undefined;
  const strength = Math.min(1, Math.max(0, parseNumber(value) ?? 0));
  return (
    <div className="flex size-full flex-col items-center justify-center px-1 text-center text-ink-900 tabular-nums transition-colors duration-300" style={{ ...outline(ON, { selected, detail, preview }), background: tint(ON, strength) }}>
      {preview && <NeuronHalves isSigmoid />}
      {!preview && (
        <>
          <div className="max-w-full text-[12px] leading-tight font-semibold">{label}</div>
          {isComputed ? <NeuronHalves isSigmoid={usesSigmoid({ node })} sum={sum ?? ''} value={value} /> : value !== '' && <span className="text-xl leading-tight font-bold">{value}</span>}
          {detail?.problem ? <Problem detail={detail} /> : isComputed && <span className="text-[11px] leading-tight text-ink-600">{newBias === undefined ? `b = ${bias}` : `b nuevo ${newBias}`}</span>}
          {delta !== undefined && <span className="text-[11px] leading-tight font-semibold text-danger" title="Culpa: cuánto cambia el error si su suma sube un poco">δ = {delta}</span>}
        </>
      )}
    </div>
  );
}

/** Σ y la curva de su activación, cada una con su número debajo. En miniatura, solo los símbolos. */
function NeuronHalves({ isSigmoid, sum, value }: { isSigmoid: boolean; sum?: string; value?: string }) {
  const half = 'flex flex-1 flex-col items-center';
  const isMiniature = sum === undefined;
  return (
    <div className={isMiniature ? 'flex items-center gap-0.5' : 'my-0.5 flex w-full items-stretch'}>
      <div className={half} title="Lo que suma (z)">
        <span className={isMiniature ? 'text-[11px] leading-none' : 'h-4 text-[13px] leading-4'}>Σ</span>
        {!isMiniature && <span className="h-4 text-[12px] leading-4 font-bold">{sum}</span>}
      </div>
      {!isMiniature && <div style={{ borderLeft: `1px solid ${MUTED_STROKE}` }} />}
      <div className={half} title={isSigmoid ? 'Lo que entrega: la sigmoide de su suma (a)' : 'Lo que entrega: 1 si su suma llega a 0 (a)'}>
        <svg viewBox="0 0 18 12" className={isMiniature ? 'h-2 w-3' : 'h-4 w-5 py-0.5'} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d={isSigmoid ? 'M1 11 C 10 11, 8 1, 17 1' : 'M1 11 H9 V1 H17'} />
        </svg>
        {!isMiniature && <span className="h-4 text-[12px] leading-4 font-bold">{value}</span>}
      </div>
    </div>
  );
}

/** Donde se mide el error: la letra de la pérdida y cuánto vale. */
export function ErrorShape({ selected, label, detail, preview }: ArtifactNodeProps) {
  const rate = factOf(detail, FACT.rate);
  return (
    <div className="flex size-full flex-col items-center justify-center px-1 text-center text-ink-900 tabular-nums" style={{ ...outline(ERROR, { selected, detail, preview }), background: tint(ERROR, 0.4) }}>
      {preview ? <span className="font-serif text-sm leading-none italic">L</span> : (
        <>
          <div className="max-w-full text-[12px] leading-tight font-semibold">{label}</div>
          {detail?.short && <span className="text-[15px] leading-tight font-bold">{detail.short}</span>}
          {detail?.problem ? <Problem detail={detail} /> : rate && <span className="text-[10px] leading-tight text-ink-600" title="Tasa de aprendizaje">η = {rate}</span>}
        </>
      )}
    </div>
  );
}

const PREVIEW_ROWS = [{ name: 'x', value: 'y' }, { name: '0', value: '1' }];

/** Tabla con lo que responde la red a cada combinación de entradas; resalta la que está puesta. */
export function TruthTableShape({ selected, label, detail, preview }: ArtifactNodeProps) {
  const [header, ...rows] = preview ? PREVIEW_ROWS : (detail?.facts ?? []);
  return (
    <div className="flex size-full flex-col overflow-hidden rounded-lg text-[12px] text-ink-900" style={{ border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}`, background: SHAPE_FILL }}>
      {!preview && <div className="shrink-0 px-2 py-1.5 text-center font-semibold">{label}</div>}
      {header ? (
        <table className={`w-full flex-1 border-collapse text-center tabular-nums ${preview ? 'text-[7px] leading-none' : ''}`}>
          <thead>
            <tr style={{ borderBlock: `1px solid ${MUTED_STROKE}` }}>
              <th className="font-semibold">{header.name}</th>
              <th className="font-semibold">{header.value}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, value }) => {
              const isCurrent = !preview && name === detail?.short;
              return (
                <tr key={name} aria-current={isCurrent || undefined} className={isCurrent ? 'font-bold' : ''} style={isCurrent ? { background: `color-mix(in oklab, ${ON} 24%, transparent)` } : undefined}>
                  <td>{name}</td>
                  <td>{value}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="px-2 pb-2 text-center text-[11px] leading-snug text-ink-600">{detail ? (detail.problem ?? 'Une neuronas y aquí verás qué responden.') : 'Se llena sola en un diagrama de red neuronal.'}</p>
      )}
    </div>
  );
}
