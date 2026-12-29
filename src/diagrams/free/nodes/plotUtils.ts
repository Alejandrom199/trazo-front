import { PALETTE, parseColor, type PlotDomain } from '@/core/model';

/** Resuelve una clave de paleta ('blue', 'red'…) o un color CSS propio (hex, rgb, rgba). */
export function resolvePlotColor(value: string | undefined, fallback = 'var(--color-mark-blue)'): string {
  if (!value) return fallback;
  const entry = PALETTE.find((c) => c.id === value);
  if (entry) return entry.css;
  return parseColor(value) ?? fallback;
}

export interface PlotRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function createMapper(domain: PlotDomain, rect: PlotRect) {
  const xSpan = domain.xMax - domain.xMin || 1;
  const ySpan = domain.yMax - domain.yMin || 1;
  return {
    toSvgX: (x: number) => rect.left + ((x - domain.xMin) / xSpan) * rect.width,
    toSvgY: (y: number) => rect.top + (1 - (y - domain.yMin) / ySpan) * rect.height,
    toWorldX: (sx: number) => domain.xMin + ((sx - rect.left) / (rect.width || 1)) * xSpan,
    toWorldY: (sy: number) => domain.yMin + (1 - (sy - rect.top) / (rect.height || 1)) * ySpan,
  };
}

export function zoomDomain(domain: PlotDomain, factor: number, centerX?: number, centerY?: number): PlotDomain {
  const cx = centerX ?? (domain.xMin + domain.xMax) / 2;
  const cy = centerY ?? (domain.yMin + domain.yMax) / 2;
  const xMin = cx + (domain.xMin - cx) * factor;
  const xMax = cx + (domain.xMax - cx) * factor;
  const yMin = cy + (domain.yMin - cy) * factor;
  const yMax = cy + (domain.yMax - cy) * factor;
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || !Number.isFinite(yMin) || !Number.isFinite(yMax)) return domain;
  if (xMax - xMin < 1e-3 || xMax - xMin > 1e6 || yMax - yMin < 1e-3 || yMax - yMin > 1e6) return domain;
  return { xMin, xMax, yMin, yMax };
}

export function panDomain(domain: PlotDomain, dxWorld: number, dyWorld: number): PlotDomain {
  return {
    xMin: domain.xMin + dxWorld,
    xMax: domain.xMax + dxWorld,
    yMin: domain.yMin + dyWorld,
    yMax: domain.yMax + dyWorld,
  };
}

export function fmtNum(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 1e-9) return '0';
  if (Math.abs(value) >= 1e4 || Math.abs(value) < 1e-3) return value.toExponential(2);
  return String(Number(value.toFixed(digits)));
}
