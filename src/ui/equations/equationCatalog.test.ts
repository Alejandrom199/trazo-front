import { describe, expect, it } from 'vitest';
import { renderLatex } from '@/core/utils/latex';
import { EQUATION_GROUPS, previewLatex, SCRIPT_ITEMS } from './equationCatalog';

describe('catálogo del editor de ecuaciones', () => {
  it.each([...EQUATION_GROUPS, { title: 'Subíndices', items: SCRIPT_ITEMS }])('$title: cada botón es LaTeX válido y no se repite', ({ items }) => {
    for (const item of items) expect(() => renderLatex(previewLatex(item), { strict: true }), item.name).not.toThrow();
    expect(new Set(items.map((item) => item.latex)).size).toBe(items.length);
    expect(new Set(items.map((item) => item.name)).size).toBe(items.length);
  });

  it('un cuadrito vacío se dibuja como □, y se entiende lo que escribe el editor', () => {
    expect(renderLatex(String.raw`\frac{\placeholder{}}{2}`)).toContain('□');
    expect(() => renderLatex(String.raw`\int\exponentialE^{x}\,\differentialD x+\mleft(a\mright)`, { strict: true })).not.toThrow();
  });
});
