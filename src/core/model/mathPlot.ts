import { compileMathExpression, type CompiledMathExpression, type MathScope } from './mathExpression';

/**
 * Datos serializables y algoritmos numéricos para gráficas interactivas de
 * funciones 1D (y = f(x)) y campos escalares / gradientes 2D (z = f(x, y)).
 */

export interface PlotDomain {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface PlotParam {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface PlotFunctionDef {
  id: string;
  expr: string;
  color: string;
  width: number;
  dashed: boolean;
  visible: boolean;
}

export interface PlotPointDef {
  id: string;
  x: number;
  y: number;
  label: string;
  color: string;
}

export interface PlotIntegralConfig {
  enabled: boolean;
  fnId: string;
  from: number;
  to: number;
  color: string;
}

export interface FunctionPlotProps {
  title: string;
  domain: PlotDomain;
  showGrid: boolean;
  showAxes: boolean;
  showLegend: boolean;
  showNotable: boolean;
  showTangent: boolean;
  tangentX: number;
  xLabel: string;
  yLabel: string;
  functions: PlotFunctionDef[];
  params: PlotParam[];
  integral: PlotIntegralConfig;
  points: PlotPointDef[];
}

export interface VectorFieldProps {
  title: string;
  expr: string;
  domain: PlotDomain;
  showGrid: boolean;
  showAxes: boolean;
  showHeatmap: boolean;
  showContours: boolean;
  contourLevels: number;
  contourColor: string;
  showGradientField: boolean;
  vectorDensity: number;
  vectorColor: string;
  showProbe: boolean;
  probeX: number;
  probeY: number;
  showProbeContour: boolean;
  showDescent: boolean;
  descentAscent: boolean;
  descentRate: number;
  descentSteps: number;
  descentColor: string;
  xLabel: string;
  yLabel: string;
  params: PlotParam[];
}

export const DEFAULT_FUNCTION_PLOT: FunctionPlotProps = {
  title: 'Funciones',
  domain: { xMin: -6.5, xMax: 6.5, yMin: -3.5, yMax: 3.5 },
  showGrid: true,
  showAxes: true,
  showLegend: true,
  showNotable: false,
  showTangent: false,
  tangentX: 1,
  xLabel: 'x',
  yLabel: 'y',
  functions: [
    { id: 'f1', expr: 'a * sin(x)', color: 'blue', width: 2.2, dashed: false, visible: true },
    { id: 'f2', expr: '0.25 * x^2 - 1', color: 'purple', width: 2, dashed: true, visible: true },
  ],
  params: [{ name: 'a', value: 1.5, min: -4, max: 4, step: 0.1 }],
  integral: { enabled: false, fnId: 'f1', from: 0, to: 3.14, color: 'rgba(59, 130, 246, 0.22)' },
  points: [],
};

export const DEFAULT_VECTOR_FIELD: VectorFieldProps = {
  title: 'Campo y gradiente',
  expr: 'sin(x) * cos(y) + 0.1 * (x^2 + y^2)',
  domain: { xMin: -4, xMax: 4, yMin: -3, yMax: 3 },
  showGrid: false,
  showAxes: true,
  showHeatmap: true,
  showContours: true,
  contourLevels: 10,
  contourColor: 'gray',
  showGradientField: true,
  vectorDensity: 11,
  vectorColor: 'blue',
  showProbe: true,
  probeX: 1.2,
  probeY: 0.8,
  showProbeContour: true,
  showDescent: true,
  descentAscent: false,
  descentRate: 0.22,
  descentSteps: 18,
  descentColor: 'red',
  xLabel: 'x',
  yLabel: 'y',
  params: [],
};

export const FUNCTION_PLOT_PROP_KEY = 'plot';
export const VECTOR_FIELD_PROP_KEY = 'field';

export function readDomain(raw: unknown, fallback: PlotDomain): PlotDomain {
  if (!raw || typeof raw !== 'object') return fallback;
  const d = raw as Partial<PlotDomain>;
  const okNum = (v: unknown, f: number) => (typeof v === 'number' && Number.isFinite(v) ? v : f);
  const xMin = okNum(d.xMin, fallback.xMin);
  const xMax = okNum(d.xMax, fallback.xMax);
  const yMin = okNum(d.yMin, fallback.yMin);
  const yMax = okNum(d.yMax, fallback.yMax);
  return {
    xMin: xMin < xMax ? xMin : fallback.xMin,
    xMax: xMin < xMax ? xMax : fallback.xMax,
    yMin: yMin < yMax ? yMin : fallback.yMin,
    yMax: yMin < yMax ? yMax : fallback.yMax,
  };
}

export function readFunctionPlot(props: Record<string, unknown>): FunctionPlotProps {
  const raw = props[FUNCTION_PLOT_PROP_KEY];
  if (!raw || typeof raw !== 'object') return DEFAULT_FUNCTION_PLOT;
  const p = raw as Partial<FunctionPlotProps>;
  const functions = Array.isArray(p.functions) ? p.functions : DEFAULT_FUNCTION_PLOT.functions;
  const params = Array.isArray(p.params) ? p.params : DEFAULT_FUNCTION_PLOT.params;
  const points = Array.isArray(p.points) ? p.points : DEFAULT_FUNCTION_PLOT.points;
  return {
    ...DEFAULT_FUNCTION_PLOT,
    ...p,
    domain: readDomain(p.domain, DEFAULT_FUNCTION_PLOT.domain),
    functions,
    params,
    integral: p.integral && typeof p.integral === 'object' ? { ...DEFAULT_FUNCTION_PLOT.integral, ...p.integral } : DEFAULT_FUNCTION_PLOT.integral,
    points,
  };
}

export function readVectorField(props: Record<string, unknown>): VectorFieldProps {
  const raw = props[VECTOR_FIELD_PROP_KEY];
  if (!raw || typeof raw !== 'object') return DEFAULT_VECTOR_FIELD;
  const p = raw as Partial<VectorFieldProps>;
  return {
    ...DEFAULT_VECTOR_FIELD,
    ...p,
    domain: readDomain(p.domain, DEFAULT_VECTOR_FIELD.domain),
    params: Array.isArray(p.params) ? p.params : DEFAULT_VECTOR_FIELD.params,
  };
}

export function paramsToScope(params: readonly PlotParam[]): Record<string, number> {
  const scope: Record<string, number> = {};
  for (const p of params) {
    if (Number.isFinite(p.value)) {
      scope[p.name] = p.value;
      scope[p.name.toLowerCase()] = p.value;
    }
  }
  return scope;
}

/** Agrega automáticamente parámetros faltantes detectados en expresiones sin perder valores existentes. */
export function syncParams(existing: readonly PlotParam[], detectedNames: readonly string[]): PlotParam[] {
  const map = new Map(existing.map((p) => [p.name.toLowerCase(), p]));
  const result = [...existing];
  for (const name of detectedNames) {
    const key = name.toLowerCase();
    if (!map.has(key)) {
      const param: PlotParam = { name, value: 1, min: -5, max: 5, step: 0.1 };
      map.set(key, param);
      result.push(param);
    }
  }
  return result;
}

/** Marcas numéricas agradables (múltiplos de 1, 2 o 5 × 10^n). */
export function niceTicks(min: number, max: number, targetCount = 6): number[] {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return [];
  const rawStep = span / Math.max(2, targetCount);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = nice * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6 && ticks.length < 40; v += step) {
    const clean = Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(10));
    ticks.push(clean);
  }
  return ticks;
}

export function formatTick(value: number): string {
  if (Math.abs(value) < 1e-10) return '0';
  if (Math.abs(value) >= 1e4 || (Math.abs(value) > 0 && Math.abs(value) < 1e-3)) return value.toExponential(1);
  return String(Number(value.toPrecision(4)));
}

export interface Point2D {
  x: number;
  y: number;
}

/** Muestrea una función 1D dividiendo en segmentos cuando hay discontinuidades o asíntotas (p. ej. 1/x, tan(x)). */
export function sampleFunction1D(
  fn: CompiledMathExpression,
  domain: PlotDomain,
  params: MathScope,
  samples = 320,
): Point2D[][] {
  const segments: Point2D[][] = [];
  let current: Point2D[] = [];
  const ySpan = domain.yMax - domain.yMin;
  const jumpLimit = Math.max(ySpan * 1.8, 1);
  const dx = (domain.xMax - domain.xMin) / samples;
  let prevY: number | null = null;

  for (let i = 0; i <= samples; i += 1) {
    const x = domain.xMin + i * dx;
    const y = fn.eval({ ...params, x });
    const finite = Number.isFinite(y) && Math.abs(y) < ySpan * 25 + 1000;
    if (!finite) {
      if (current.length > 0) segments.push(current);
      current = [];
      prevY = null;
      continue;
    }
    if (prevY !== null && Math.abs(y - prevY) > jumpLimit && prevY * y <= 0) {
      if (current.length > 0) segments.push(current);
      current = [];
    }
    current.push({ x, y });
    prevY = y;
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

/** Derivada numérica central f'(x). */
export function numericalDerivative(fn: CompiledMathExpression, x: number, params: MathScope): number {
  const h = Math.max(1e-5, Math.abs(x) * 1e-5);
  const plus = fn.eval({ ...params, x: x + h });
  const minus = fn.eval({ ...params, x: x - h });
  return (plus - minus) / (2 * h);
}

/** Integral definida ∫ₐᵇ f(x) dx por regla compuesta de Simpson. */
export function numericalIntegral(fn: CompiledMathExpression, a: number, b: number, params: MathScope, steps = 200): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return 0;
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (b - a) / n;
  let sum = 0;
  for (let i = 0; i <= n; i += 1) {
    const x = a + i * h;
    const y = fn.eval({ ...params, x });
    if (!Number.isFinite(y)) return Number.NaN;
    const weight = i === 0 || i === n ? 1 : i % 2 === 0 ? 2 : 4;
    sum += weight * y;
  }
  return (h / 3) * sum;
}

function refineRoot(evalFn: (x: number) => number, a: number, b: number): number | null {
  let lo = a;
  let hi = b;
  let flo = evalFn(lo);
  let fhi = evalFn(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return null;
  if (flo === 0) return lo;
  if (fhi === 0) return hi;
  if (flo * fhi > 0) return null;
  for (let i = 0; i < 28; i += 1) {
    const mid = (lo + hi) / 2;
    const fmid = evalFn(mid);
    if (!Number.isFinite(fmid)) return null;
    if (Math.abs(fmid) < 1e-9 || Math.abs(hi - lo) < 1e-9) return mid;
    if (flo * fmid <= 0) {
      hi = mid;
      fhi = fmid;
    } else {
      lo = mid;
      flo = fmid;
    }
  }
  return (lo + hi) / 2;
}

/** Raíces aproximadas de f(x) = 0 dentro del dominio. */
export function findRoots1D(fn: CompiledMathExpression, domain: PlotDomain, params: MathScope, samples = 240): number[] {
  const evalFn = (x: number) => fn.eval({ ...params, x });
  const dx = (domain.xMax - domain.xMin) / samples;
  const roots: number[] = [];
  const yMaxJump = (domain.yMax - domain.yMin) * 5 + 50;
  let prevX = domain.xMin;
  let prevY = evalFn(prevX);

  for (let i = 1; i <= samples; i += 1) {
    const x = domain.xMin + i * dx;
    const y = evalFn(x);
    if (Number.isFinite(prevY) && Number.isFinite(y) && Math.abs(y - prevY) < yMaxJump && prevY * y <= 0) {
      const r = refineRoot(evalFn, prevX, x);
      if (r !== null && Number.isFinite(r) && Math.abs(evalFn(r)) < 1e-2 && !roots.some((other) => Math.abs(other - r) < dx * 0.4)) {
        roots.push(r);
      }
    }
    prevX = x;
    prevY = y;
  }
  return roots;
}

/** Extremos locales (f'(x) = 0) dentro del dominio. */
export function findExtrema1D(fn: CompiledMathExpression, domain: PlotDomain, params: MathScope, samples = 180): Point2D[] {
  const deriv = (x: number) => numericalDerivative(fn, x, params);
  const dx = (domain.xMax - domain.xMin) / samples;
  const points: Point2D[] = [];
  let prevX = domain.xMin;
  let prevD = deriv(prevX);

  for (let i = 1; i <= samples; i += 1) {
    const x = domain.xMin + i * dx;
    const d = deriv(x);
    if (Number.isFinite(prevD) && Number.isFinite(d) && prevD * d <= 0 && Math.abs(d - prevD) < 1e3) {
      const rootX = refineRoot(deriv, prevX, x);
      if (rootX !== null) {
        const y = fn.eval({ ...params, x: rootX });
        if (Number.isFinite(y) && y >= domain.yMin && y <= domain.yMax && !points.some((p) => Math.abs(p.x - rootX) < dx * 0.5)) {
          points.push({ x: rootX, y });
        }
      }
    }
    prevX = x;
    prevD = d;
  }
  return points;
}

/** Intersecciones entre f(x) y g(x) dentro del dominio. */
export function findIntersections1D(
  fnA: CompiledMathExpression,
  fnB: CompiledMathExpression,
  domain: PlotDomain,
  params: MathScope,
  samples = 220,
): Point2D[] {
  const diff = (x: number) => fnA.eval({ ...params, x }) - fnB.eval({ ...params, x });
  const dx = (domain.xMax - domain.xMin) / samples;
  const points: Point2D[] = [];
  const yMaxJump = (domain.yMax - domain.yMin) * 5 + 50;
  let prevX = domain.xMin;
  let prevV = diff(prevX);

  for (let i = 1; i <= samples; i += 1) {
    const x = domain.xMin + i * dx;
    const v = diff(x);
    if (Number.isFinite(prevV) && Number.isFinite(v) && Math.abs(v - prevV) < yMaxJump && prevV * v <= 0) {
      const rootX = refineRoot(diff, prevX, x);
      if (rootX !== null && Math.abs(diff(rootX)) < 1e-2) {
        const y = fnA.eval({ ...params, x: rootX });
        if (Number.isFinite(y) && !points.some((p) => Math.abs(p.x - rootX) < dx * 0.5)) {
          points.push({ x: rootX, y });
        }
      }
    }
    prevX = x;
    prevV = v;
  }
  return points;
}

// =========================================================================
// Cálculo multivariable (derivadas parciales, gradiente, Hessiana, curvas de nivel)
// =========================================================================

export interface GradientInfo {
  z: number;
  dfdx: number;
  dfdy: number;
  magnitude: number;
  angleRad: number;
}

export function partialDerivatives(fn: CompiledMathExpression, x: number, y: number, params: MathScope): GradientInfo {
  const hx = Math.max(1e-4, Math.abs(x) * 1e-4);
  const hy = Math.max(1e-4, Math.abs(y) * 1e-4);
  const z = fn.eval({ ...params, x, y });
  const dfdx = (fn.eval({ ...params, x: x + hx, y }) - fn.eval({ ...params, x: x - hx, y })) / (2 * hx);
  const dfdy = (fn.eval({ ...params, x, y: y + hy }) - fn.eval({ ...params, x, y: y - hy })) / (2 * hy);
  const magnitude = Math.hypot(dfdx, dfdy);
  return { z, dfdx, dfdy, magnitude, angleRad: Math.atan2(dfdy, dfdx) };
}

export type CriticalKind = 'mínimo local' | 'máximo local' | 'punto de silla' | 'punto no crítico' | 'inconcluyente';

export interface HessianInfo {
  fxx: number;
  fyy: number;
  fxy: number;
  determinant: number;
  classification: CriticalKind;
}

export function hessianAt(fn: CompiledMathExpression, x: number, y: number, params: MathScope): HessianInfo {
  const h = 1e-3;
  const f = (px: number, py: number) => fn.eval({ ...params, x: px, y: py });
  const center = f(x, y);
  const fxx = (f(x + h, y) - 2 * center + f(x - h, y)) / (h * h);
  const fyy = (f(x, y + h) - 2 * center + f(x, y - h)) / (h * h);
  const fxy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h * h);
  const determinant = fxx * fyy - fxy * fxy;
  const grad = partialDerivatives(fn, x, y, params);
  let classification: CriticalKind;
  if (!Number.isFinite(determinant) || !Number.isFinite(grad.magnitude)) classification = 'inconcluyente';
  else if (grad.magnitude > 0.15) classification = 'punto no crítico';
  else if (determinant > 1e-4) classification = fxx > 0 ? 'mínimo local' : 'máximo local';
  else if (determinant < -1e-4) classification = 'punto de silla';
  else classification = 'inconcluyente';
  return { fxx, fyy, fxy, determinant, classification };
}

export interface ScalarGrid {
  cols: number;
  rows: number;
  values: number[][]; // [row][col] con row 0 = yMin
  zMin: number;
  zMax: number;
}

export function sampleScalarField(
  fn: CompiledMathExpression,
  domain: PlotDomain,
  cols: number,
  rows: number,
  params: MathScope,
): ScalarGrid {
  const values: number[][] = [];
  let zMin = Number.POSITIVE_INFINITY;
  let zMax = Number.NEGATIVE_INFINITY;
  const dx = (domain.xMax - domain.xMin) / (cols - 1);
  const dy = (domain.yMax - domain.yMin) / (rows - 1);

  for (let r = 0; r < rows; r += 1) {
    const y = domain.yMin + r * dy;
    const row: number[] = [];
    for (let c = 0; c < cols; c += 1) {
      const x = domain.xMin + c * dx;
      const z = fn.eval({ ...params, x, y });
      row.push(z);
      if (Number.isFinite(z)) {
        if (z < zMin) zMin = z;
        if (z > zMax) zMax = z;
      }
    }
    values.push(row);
  }
  if (!Number.isFinite(zMin) || !Number.isFinite(zMax)) {
    zMin = 0;
    zMax = 1;
  }
  return { cols, rows, values, zMin, zMax };
}

export type LineSegment2D = [Point2D, Point2D];

function interp(a: Point2D, b: Point2D, va: number, vb: number, level: number): Point2D {
  const denom = vb - va;
  if (Math.abs(denom) < 1e-12) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const t = Math.min(1, Math.max(0, (level - va) / denom));
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

/** Curvas de nivel f(x, y) = level mediante Marching Squares. */
export function contourSegmentsForLevel(grid: ScalarGrid, domain: PlotDomain, level: number): LineSegment2D[] {
  const segments: LineSegment2D[] = [];
  const dx = (domain.xMax - domain.xMin) / (grid.cols - 1);
  const dy = (domain.yMax - domain.yMin) / (grid.rows - 1);

  for (let r = 0; r < grid.rows - 1; r += 1) {
    const y0 = domain.yMin + r * dy;
    const y1 = y0 + dy;
    for (let c = 0; c < grid.cols - 1; c += 1) {
      const v0 = grid.values[r]![c]!; // bottom-left
      const v1 = grid.values[r]![c + 1]!; // bottom-right
      const v2 = grid.values[r + 1]![c + 1]!; // top-right
      const v3 = grid.values[r + 1]![c]!; // top-left
      if (!Number.isFinite(v0) || !Number.isFinite(v1) || !Number.isFinite(v2) || !Number.isFinite(v3)) continue;

      const x0 = domain.xMin + c * dx;
      const x1 = x0 + dx;
      const mask = (v0 >= level ? 1 : 0) | (v1 >= level ? 2 : 0) | (v2 >= level ? 4 : 0) | (v3 >= level ? 8 : 0);
      if (mask === 0 || mask === 15) continue;

      const p0 = { x: x0, y: y0 };
      const p1 = { x: x1, y: y0 };
      const p2 = { x: x1, y: y1 };
      const p3 = { x: x0, y: y1 };

      const bottom = () => interp(p0, p1, v0, v1, level);
      const right = () => interp(p1, p2, v1, v2, level);
      const top = () => interp(p3, p2, v3, v2, level);
      const left = () => interp(p0, p3, v0, v3, level);

      switch (mask) {
        case 1:
        case 14:
          segments.push([left(), bottom()]);
          break;
        case 2:
        case 13:
          segments.push([bottom(), right()]);
          break;
        case 3:
        case 12:
          segments.push([left(), right()]);
          break;
        case 4:
        case 11:
          segments.push([right(), top()]);
          break;
        case 5:
          segments.push([left(), top()], [bottom(), right()]);
          break;
        case 6:
        case 9:
          segments.push([bottom(), top()]);
          break;
        case 7:
        case 8:
          segments.push([left(), top()]);
          break;
        case 10:
          segments.push([left(), bottom()], [right(), top()]);
          break;
      }
    }
  }
  return segments;
}

export interface GradientVectorSample {
  x: number;
  y: number;
  dfdx: number;
  dfdy: number;
  magnitude: number;
}

export function sampleGradientField(
  fn: CompiledMathExpression,
  domain: PlotDomain,
  density: number,
  params: MathScope,
): { vectors: GradientVectorSample[]; maxMag: number } {
  const count = Math.max(4, Math.min(22, Math.round(density)));
  const dx = (domain.xMax - domain.xMin) / count;
  const dy = (domain.yMax - domain.yMin) / count;
  const vectors: GradientVectorSample[] = [];
  let maxMag = 0;

  for (let r = 0; r < count; r += 1) {
    const y = domain.yMin + (r + 0.5) * dy;
    for (let c = 0; c < count; c += 1) {
      const x = domain.xMin + (c + 0.5) * dx;
      const g = partialDerivatives(fn, x, y, params);
      if (Number.isFinite(g.dfdx) && Number.isFinite(g.dfdy) && Number.isFinite(g.magnitude)) {
        vectors.push({ x, y, dfdx: g.dfdx, dfdy: g.dfdy, magnitude: g.magnitude });
        if (g.magnitude > maxMag) maxMag = g.magnitude;
      }
    }
  }
  return { vectors, maxMag };
}

/** Trayectoria de descenso (−∇f) o ascenso (+∇f) por gradiente desde (x0, y0). */
export function traceGradientDescent(
  fn: CompiledMathExpression,
  x0: number,
  y0: number,
  params: MathScope,
  options: { learningRate: number; steps: number; ascent?: boolean },
): Point2D[] {
  const path: Point2D[] = [{ x: x0, y: y0 }];
  const sign = options.ascent ? 1 : -1;
  const rate = Math.max(0.001, Math.min(2, options.learningRate));
  const maxSteps = Math.max(1, Math.min(120, Math.round(options.steps)));
  let x = x0;
  let y = y0;

  for (let i = 0; i < maxSteps; i += 1) {
    const g = partialDerivatives(fn, x, y, params);
    if (!Number.isFinite(g.dfdx) || !Number.isFinite(g.dfdy) || g.magnitude < 1e-4) break;
    // Limita cada paso para evitar que explote en funciones muy empinadas.
    const stepMag = g.magnitude * rate;
    const clamped = stepMag > 1.2 ? 1.2 / stepMag : 1;
    const nx = x + sign * rate * g.dfdx * clamped;
    const ny = y + sign * rate * g.dfdy * clamped;
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) break;
    x = nx;
    y = ny;
    path.push({ x, y });
  }
  return path;
}

export function compileOrNull(expr: string, vars: readonly string[]): { compiled: CompiledMathExpression | null; error: string | null } {
  const result = compileMathExpression(expr, vars);
  return result.ok ? { compiled: result.value, error: null } : { compiled: null, error: result.error };
}
