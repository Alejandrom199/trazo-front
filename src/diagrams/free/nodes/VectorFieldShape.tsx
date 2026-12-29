import { useMemo, useRef, type PointerEvent, type WheelEvent } from 'react';
import {
  compileOrNull,
  contourSegmentsForLevel,
  DEFAULT_VECTOR_FIELD,
  formatTick,
  hessianAt,
  niceTicks,
  paramsToScope,
  partialDerivatives,
  readVectorField,
  sampleGradientField,
  sampleScalarField,
  traceGradientDescent,
  VECTOR_FIELD_PROP_KEY,
  type PlotDomain,
} from '@/core/model';
import type { ArtifactNodeProps } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import { createMapper, fmtNum, panDomain, resolvePlotColor, zoomDomain } from './plotUtils';

const PAD = { left: 36, right: 14, top: 10, bottom: 24 };

/** Rampa suave de color para el mapa de calor del campo escalar z = f(x, y). */
function heatColor(t: number): string {
  const u = Math.min(1, Math.max(0, t));
  const hue = 225 - u * 195; // azul (bajo) -> turquesa/amarillo -> coral (alto)
  return `hsla(${hue.toFixed(0)}, 75%, 56%, 0.34)`;
}

export function VectorFieldShape({ node, selected, preview }: ArtifactNodeProps) {
  const field = readVectorField(node.props);
  const { width, height } = node.size;
  const dragRef = useRef<
    | { mode: 'probe' }
    | { mode: 'pan'; startX: number; startY: number; domain: PlotDomain }
    | null
  >(null);

  const scope = useMemo(() => paramsToScope(field.params), [field.params]);
  const { compiled } = useMemo(() => compileOrNull(field.expr, ['x', 'y']), [field.expr]);

  const grid = useMemo(() => {
    if (!compiled || preview) return null;
    return sampleScalarField(compiled, field.domain, 34, 28, scope);
  }, [compiled, field.domain, scope, preview]);

  const contours = useMemo(() => {
    if (!grid || !field.showContours) return [];
    const levels = Math.max(2, Math.min(24, Math.round(field.contourLevels)));
    const span = grid.zMax - grid.zMin || 1;
    const out: { level: number; d: string }[] = [];
    for (let i = 1; i < levels; i += 1) {
      const level = grid.zMin + (i / levels) * span;
      out.push({ level, d: '' });
    }
    return out.map((entry) => ({
      level: entry.level,
      segments: contourSegmentsForLevel(grid, field.domain, entry.level),
    }));
  }, [grid, field.showContours, field.contourLevels, field.domain]);

  const vectors = useMemo(() => {
    if (!compiled || !field.showGradientField || preview) return { vectors: [], maxMag: 0 };
    return sampleGradientField(compiled, field.domain, field.vectorDensity, scope);
  }, [compiled, field.showGradientField, field.vectorDensity, field.domain, scope, preview]);

  const probeGrad = useMemo(() => {
    if (!compiled || !field.showProbe || preview) return null;
    return partialDerivatives(compiled, field.probeX, field.probeY, scope);
  }, [compiled, field.showProbe, field.probeX, field.probeY, scope, preview]);

  const probeHess = useMemo(() => {
    if (!compiled || !field.showProbe || preview) return null;
    return hessianAt(compiled, field.probeX, field.probeY, scope);
  }, [compiled, field.showProbe, field.probeX, field.probeY, scope, preview]);

  const probeContour = useMemo(() => {
    if (!grid || !field.showProbe || !field.showProbeContour || !probeGrad || !Number.isFinite(probeGrad.z)) return [];
    return contourSegmentsForLevel(grid, field.domain, probeGrad.z);
  }, [grid, field.showProbe, field.showProbeContour, probeGrad, field.domain]);

  const descentPath = useMemo(() => {
    if (!compiled || !field.showProbe || !field.showDescent || preview) return [];
    return traceGradientDescent(compiled, field.probeX, field.probeY, scope, {
      learningRate: field.descentRate,
      steps: field.descentSteps,
      ascent: field.descentAscent,
    });
  }, [compiled, field.showProbe, field.showDescent, field.probeX, field.probeY, field.descentRate, field.descentSteps, field.descentAscent, scope, preview]);

  if (preview) {
    return (
      <div
        className="flex size-full items-center justify-center overflow-hidden rounded-lg bg-[var(--color-shape-fill)]"
        style={{ border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}` }}
      >
        <svg viewBox="0 0 120 80" className="size-full" aria-hidden>
          <ellipse cx="60" cy="40" rx="46" ry="29" fill="hsla(210,75%,56%,0.18)" stroke="var(--color-shape-muted)" strokeWidth="1.2" />
          <ellipse cx="60" cy="40" rx="30" ry="18" fill="hsla(140,70%,52%,0.2)" stroke="var(--color-shape-muted)" strokeWidth="1.2" />
          <ellipse cx="60" cy="40" rx="14" ry="8" fill="hsla(35,80%,56%,0.26)" stroke="var(--color-shape-muted)" strokeWidth="1.2" />
          <path d="M26 24 L38 30 M94 24 L82 30 M26 56 L38 50 M94 56 L82 50" stroke="var(--color-mark-blue)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="38" cy="30" r="3.5" fill="var(--color-mark-red)" />
        </svg>
      </div>
    );
  }

  const headerH = field.title ? 26 : 0;
  const footerH = field.showProbe && probeGrad ? 24 : 0;
  const svgW = Math.max(80, width - 2);
  const svgH = Math.max(60, height - headerH - footerH - 2);
  const rect = {
    left: PAD.left,
    top: PAD.top,
    width: Math.max(20, svgW - PAD.left - PAD.right),
    height: Math.max(20, svgH - PAD.top - PAD.bottom),
  };
  const map = createMapper(field.domain, rect);
  const xTicks = niceTicks(field.domain.xMin, field.domain.xMax, Math.max(3, Math.floor(rect.width / 56)));
  const yTicks = niceTicks(field.domain.yMin, field.domain.yMax, Math.max(3, Math.floor(rect.height / 40)));
  const clipId = `field-clip-${node.id}`;
  const arrowMarkerId = `field-arrow-${node.id}`;
  const probeMarkerId = `field-probe-arrow-${node.id}`;

  const updateField = (patch: Partial<typeof field>, live = false) => {
    const next = { ...field, ...patch };
    const store = useDiagramStore.getState();
    const updater = (d: NonNullable<typeof store.diagram>) => ({
      ...d,
      nodes: d.nodes.map((n) => (n.id === node.id ? { ...n, props: { ...n.props, [VECTOR_FIELD_PROP_KEY]: next } } : n)),
    });
    if (live) store.adjustLayout(updater);
    else store.updateNode(node.id, { props: { ...node.props, [VECTOR_FIELD_PROP_KEY]: next } });
  };

  const pointerToWorld = (event: PointerEvent<SVGSVGElement> | WheelEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const sx = ((event.clientX - box.left) / (box.width || 1)) * svgW;
    const sy = ((event.clientY - box.top) / (box.height || 1)) * svgH;
    return { sx, sy, wx: map.toWorldX(sx), wy: map.toWorldY(sy), box };
  };

  const onWheel = (event: WheelEvent<SVGSVGElement>) => {
    if (!selected) return;
    event.preventDefault();
    event.stopPropagation();
    const { wx, wy } = pointerToWorld(event);
    const factor = event.deltaY < 0 ? 0.85 : 1.18;
    updateField({ domain: zoomDomain(field.domain, factor, wx, wy) }, true);
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!selected || event.button !== 0) return;
    event.stopPropagation();
    const { sx, sy, wx, wy } = pointerToWorld(event);
    useDiagramStore.getState().checkpoint();
    event.currentTarget.setPointerCapture(event.pointerId);

    const probeSx = map.toSvgX(field.probeX);
    const probeSy = map.toSvgY(field.probeY);
    if (field.showProbe && Math.hypot(sx - probeSx, sy - probeSy) <= 14) {
      dragRef.current = { mode: 'probe' };
      return;
    }
    if (event.shiftKey && field.showProbe) {
      updateField({ probeX: Number(wx.toFixed(2)), probeY: Number(wy.toFixed(2)) }, true);
      dragRef.current = { mode: 'probe' };
      return;
    }
    dragRef.current = { mode: 'pan', startX: event.clientX, startY: event.clientY, domain: field.domain };
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    event.stopPropagation();
    const { wx, wy, box } = pointerToWorld(event);
    if (drag.mode === 'probe') {
      const clampedX = Math.min(field.domain.xMax, Math.max(field.domain.xMin, wx));
      const clampedY = Math.min(field.domain.yMax, Math.max(field.domain.yMin, wy));
      updateField({ probeX: Number(clampedX.toFixed(2)), probeY: Number(clampedY.toFixed(2)) }, true);
      return;
    }
    const dxPx = ((event.clientX - drag.startX) / (box.width || 1)) * svgW;
    const dyPx = ((event.clientY - drag.startY) / (box.height || 1)) * svgH;
    const dxWorld = -(dxPx / (rect.width || 1)) * (drag.domain.xMax - drag.domain.xMin);
    const dyWorld = (dyPx / (rect.height || 1)) * (drag.domain.yMax - drag.domain.yMin);
    updateField({ domain: panDomain(drag.domain, dxWorld, dyWorld) }, true);
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const vectorColor = resolvePlotColor(field.vectorColor, 'var(--color-mark-blue)');
  const contourColor = resolvePlotColor(field.contourColor, 'var(--color-shape-muted)');
  const descentColor = resolvePlotColor(field.descentColor, 'var(--color-mark-red)');
  const cellW = grid ? rect.width / (grid.cols - 1) : 0;
  const cellH = grid ? rect.height / (grid.rows - 1) : 0;
  const maxArrowPx = Math.min(rect.width, rect.height) / Math.max(6, field.vectorDensity) * 0.72;

  const segmentsToPath = (segments: { x: number; y: number }[][]) =>
    segments.map(([a, b]) => `M${map.toSvgX(a!.x).toFixed(1)},${map.toSvgY(a!.y).toFixed(1)} L${map.toSvgX(b!.x).toFixed(1)},${map.toSvgY(b!.y).toFixed(1)}`).join(' ');

  return (
    <div
      className="flex size-full flex-col overflow-hidden rounded-lg bg-[var(--color-shape-fill)]"
      style={{ border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}` }}
    >
      {field.title && (
        <div className="flex h-[26px] shrink-0 items-center justify-between gap-2 border-b border-line px-2.5">
          <span className="truncate text-[12px] font-semibold text-ink-900">{field.title}</span>
          {selected && (
            <div className="nodrag nopan flex shrink-0 items-center gap-1" data-export-ignore>
              <button
                type="button"
                title="Acercar"
                onClick={() => updateField({ domain: zoomDomain(field.domain, 0.78) })}
                className="flex size-5 items-center justify-center rounded border border-line text-[11px] text-ink-600 hover:border-accent hover:text-accent"
              >
                +
              </button>
              <button
                type="button"
                title="Alejar"
                onClick={() => updateField({ domain: zoomDomain(field.domain, 1.28) })}
                className="flex size-5 items-center justify-center rounded border border-line text-[11px] text-ink-600 hover:border-accent hover:text-accent"
              >
                −
              </button>
              <button
                type="button"
                title="Restablecer vista"
                onClick={() => updateField({ domain: DEFAULT_VECTOR_FIELD.domain })}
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
          onPointerLeave={onPointerUp}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={rect.left} y={rect.top} width={rect.width} height={rect.height} />
            </clipPath>
            <marker id={arrowMarkerId} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto">
              <path d="M0 1 L7 4 L0 7 Z" fill={vectorColor} />
            </marker>
            <marker id={probeMarkerId} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M0 1 L7 4 L0 7 Z" fill="var(--color-mark-orange)" />
            </marker>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            {/* Mapa de calor */}
            {field.showHeatmap && grid && (
              <g>
                {grid.values.slice(0, -1).map((row, r) => {
                  const y = field.domain.yMin + (r + 1) * ((field.domain.yMax - field.domain.yMin) / (grid.rows - 1));
                  const sy = map.toSvgY(y);
                  const span = grid.zMax - grid.zMin || 1;
                  return row.slice(0, -1).map((v, c) => {
                    if (!Number.isFinite(v)) return null;
                    const x = field.domain.xMin + c * ((field.domain.xMax - field.domain.xMin) / (grid.cols - 1));
                    return (
                      <rect
                        key={`${r}-${c}`}
                        x={map.toSvgX(x)}
                        y={sy}
                        width={cellW + 0.6}
                        height={cellH + 0.6}
                        fill={heatColor((v - grid.zMin) / span)}
                      />
                    );
                  });
                })}
              </g>
            )}

            {/* Curvas de nivel */}
            {field.showContours && contours.map((c) => (
              <path key={c.level} d={segmentsToPath(c.segments)} fill="none" stroke={contourColor} strokeWidth="0.9" opacity="0.7" />
            ))}

            {/* Curva de nivel pasando por el punto de prueba */}
            {field.showProbe && field.showProbeContour && probeContour.length > 0 && (
              <path d={segmentsToPath(probeContour)} fill="none" stroke="var(--color-accent)" strokeWidth="1.7" strokeDasharray="4 3" />
            )}

            {/* Cuadrícula */}
            {field.showGrid && (
              <g stroke="var(--color-line)" strokeWidth="0.8" opacity="0.6">
                {xTicks.map((t) => (
                  <line key={`gx-${t}`} x1={map.toSvgX(t)} y1={rect.top} x2={map.toSvgX(t)} y2={rect.top + rect.height} />
                ))}
                {yTicks.map((t) => (
                  <line key={`gy-${t}`} x1={rect.left} y1={map.toSvgY(t)} x2={rect.left + rect.width} y2={map.toSvgY(t)} />
                ))}
              </g>
            )}

            {/* Ejes */}
            {field.showAxes && (
              <g stroke="var(--color-shape-muted)" strokeWidth="1">
                <line x1={rect.left} y1={map.toSvgY(0)} x2={rect.left + rect.width} y2={map.toSvgY(0)} />
                <line x1={map.toSvgX(0)} y1={rect.top} x2={map.toSvgX(0)} y2={rect.top + rect.height} />
              </g>
            )}

            {/* Campo vectorial del gradiente ∇f */}
            {field.showGradientField && vectors.maxMag > 0 && (
              <g opacity="0.85">
                {vectors.vectors.map((v, i) => {
                  const len = Math.max(4, Math.min(maxArrowPx, (v.magnitude / vectors.maxMag) * maxArrowPx));
                  const ux = v.dfdx / (v.magnitude || 1);
                  const uy = -v.dfdy / (v.magnitude || 1); // eje Y invertido en SVG
                  const sx = map.toSvgX(v.x);
                  const sy = map.toSvgY(v.y);
                  return (
                    <line
                      key={i}
                      x1={sx - ux * len * 0.4}
                      y1={sy - uy * len * 0.4}
                      x2={sx + ux * len * 0.6}
                      y2={sy + uy * len * 0.6}
                      stroke={vectorColor}
                      strokeWidth="1.2"
                      markerEnd={`url(#${arrowMarkerId})`}
                    />
                  );
                })}
              </g>
            )}

            {/* Trayectoria de descenso / ascenso por gradiente */}
            {field.showProbe && field.showDescent && descentPath.length > 1 && (
              <g>
                <path
                  d={descentPath.map((p, i) => `${i === 0 ? 'M' : 'L'}${map.toSvgX(p.x).toFixed(1)},${map.toSvgY(p.y).toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke={descentColor}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {descentPath.slice(1).map((p, i) => (
                  <circle key={i} cx={map.toSvgX(p.x)} cy={map.toSvgY(p.y)} r="1.8" fill={descentColor} />
                ))}
              </g>
            )}

            {/* Punto de prueba arrastrable + vector ∇f(x0, y0) */}
            {field.showProbe && probeGrad && (
              <g>
                <line x1={map.toSvgX(field.probeX)} y1={rect.top} x2={map.toSvgX(field.probeX)} y2={rect.top + rect.height} stroke="var(--color-mark-orange)" strokeWidth="0.8" strokeDasharray="2 3" opacity="0.7" />
                <line x1={rect.left} y1={map.toSvgY(field.probeY)} x2={rect.left + rect.width} y2={map.toSvgY(field.probeY)} stroke="var(--color-mark-orange)" strokeWidth="0.8" strokeDasharray="2 3" opacity="0.7" />
                {probeGrad.magnitude > 1e-4 && (
                  <line
                    x1={map.toSvgX(field.probeX)}
                    y1={map.toSvgY(field.probeY)}
                    x2={map.toSvgX(field.probeX) + (probeGrad.dfdx / probeGrad.magnitude) * 30}
                    y2={map.toSvgY(field.probeY) - (probeGrad.dfdy / probeGrad.magnitude) * 30}
                    stroke="var(--color-mark-orange)"
                    strokeWidth="2.4"
                    markerEnd={`url(#${probeMarkerId})`}
                  />
                )}
                <circle
                  cx={map.toSvgX(field.probeX)}
                  cy={map.toSvgY(field.probeY)}
                  r="5.5"
                  fill="var(--color-mark-orange)"
                  stroke="var(--color-shape-fill)"
                  strokeWidth="2"
                  className={selected ? 'cursor-grab' : undefined}
                />
              </g>
            )}
          </g>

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
          </g>

          <rect x={rect.left} y={rect.top} width={rect.width} height={rect.height} fill="none" stroke="var(--color-line)" strokeWidth="1" />
        </svg>
      </div>

      {footerH > 0 && probeGrad && (
        <div className="flex h-[24px] shrink-0 items-center justify-between gap-2 overflow-hidden border-t border-line px-2.5 font-mono text-[9.5px] text-ink-600">
          <span className="truncate">
            ∇f({fmtNum(field.probeX, 1)}, {fmtNum(field.probeY, 1)}) = ({fmtNum(probeGrad.dfdx, 2)}, {fmtNum(probeGrad.dfdy, 2)})
          </span>
          <span className="shrink-0 text-ink-900 font-semibold">
            {probeHess && probeHess.classification !== 'punto no crítico' ? probeHess.classification : `‖∇f‖=${fmtNum(probeGrad.magnitude, 2)}`}
          </span>
        </div>
      )}
    </div>
  );
}
