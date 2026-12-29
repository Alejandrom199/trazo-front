import { faEye, faEyeSlash, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  compileOrNull,
  DEFAULT_FUNCTION_PLOT,
  DEFAULT_VECTOR_FIELD,
  FUNCTION_PLOT_PROP_KEY,
  hessianAt,
  numericalIntegral,
  PALETTE,
  paramsToScope,
  partialDerivatives,
  readFunctionPlot,
  readVectorField,
  syncParams,
  VECTOR_FIELD_PROP_KEY,
  type DiagramNode,
  type FunctionPlotProps,
  type PlotDomain,
  type PlotFunctionDef,
  type PlotParam,
  type VectorFieldProps,
} from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { fmtNum } from '@/diagrams/free/nodes/plotUtils';
import { ColorSwatches, type Swatch } from './ColorSwatches';
import { Field, FieldGroup, inputClass, NumberInput, TextInput } from './formFields';

const PLOT_SWATCHES: readonly Swatch[] = PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: css }));

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-ink-600">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-3.5 accent-[var(--color-accent)]"
      />
    </label>
  );
}

function DomainFields({ domain, onChange, onReset }: { domain: PlotDomain; onChange: (domain: PlotDomain) => void; onReset: () => void }) {
  return (
    <FieldGroup label="Rango (ejes)">
      <div className="grid grid-cols-2 gap-1.5">
        <NumberInput prefix="x⁻" value={domain.xMin} onCommit={(xMin) => xMin < domain.xMax && onChange({ ...domain, xMin })} />
        <NumberInput prefix="x⁺" value={domain.xMax} onCommit={(xMax) => xMax > domain.xMin && onChange({ ...domain, xMax })} />
        <NumberInput prefix="y⁻" value={domain.yMin} onCommit={(yMin) => yMin < domain.yMax && onChange({ ...domain, yMin })} />
        <NumberInput prefix="y⁺" value={domain.yMax} onCommit={(yMax) => yMax > domain.yMin && onChange({ ...domain, yMax })} />
      </div>
      <button type="button" onClick={onReset} className="mt-1.5 text-[11px] font-medium text-accent hover:underline">
        Restablecer rango
      </button>
    </FieldGroup>
  );
}

function ParamsEditor({
  params,
  detectedNames,
  onChange,
  onLiveChange,
}: {
  params: PlotParam[];
  detectedNames: readonly string[];
  onChange: (next: PlotParam[]) => void;
  onLiveChange: (next: PlotParam[]) => void;
}) {
  const missing = detectedNames.filter((name) => !params.some((p) => p.name.toLowerCase() === name.toLowerCase()));
  const updateAt = (index: number, patch: Partial<PlotParam>, live = false) => {
    const next = params.map((p, i) => (i === index ? { ...p, ...patch } : p));
    if (live) onLiveChange(next);
    else onChange(next);
  };
  return (
    <FieldGroup label="Parámetros (sliders)">
      {missing.length > 0 && (
        <button
          type="button"
          onClick={() => onChange(syncParams(params, missing))}
          className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-accent/50 px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent-soft"
        >
          <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
          Crear sliders para: {missing.join(', ')}
        </button>
      )}
      <div className="space-y-2.5">
        {params.map((p, i) => (
          <div key={p.name} className="rounded-lg border border-line bg-canvas/50 p-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-ink-900">
                {p.name} = {fmtNum(p.value, 2)}
              </span>
              <button
                type="button"
                aria-label={`Quitar parámetro ${p.name}`}
                onClick={() => onChange(params.filter((_, idx) => idx !== i))}
                className="text-ink-400 hover:text-danger"
              >
                <FontAwesomeIcon icon={faTrash} className="text-[10px]" />
              </button>
            </div>
            <input
              type="range"
              aria-label={`Parámetro ${p.name}`}
              min={p.min}
              max={p.max}
              step={p.step || 0.1}
              value={p.value}
              onPointerDown={() => useDiagramStore.getState().checkpoint()}
              onChange={(e) => updateAt(i, { value: Number(e.target.value) }, true)}
              className="block w-full accent-[var(--color-accent)]"
            />
            <div className="mt-1 grid grid-cols-2 gap-1">
              <NumberInput prefix="mín" value={p.min} onCommit={(min) => min < p.max && updateAt(i, { min })} />
              <NumberInput prefix="máx" value={p.max} onCommit={(max) => max > p.min && updateAt(i, { max })} />
            </div>
          </div>
        ))}
        {params.length === 0 && missing.length === 0 && (
          <p className="text-[11px] text-ink-400">Usa letras como «a», «b» o «k» en la expresión para crear sliders en vivo.</p>
        )}
      </div>
    </FieldGroup>
  );
}

export function FunctionPlotPanel({ node }: { node: DiagramNode }) {
  const plot = readFunctionPlot(node.props);
  const write = (patch: Partial<FunctionPlotProps>) => {
    const next = { ...plot, ...patch };
    useDiagramStore.getState().updateNode(node.id, { props: { ...node.props, [FUNCTION_PLOT_PROP_KEY]: next } });
  };
  const live = (patch: Partial<FunctionPlotProps>) => {
    const next = { ...plot, ...patch };
    useDiagramStore.getState().adjustLayout((diagram) => ({
      ...diagram,
      nodes: diagram.nodes.map((n) => (n.id === node.id ? { ...n, props: { ...n.props, [FUNCTION_PLOT_PROP_KEY]: next } } : n)),
    }));
  };

  const scope = paramsToScope(plot.params);
  const compiled = plot.functions.map((fn) => ({ def: fn, ...compileOrNull(fn.expr, ['x']) }));
  const detectedParams = [...new Set(compiled.flatMap((c) => c.compiled?.params ?? []))];

  const updateFn = (id: string, patch: Partial<PlotFunctionDef>, isLive = false) => {
    const functions = plot.functions.map((f) => (f.id === id ? { ...f, ...patch } : f));
    if (isLive) live({ functions });
    else write({ functions });
  };

  const addFn = () => {
    const paletteIds = PALETTE.map((c) => c.id);
    const color = paletteIds[(plot.functions.length + 1) % paletteIds.length]!;
    write({ functions: [...plot.functions, { id: newId('fn'), expr: 'cos(x)', color, width: 2, dashed: false, visible: true }] });
  };

  const integralTarget = compiled.find((c) => c.def.id === plot.integral.fnId)?.compiled ?? null;
  const integralVal = plot.integral.enabled && integralTarget ? numericalIntegral(integralTarget, plot.integral.from, plot.integral.to, scope) : null;

  return (
    <div className="space-y-4">
      <Field label="Título de la gráfica">
        <TextInput value={plot.title} placeholder="Sin título" onCommit={(title) => write({ title })} />
      </Field>

      <FieldGroup label="Funciones y = f(x)">
        <div className="space-y-2.5">
          {compiled.map(({ def, error }, idx) => (
            <div key={def.id} className="space-y-2 rounded-lg border border-line bg-canvas/50 p-2">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-ink-400">f{idx + 1}</span>
                <input
                  value={def.expr}
                  aria-label={`Expresión f${idx + 1}`}
                  spellCheck={false}
                  onChange={(e) => updateFn(def.id, { expr: e.target.value })}
                  placeholder="ej. a * sin(x)"
                  className={`${inputClass} font-mono text-xs`}
                />
                <button
                  type="button"
                  title={def.visible ? 'Ocultar' : 'Mostrar'}
                  onClick={() => updateFn(def.id, { visible: !def.visible })}
                  className="text-ink-400 hover:text-ink-900"
                >
                  <FontAwesomeIcon icon={def.visible ? faEye : faEyeSlash} className="text-xs" />
                </button>
                {plot.functions.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Quitar f${idx + 1}`}
                    onClick={() => write({ functions: plot.functions.filter((f) => f.id !== def.id) })}
                    className="text-ink-400 hover:text-danger"
                  >
                    <FontAwesomeIcon icon={faTrash} className="text-xs" />
                  </button>
                )}
              </div>
              {error && <p className="text-[11px] text-danger">{error}</p>}
              <ColorSwatches
                label={`Color f${idx + 1}`}
                value={def.color}
                options={PLOT_SWATCHES}
                allowsCustom
                onChange={(color) => updateFn(def.id, { color })}
                onStart={() => useDiagramStore.getState().checkpoint()}
                onLiveChange={(color) => updateFn(def.id, { color }, true)}
              />
              <div className="flex items-center gap-3">
                <Toggle label="Discontinua" checked={def.dashed} onChange={(dashed) => updateFn(def.id, { dashed })} />
                <label className="flex items-center gap-1 text-[11px] text-ink-600">
                  <span>Grosor</span>
                  <input
                    type="number"
                    min={0.5}
                    max={8}
                    step={0.5}
                    value={def.width}
                    onChange={(e) => updateFn(def.id, { width: Number(e.target.value) || 2 })}
                    className="w-12 rounded border border-line bg-surface px-1 py-0.5 text-xs tabular-nums"
                  />
                </label>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addFn}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent"
          >
            <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
            Agregar función
          </button>
        </div>
      </FieldGroup>

      <ParamsEditor
        params={plot.params}
        detectedNames={detectedParams}
        onChange={(params) => write({ params })}
        onLiveChange={(params) => live({ params })}
      />

      <FieldGroup label="Visualización y análisis">
        <div className="space-y-2">
          <Toggle label="Cuadrícula" checked={plot.showGrid} onChange={(showGrid) => write({ showGrid })} />
          <Toggle label="Ejes" checked={plot.showAxes} onChange={(showAxes) => write({ showAxes })} />
          <Toggle label="Leyenda" checked={plot.showLegend} onChange={(showLegend) => write({ showLegend })} />
          <Toggle label="Puntos notables (raíces, extremos, cortes)" checked={plot.showNotable} onChange={(showNotable) => write({ showNotable })} />
          <Toggle label="Recta tangente (derivada f'(x₀))" checked={plot.showTangent} onChange={(showTangent) => write({ showTangent })} />
          {plot.showTangent && (
            <div className="rounded-lg border border-line bg-canvas/50 p-2">
              <div className="mb-1 flex justify-between font-mono text-[11px] text-ink-600">
                <span>Punto tangente x₀</span>
                <span>{fmtNum(plot.tangentX, 2)}</span>
              </div>
              <input
                type="range"
                min={plot.domain.xMin}
                max={plot.domain.xMax}
                step={0.05}
                value={plot.tangentX}
                onPointerDown={() => useDiagramStore.getState().checkpoint()}
                onChange={(e) => live({ tangentX: Number(e.target.value) })}
                className="block w-full accent-[var(--color-accent)]"
              />
            </div>
          )}
        </div>
      </FieldGroup>

      <FieldGroup label="Integral definida (área)">
        <div className="space-y-2">
          <Toggle
            label="Sombrear área bajo la curva"
            checked={plot.integral.enabled}
            onChange={(enabled) => write({ integral: { ...plot.integral, enabled } })}
          />
          {plot.integral.enabled && (
            <>
              <select
                value={plot.integral.fnId}
                onChange={(e) => write({ integral: { ...plot.integral, fnId: e.target.value } })}
                className={inputClass}
              >
                {plot.functions.map((f, i) => (
                  <option key={f.id} value={f.id}>
                    f{i + 1}: {f.expr}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-1.5">
                <NumberInput prefix="a" value={plot.integral.from} onCommit={(from) => write({ integral: { ...plot.integral, from } })} />
                <NumberInput prefix="b" value={plot.integral.to} onCommit={(to) => write({ integral: { ...plot.integral, to } })} />
              </div>
              <ColorSwatches
                label="Color del área"
                value={plot.integral.color}
                options={PLOT_SWATCHES}
                allowsCustom
                onChange={(color) => write({ integral: { ...plot.integral, color } })}
                onStart={() => useDiagramStore.getState().checkpoint()}
                onLiveChange={(color) => live({ integral: { ...plot.integral, color } })}
              />
              {integralVal !== null && Number.isFinite(integralVal) && (
                <p className="rounded bg-canvas px-2 py-1 font-mono text-xs text-ink-900">∫ₐᵇ f(x) dx ≈ {fmtNum(integralVal, 4)}</p>
              )}
            </>
          )}
        </div>
      </FieldGroup>

      <DomainFields
        domain={plot.domain}
        onChange={(domain) => write({ domain })}
        onReset={() => write({ domain: DEFAULT_FUNCTION_PLOT.domain })}
      />

      <FieldGroup label="Etiquetas de ejes">
        <div className="grid grid-cols-2 gap-1.5">
          <TextInput value={plot.xLabel} label="Eje X" placeholder="x" onCommit={(xLabel) => write({ xLabel })} />
          <TextInput value={plot.yLabel} label="Eje Y" placeholder="y" onCommit={(yLabel) => write({ yLabel })} />
        </div>
      </FieldGroup>
    </div>
  );
}

export function VectorFieldPanel({ node }: { node: DiagramNode }) {
  const field = readVectorField(node.props);
  const write = (patch: Partial<VectorFieldProps>) => {
    const next = { ...field, ...patch };
    useDiagramStore.getState().updateNode(node.id, { props: { ...node.props, [VECTOR_FIELD_PROP_KEY]: next } });
  };
  const live = (patch: Partial<VectorFieldProps>) => {
    const next = { ...field, ...patch };
    useDiagramStore.getState().adjustLayout((diagram) => ({
      ...diagram,
      nodes: diagram.nodes.map((n) => (n.id === node.id ? { ...n, props: { ...n.props, [VECTOR_FIELD_PROP_KEY]: next } } : n)),
    }));
  };

  const scope = paramsToScope(field.params);
  const { compiled, error } = compileOrNull(field.expr, ['x', 'y']);
  const grad = compiled ? partialDerivatives(compiled, field.probeX, field.probeY, scope) : null;
  const hess = compiled ? hessianAt(compiled, field.probeX, field.probeY, scope) : null;

  return (
    <div className="space-y-4">
      <Field label="Título">
        <TextInput value={field.title} placeholder="Sin título" onCommit={(title) => write({ title })} />
      </Field>

      <Field label="Superficie z = f(x, y)" hint="Usa x, y y parámetros. Arrastra el punto naranja dentro de la gráfica.">
        <input
          value={field.expr}
          spellCheck={false}
          onChange={(e) => write({ expr: e.target.value })}
          placeholder="ej. sin(x) * cos(y)"
          className={`${inputClass} font-mono text-xs`}
        />
      </Field>
      {error && <p className="text-[11px] text-danger">{error}</p>}

      {grad && hess && (
        <div className="space-y-1 rounded-lg border border-line bg-canvas/60 p-2.5 font-mono text-[11px] text-ink-900">
          <div className="flex justify-between">
            <span className="text-ink-600">f(x₀, y₀)</span>
            <span>{fmtNum(grad.z, 3)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-600">∂f/∂x</span>
            <span>{fmtNum(grad.dfdx, 3)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-600">∂f/∂y</span>
            <span>{fmtNum(grad.dfdy, 3)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-600">‖∇f‖</span>
            <span>{fmtNum(grad.magnitude, 3)}</span>
          </div>
          <div className="mt-1 border-t border-line pt-1 flex justify-between text-[10.5px]">
            <span className="text-ink-600">Hessiana (H)</span>
            <span className="font-semibold text-accent">{hess.classification}</span>
          </div>
          <div className="flex justify-between text-[10px] text-ink-600">
            <span>fxx={fmtNum(hess.fxx, 2)}</span>
            <span>fyy={fmtNum(hess.fyy, 2)}</span>
            <span>fxy={fmtNum(hess.fxy, 2)}</span>
          </div>
        </div>
      )}

      <FieldGroup label="Punto de prueba (x₀, y₀)">
        <div className="grid grid-cols-2 gap-1.5">
          <NumberInput prefix="x₀" value={field.probeX} onCommit={(probeX) => write({ probeX })} />
          <NumberInput prefix="y₀" value={field.probeY} onCommit={(probeY) => write({ probeY })} />
        </div>
      </FieldGroup>

      <ParamsEditor
        params={field.params}
        detectedNames={compiled?.params ?? []}
        onChange={(params) => write({ params })}
        onLiveChange={(params) => live({ params })}
      />

      <FieldGroup label="Capas">
        <div className="space-y-2">
          <Toggle label="Mapa de calor" checked={field.showHeatmap} onChange={(showHeatmap) => write({ showHeatmap })} />
          <Toggle label="Curvas de nivel" checked={field.showContours} onChange={(showContours) => write({ showContours })} />
          {field.showContours && (
            <label className="flex items-center justify-between gap-2 text-[11px] text-ink-600">
              <span>Niveles ({field.contourLevels})</span>
              <input
                type="range"
                min={3}
                max={20}
                value={field.contourLevels}
                onPointerDown={() => useDiagramStore.getState().checkpoint()}
                onChange={(e) => live({ contourLevels: Number(e.target.value) })}
                className="w-28 accent-[var(--color-accent)]"
              />
            </label>
          )}
          <Toggle label="Campo de gradiente ∇f" checked={field.showGradientField} onChange={(showGradientField) => write({ showGradientField })} />
          {field.showGradientField && (
            <label className="flex items-center justify-between gap-2 text-[11px] text-ink-600">
              <span>Densidad ({field.vectorDensity})</span>
              <input
                type="range"
                min={5}
                max={18}
                value={field.vectorDensity}
                onPointerDown={() => useDiagramStore.getState().checkpoint()}
                onChange={(e) => live({ vectorDensity: Number(e.target.value) })}
                className="w-28 accent-[var(--color-accent)]"
              />
            </label>
          )}
          <Toggle label="Punto de prueba y vector ∇f" checked={field.showProbe} onChange={(showProbe) => write({ showProbe })} />
          <Toggle label="Curva de nivel en (x₀, y₀)" checked={field.showProbeContour} onChange={(showProbeContour) => write({ showProbeContour })} />
          <Toggle label="Trayectoria de gradiente" checked={field.showDescent} onChange={(showDescent) => write({ showDescent })} />
          {field.showDescent && (
            <div className="space-y-1.5 rounded-lg border border-line bg-canvas/50 p-2">
              <Toggle label="Ascenso (+∇f en vez de descenso)" checked={field.descentAscent} onChange={(descentAscent) => write({ descentAscent })} />
              <label className="flex items-center justify-between gap-2 text-[11px] text-ink-600">
                <span>Tasa η ({field.descentRate})</span>
                <input
                  type="range"
                  min={0.02}
                  max={0.8}
                  step={0.02}
                  value={field.descentRate}
                  onPointerDown={() => useDiagramStore.getState().checkpoint()}
                  onChange={(e) => live({ descentRate: Number(e.target.value) })}
                  className="w-28 accent-[var(--color-accent)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-[11px] text-ink-600">
                <span>Pasos ({field.descentSteps})</span>
                <input
                  type="range"
                  min={3}
                  max={60}
                  step={1}
                  value={field.descentSteps}
                  onPointerDown={() => useDiagramStore.getState().checkpoint()}
                  onChange={(e) => live({ descentSteps: Number(e.target.value) })}
                  className="w-28 accent-[var(--color-accent)]"
                />
              </label>
            </div>
          )}
          <Toggle label="Cuadrícula" checked={field.showGrid} onChange={(showGrid) => write({ showGrid })} />
          <Toggle label="Ejes" checked={field.showAxes} onChange={(showAxes) => write({ showAxes })} />
        </div>
      </FieldGroup>

      <ColorSwatches
        label="Color de flechas ∇f"
        value={field.vectorColor}
        options={PLOT_SWATCHES}
        allowsCustom
        onChange={(vectorColor) => write({ vectorColor })}
        onStart={() => useDiagramStore.getState().checkpoint()}
        onLiveChange={(vectorColor) => live({ vectorColor })}
      />
      <ColorSwatches
        label="Color de trayectoria"
        value={field.descentColor}
        options={PLOT_SWATCHES}
        allowsCustom
        onChange={(descentColor) => write({ descentColor })}
        onStart={() => useDiagramStore.getState().checkpoint()}
        onLiveChange={(descentColor) => live({ descentColor })}
      />

      <DomainFields
        domain={field.domain}
        onChange={(domain) => write({ domain })}
        onReset={() => write({ domain: DEFAULT_VECTOR_FIELD.domain })}
      />
    </div>
  );
}
