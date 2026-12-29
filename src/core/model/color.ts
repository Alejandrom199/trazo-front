/** Colores que el usuario escribe a mano, en hexadecimal o rgb/rgba. */

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
const RGB = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*(?:[,/]\s*(\d*\.?\d+)(%?)\s*)?\)$/;

/** El color normalizado (#rrggbb, rgb(…) o rgba(…)), o null si no se entiende. Lo que devuelve es seguro de usar como CSS. */
export function parseColor(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const value = text.trim().toLowerCase();
  const hex = HEX.exec(value)?.[1];
  // Los cortos se expanden: #f80 → #ff8800.
  if (hex) return `#${hex.length <= 4 ? [...hex].map((digit) => digit + digit).join('') : hex}`;

  const rgb = RGB.exec(value);
  if (!rgb) return null;
  const channels = rgb.slice(1, 4).map(Number);
  if (channels.some((channel) => channel > 255)) return null;
  if (rgb[4] === undefined) return `rgb(${channels.join(', ')})`;
  const alpha = Number(rgb[4]) / (rgb[5] ? 100 : 1);
  return alpha > 1 ? null : `rgba(${channels.join(', ')}, ${alpha})`;
}

export interface ColorChannels {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

export function colorChannels(color: string): ColorChannels {
  if (color.startsWith('#')) {
    const at = (index: number) => parseInt(color.slice(1 + index * 2, 3 + index * 2), 16);
    return { red: at(0), green: at(1), blue: at(2), alpha: color.length === 9 ? at(3) / 255 : 1 };
  }
  const [red = 0, green = 0, blue = 0, alpha = 1] = (color.match(/\d*\.?\d+/g) ?? []).map(Number);
  return { red, green, blue, alpha };
}

/** El mismo color sin transparencia, como lo pide el selector de color del navegador (#rrggbb). */
export function toHex(color: string): string {
  const { red, green, blue } = colorChannels(color);
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** El mismo color con otra opacidad (0..1): devuelve #rrggbb si es opaco o rgba(…) si tiene transparencia. */
export function withAlpha(color: string, alpha: number): string {
  const { red, green, blue } = colorChannels(color);
  const rounded = Math.round(Math.min(1, Math.max(0, alpha)) * 100) / 100;
  if (rounded >= 1) return toHex(color);
  return `rgba(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)}, ${rounded})`;
}

const DARK_INK = '#18181b';
const LIGHT_INK = '#ffffff';
/** Con menos opacidad se ve sobre todo el fondo: el texto sigue al tema. */
const OPAQUE_ENOUGH = 0.5;

/** Color de texto que se lee sobre ese fondo, o null si es casi transparente. */
export function inkOn(color: string): string | null {
  const { red, green, blue, alpha } = colorChannels(color);
  if (alpha < OPAQUE_ENOUGH) return null;
  // Luminancia relativa de WCAG; 0,179 es donde el blanco y el negro contrastan igual.
  const linear = (channel: number) => {
    const unit = channel / 255;
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue) > 0.179 ? DARK_INK : LIGHT_INK;
}
