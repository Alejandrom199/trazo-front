import { describe, expect, it } from 'vitest';
import { colorChannels, inkOn, parseColor, toHex, withAlpha } from './color';

describe('parseColor', () => {
  it.each([
    ['#7C3AED', '#7c3aed'],
    ['7c3aed', '#7c3aed'],
    ['#f80', '#ff8800'],
    ['#f808', '#ff880088'],
    [' rgb(1, 2, 3) ', 'rgb(1, 2, 3)'],
    ['rgba(124,58,237,.5)', 'rgba(124, 58, 237, 0.5)'],
    ['rgb(1 2 3 / 50%)', 'rgba(1, 2, 3, 0.5)'],
  ])('Dado %s, Entonces %s', (text, color) => {
    expect(parseColor(text)).toBe(color);
  });

  it.each(['', 'morado', '#12', '#12345', 'rgb(256, 0, 0)', 'rgba(0, 0, 0, 2)', 'url(#x)', 'red;background:url(x)', 7, null])('Dado %s, Entonces no es un color', (text) => {
    expect(parseColor(text)).toBeNull();
  });
});

it('el selector del navegador recibe el color sin transparencia', () => {
  expect(toHex('rgba(124, 58, 237, 0.5)')).toBe('#7c3aed');
  expect(toHex('#7c3aed80')).toBe('#7c3aed');
});

it('el texto se lee sobre el relleno: claro sobre oscuro, oscuro sobre claro, y el del tema si casi no hay relleno', () => {
  expect(inkOn('#112233')).toBe('#ffffff');
  expect(inkOn('#ffee88')).toBe('#18181b');
  expect(inkOn('rgba(0, 0, 0, 0.2)')).toBeNull();
});

it('cambia y lee el canal A (opacidad) de RGBA', () => {
  expect(colorChannels('rgba(124, 58, 237, 0.45)')).toEqual({ red: 124, green: 58, blue: 237, alpha: 0.45 });
  expect(withAlpha('#7c3aed', 0.5)).toBe('rgba(124, 58, 237, 0.5)');
  expect(withAlpha('rgba(124, 58, 237, 0.2)', 1)).toBe('#7c3aed');
  expect(withAlpha('#7c3aed', -0.2)).toBe('rgba(124, 58, 237, 0)');
});
