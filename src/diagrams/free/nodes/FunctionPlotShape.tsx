import { useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import {
  compileOrNull,
  DEFAULT_FUNCTION_PLOT,
  findExtrema1D,
  findIntersections1D,
  findRoots1D,
  formatTick,
  FUNCTION_PLOT_PROP_KEY,
  niceTicks,
  numericalDerivative,
  numericalIntegral,
  paramsToScope,
  readFunctionPlot,
  sampleFunction1D,
  type PlotDomain,
} from '@/core/model';
import type { ArtifactNodeProps } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import { createMapper, fmtNum, panDomain, resolvePlotColor, zoomDomain } from './plotUtils';

const PAD = { left: 38, right: 14, top: 12, bottom: 26 };

export function FunctionPlotShape({ node, selected, preview }: ArtifactNodeProps) {
  const plot = readFunctionPlot(node.props);
  const { width, height } = node.size;
  const [hoverX, setHoverX] = useState<number | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; domain: PlotDomain } | null>(null);

  const scope = useMemo(() => paramsToScope(plot.params), [plot.params]);
  const compiled = useMemo(
    () => plot.functions.map((fn) => ({ def: fn, ...compileOrNull(fn.expr, ['x']) })),
    [plot.functions],
  );

  if (preview) {
    return (
      <div
        className="flex size-full items-center justify-center overflow-hidden rounded-lg bg-[var(--color-shape-fill)]"
        style={{ border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}` }}
      >
        <svg viewBox="0 0 120 80" className="size-full" aria-hidden>
          <path d="M10 40 H110 M60 8 V72" stroke="var(--color-shape-muted)" strokeWidth="1.2" />
          <path d="M12 40 Q 28 8, 44 40 T 76 40 T 108 40" fill="none" stroke="var(--color-mark-blue)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M18 68 Q 60 8, 102 68" fill="none" stroke="var(--color-mark-purple)" strokeWidth="2" strokeDasharray="4 3" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  const headerH = plot.title ? 26 : 0;
  const legendH = plot.showLegend && plot.functions.some((f) => f.visible) ? 22 : 0;
  const svgW = Math.max(80, width - 2);
  const svgH = Math.max(60, height - headerH - legendH - 2);
  const rect = {
    left: PAD.left,
    top: PAD.top,
    width: Math.max(20, svgW - PAD.left - PAD.right),
    height: Math.max(20, svgH - PAD.top - PAD.bottom),
  };
  const map = createMapper(plot.domain, rect);
  const xTicks = niceTicks(plot.domain.xMin, plot.domain.xMax, Math.max(3, Math.floor(rect.width / 56)));
  const yTicks = niceTicks(plot.domain.yMin, plot.domain.yMax, Math.max(3, Math.floor(rect.height / 40)));

  const axisX = map.toSvgY(0);
  const axisY = map.toSvgX(0);
  const clipId = `plot-clip-${node.id}`;

  const updatePlot = (patch: Partial<typeof plot>, live = false) => {
    const next = { ...plot, ...patch };
    const store = useDiagramStore.getState();
    const updater = (d: NonNullable<typeof store.diagram>) => ({
      ...d,
      nodes: d.nodes.map((n) => (n.id === node.id ? { ...n, props: { ...n.props, [FUNCTION_PLOT_PROP_KEY]: next } } : n)),
    });
    if (live) store.adjustLayout(updater);
    else store.updateNode(node.id, { props: { ...node.props, [FUNCTION_PLOT_PROP_KEY]: next } });
  };

  const onWheel = (event: WheelEvent<SVGSVGElement>) => {
    if (!selected) return;
    event.preventDefault();
    event.stopPropagation();
    const box = event.currentTarget.getBoundingClientRect();
    const sx = ((event.clientX - box.left) / (box.width || 1)) * svgW;
    const sy = ((event.clientY - box.top) / (box.height || 1)) * svgH;
    const factor = event.deltaY < 0 ? 0.85 : 1.18;
    updatePlot({ domain: zoomDomain(plot.domain, factor, map.toWorldX(sx), map.toWorldY(sy)) }, true);
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!selected || event.button !== 0) return;
    event.stopPropagation();
    useDiagramStore.getState().checkpoint();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, domain: plot.domain };
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const sx = ((event.clientX - box.left) / (box.width || 1)) * svgW;
    const sy = ((event.clientY - box.top) / (box.height || 1)) * svgH;
    if (sx >= rect.left && sx <= rect.left + rect.width && sy >= rect.top && sy <= rect.top + rect.height) {
      setHoverX(map.toWorldX(sx));
    } else setHoverX(null);

    const drag = dragRef.current;
    if (!drag) return;
    event.stopPropagation();
    const dxPx = ((event.clientX - drag.startX) / (box.width || 1)) * svgW;
    const dyPx = ((event.clientY - drag.startY) / (box.height || 1)) * svgH;
    const dxWorld = -(dxPx / (rect.width || 1)) * (drag.domain.xMax - drag.domain.xMin);
    const dyWorld = (dyPx / (rect.height || 1)) * (drag.domain.yMax - drag.domain.yMin);
    updatePlot({ domain: panDomain(drag.domain, dxWorld, dyWorld) }, true);
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const visibleCompiled = compiled.filter((c) => c.def.visible && c.compiled);

  // Integral definida (área sombreada)
  const integralFn = plot.integral.enabled ? compiled.find((c) => c.def.id === plot.integral.fnId && c.compiled)?.compiled ?? null : null;
  const integralPath = (() => {
    if (!integralFn) return null;
    const lo = Math.min(plot.integral.from, plot.integral.to);
    const hi = Math.max(plot.integral.from, plot.integral.to);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo === hi) return null;
    const steps = 90;
    const parts: string[] = [];
    parts.push(`M ${map.toSvgX(lo)} ${map.toSvgY(0)}`);
    for (let i = 0; i <= steps; i += 1) {
      const x = lo + (i / steps) * (hi - lo);
      const y = integralFn.eval({ ...scope, x });
      if (!Number.isFinite(y)) return null;
      parts.push(`L ${map.toSvgX(x)} ${map.toSvgY(y)}`);
    }
    parts.push(`L ${map.toSvgX(hi)} ${map.toSvgY(0)} Z`);
    return parts.join(' ');
  })();
  const integralValue = integralFn ? numericalIntegral(integralFn, plot.integral.from, plot.integral.to, scope) : null;

  // Puntos notables (raíces, extremos, intersecciones)
  const notables = (() => {
    if (!plot.showNotable) return [] as { x: number; y: number; color: string; kind: string }[];
    const list: { x: number; y: number; color: string; kind: string }[] = [];
    for (const c of visibleCompiled) {
      const color = resolvePlotColor(c.def.color);
      for (const rx of findRoots1D(c.compiled!, plot.domain, scope)) list.push({ x: rx, y: 0, color, kind: 'raíz' });
      for (const pt of findExtrema1D(c.compiled!, plot.domain, scope)) list.push({ x: pt.x, y: pt.y, color, kind: 'extremo' });
    }
    for (let i = 0; i < visibleCompiled.length; i += 1) {
      for (let j = i + 1; j < visibleCompiled.length; j += 1) {
        for (const pt of findIntersections1D(visibleCompiled[i]!.compiled!, visibleCompiled[j]!.compiled!, plot.domain, scope)) {
          list.push({ x: pt.x, y: pt.y, color: 'var(--color-accent)', kind: 'corte' });
        }
      }
    }
    return list;
  })();

  // Recta tangente a la primera función visible en tangentX
  const tangentData = (() => {
    if (!plot.showTangent || visibleCompiled.length === 0) return null;
    const target = visibleCompiled[0]!;
    const x0 = plot.tangentX;
    const y0 = target.compiled!.eval({ ...scope, x: x0 });
    const slope = numericalDerivative(target.compiled!, x0, scope);
    if (!Number.isFinite(y0) || !Number.isFinite(slope)) return null;
    const x1 = plot.domain.xMin;
    const x2 = plot.domain.xMax;
    return { x0, y0, slope, y1: y0 + slope * (x1 - x0), y2: y0 + slope * (x2 - x0), color: resolvePlotColor(target.def.color) };
  })();

  const activeX = selected ? hoverX : null;

  return (
    <div
      className="flex size-full flex-col overflow-hidden rounded-lg bg-[var(--color-shape-fill)]"
      style={{ border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}` }}
    >
      {plot.title && (
        <div className="flex h-[26px] shrink-0 items-center justify-between gap-2 border-b border-line px-2.5">
          <span className="truncate text-[12px] font-semibold text-ink-900">{plot.title}</span>
          {selected && (
            <div className="nodrag nopan flex shrink-0 items-center gap-1" data-export-ignore>
              <button
                type="button"
                title="Acercar"
                onClick={() => updatePlot({ domain: zoomDomain(plot.domain, 0.78) })}
                className="flex size-5 items-center justify-center rounded border border-line text-[11px] text-ink-600 hover:border-accent hover:text-accent"
              >
                +
              </button>
              <button
                type="button"
                title="Alejar"
                onClick={() => updatePlot({ domain: zoomDomain(plot.domain, 1.28) })}
                className="flex size-5 items-center justify-center rounded border border-line text-[11px] text-ink-600 hover:border-accent hover:text-accent"
              >
                −
              </button>
              <button
                type="button"
                title="Restablecer vista"
                onClick={() => updatePlot({ domain: DEFAULT_FUNCTION_PLOT.domain })}
                className="rounded border border-line px-1 text-[10px] text-ink-600 hover:border-accent hover:text-accent"
              >
                ↺
              </button>
            </div>
          )}
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <svg
          width={svgW}
          height={svgH}
          className={`block size-full select-none ${selected ? 'nodrag nopan nowheel cursor-crosshair' : ''}`}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => {
            setHoverX(null);
            dragRef.current = null;
          }}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={rect.left} y={rect.top} width={rect.width} height={rect.height} />
            </clipPath>
          </defs>

          {/* Cuadrícula */}
          {plot.showGrid && (
            <g stroke="var(--color-line)" strokeWidth="1" opacity="0.8">
              {xTicks.map((t) => (
                <line key={`gx-${t}`} x1={map.toSvgX(t)} y1={rect.top} x2={map.toSvgX(t)} y2={rect.top + rect.height} />
              ))}
              {yTicks.map((t) => (
                <line key={`gy-${t}`} x1={rect.left} y1={map.toSvgY(t)} x2={rect.left + rect.width} y2={map.toSvgY(t)} />
              ))}
            </g>
          )}

          {/* Ejes */}
          {plot.showAxes && (
            <g stroke="var(--color-shape-muted)" strokeWidth="1.2">
              {axisX >= rect.top && axisX <= rect.top + rect.height && <line x1={rect.left} y1={axisX} x2={rect.left + rect.width} y2={axisX} />}
              {axisY >= rect.left && axisY <= rect.left + rect.width && <line x1={axisY} y1={rect.top} x2={axisY} y2={rect.top + rect.height} />}
            </g>
          )}

          {/* Marcas numéricas */}
          <g fill="var(--color-ink-400)" fontSize="9.5">
            {xTicks.map((t) => (
              <text key={`tx-${t}`} x={map.toSvgX(t)} y={rect.top + rect.height + 12} textAnchor="middle">
                {formatTick(t)}
              </text>
            ))}
            {yTicks.map((t) => (
              <text key={`ty-${t}`} x={rect.left - 5} y={map.toSvgY(t) + 3} textAnchor="end">
                {formatTick(t)}
              </text>
            ))}
            {plot.xLabel && (
              <text x={rect.left + rect.width} y={rect.top + rect.height + 22} textAnchor="end" fontSize="10" fill="var(--color-ink-600)" fontWeight="600">
                {plot.xLabel}
              </text>
            )}
            {plot.yLabel && (
              <text x={rect.left + 4} y={rect.top + 10} textAnchor="start" fontSize="10" fill="var(--color-ink-600)" fontWeight="600">
                {plot.yLabel}
              </text>
            )}
          </g>

          {/* Contenido recortado al área de trazado */}
          <g clipPath={`url(#${clipId})`}>
            {integralPath && <path d={integralPath} fill={resolvePlotColor(plot.integral.color, 'rgba(59, 130, 246, 0.22)')} stroke="none" />}

            {visibleCompiled.map(({ def, compiled: fn }) => {
              const segments = sampleFunction1D(fn!, plot.domain, scope, 280);
              const d = segments
                .map((seg) => seg.map((p, i) => `${i === 0 ? 'M' : 'L'}${map.toSvgX(p.x).toFixed(1)},${map.toSvgY(p.y).toFixed(1)}`).join(' '))
                .join(' ');
              return (
                <path
                  key={def.id}
                  d={d}
                  fill="none"
                  stroke={resolvePlotColor(def.color)}
                  strokeWidth={def.width || 2}
                  strokeDasharray={def.dashed ? '6 4' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}

            {tangentData && (
              <g>
                <line
                  x1={map.toSvgX(plot.domain.xMin)}
                  y1={map.toSvgY(tangentData.y1)}
                  x2={map.toSvgX(plot.domain.xMax)}
                  y2={map.toSvgY(tangentData.y2)}
                  stroke="var(--color-mark-orange)"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                />
                <circle cx={map.toSvgX(tangentData.x0)} cy={map.toSvgY(tangentData.y0)} r="4" fill="var(--color-mark-orange)" stroke="var(--color-shape-fill)" strokeWidth="1.2" />
              </g>
            )}

            {notables.map((pt, i) => (
              <circle
                key={`${pt.kind}-${i}`}
                cx={map.toSvgX(pt.x)}
                cy={map.toSvgY(pt.y)}
                r="3.2"
                fill="var(--color-shape-fill)"
                stroke={pt.color}
                strokeWidth="1.6"
              />
            ))}

            {plot.points.map((pt) => (
              <g key={pt.id}>
                <circle cx={map.toSvgX(pt.x)} cy={map.toSvgY(pt.y)} r="4" fill={resolvePlotColor(pt.color, 'var(--color-accent)')} stroke="var(--color-shape-fill)" strokeWidth="1.2" />
                {pt.label && (
                  <text x={map.toSvgX(pt.x) + 6} y={map.toSvgY(pt.y) - 5} fontSize="10" fontWeight="600" fill="var(--color-ink-900)">
                    {pt.label}
                  </text>
                )}
              </g>
            ))}

            {activeX !== null && (
              <g data-export-ignore>
                <line x1={map.toSvgX(activeX)} y1={rect.top} x2={map.toSvgX(activeX)} y2={rect.top + rect.height} stroke="var(--color-ink-400)" strokeWidth="1" strokeDasharray="3 3" />
                {visibleCompiled.map(({ def, compiled: fn }) => {
                  const y = fn!.eval({ ...scope, x: activeX });
                  if (!Number.isFinite(y)) return null;
                  return <circle key={`h-${def.id}`} cx={map.toSvgX(activeX)} cy={map.toSvgY(y)} r="4" fill={resolvePlotColor(def.color)} stroke="var(--color-shape-fill)" strokeWidth="1.5" />;
                })}
              </g>
            )}
          </g>

          <rect x={rect.left} y={rect.top} width={rect.width} height={rect.height} fill="none" stroke="var(--color-line)" strokeWidth="1" />
        </svg>

        {activeX !== null && visibleCompiled.length > 0 && (
          <div
            data-export-ignore
            className="pointer-events-none absolute top-1.5 right-2 rounded-md border border-line bg-surface/95 px-2 py-1 text-[10px] leading-tight text-ink-900 shadow-sm"
          >
            <div className="font-mono font-semibold text-ink-600">x = {fmtNum(activeX)}</div>
            {visibleCompiled.map(({ def, compiled: fn }) => {
              const y = fn!.eval({ ...scope, x: activeX });
              return (
                <div key={def.id} className="flex items-center gap-1.5 font-mono">
                  <span className="size-1.5 rounded-full" style={{ background: resolvePlotColor(def.color) }} />
                  <span>{fmtNum(y)}</span>
                </div>
              );
            })}
          </div>
        )}

        {(integralValue !== null && Number.isFinite(integralValue)) || tangentData ? (
          <div className="pointer-events-none absolute bottom-1.5 left-10 flex gap-2 text-[9.5px] font-mono text-ink-600">
            {integralValue !== null && Number.isFinite(integralValue) && (
              <span className="rounded bg-surface/90 px-1.5 py-0.5 border border-line">∫ = {fmtNum(integralValue, 3)}</span>
            )}
            {tangentData && (
              <span className="rounded bg-surface/90 px-1.5 py-0.5 border border-line">f&apos;({fmtNum(tangentData.x0)}) = {fmtNum(tangentData.slope, 3)}</span>
            )}
          </div>
        ) : null}
      </div>

      {legendH > 0 && (
        <div className="flex h-[22px] shrink-0 items-center gap-3 overflow-hidden border-t border-line px-2.5 text-[10px] text-ink-600">
          {plot.functions.filter((f) => f.visible).map((fn) => (
            <span key={fn.id} className="flex min-w-0 items-center gap-1 truncate font-mono">
              <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: resolvePlotColor(fn.color) }} />
              <span className="truncate">{fn.expr || '—'}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
