import { describe, expect, it } from 'vitest';
import { clampPanelWidth, PANEL_WIDTHS } from './panelWidths';

describe('ancho de los paneles laterales', () => {
  it.each([
    ['cabe', 'project', 350, 1440, 350],
    ['es muy angosto', 'project', 20, 1440, PANEL_WIDTHS.project.min],
    ['es muy ancho', 'project', 2000, 1920, PANEL_WIDTHS.project.max],
    ['taparía el lienzo en una ventana chica', 'inspector', 600, 1100, 440],
    ['trae decimales', 'inspector', 410.6, 1440, 411],
  ] as const)('si %s, queda en su sitio', (_, panel, asked, windowWidth, expected) => {
    expect(clampPanelWidth(panel, asked, windowWidth)).toBe(expected);
  });

  it('en la ventana más angosta con columnas (1024), los dos caben con su ancho inicial', () => {
    for (const panel of ['project', 'inspector'] as const) expect(clampPanelWidth(panel, PANEL_WIDTHS[panel].initial, 1024)).toBe(PANEL_WIDTHS[panel].initial);
  });
});
