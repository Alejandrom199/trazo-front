import { expect, test } from '@playwright/test';
import { addTool, nodes, openScratch } from './helpers';

test('los textos permiten tabulaciones y los colores ajustan el canal A (opacidad)', async ({ page }) => {
  await openScratch(page);
  await addTool(page, 'Formas', 'Rectángulo');
  const rect = nodes(page).first();
  await expect(rect).toBeVisible();

  const inspector = page.getByRole('complementary', { name: 'Inspector' });

  // Tabulación en el editor de texto enriquecido en el lienzo.
  await rect.dblclick();
  const editor = rect.getByRole('textbox');
  await expect(editor).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.type('Sangrado');
  await page.keyboard.press('Control+Enter');
  await expect(rect).toContainText('\tSangrado');

  // Shift+Tab quita la tabulación anterior.
  await rect.dblclick();
  await expect(editor).toBeVisible();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Control+Enter');
  const afterUnindent = await rect.locator('.trazo-node-body').textContent();
  expect(afterUnindent).toBe('Sangrado');

  // Tabulación en el cuadro de texto multilínea del inspector.
  const inspectorText = inspector.getByRole('textbox', { name: 'Texto', exact: true });
  await inspectorText.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Tab');
  await inspectorText.blur();
  await expect(rect).toContainText('\tSangrado');

  // Canal A (opacidad) en la paleta: parte de un color normal (Azul) y genera rgba(...) con alfa < 1.
  await inspector.getByRole('radiogroup', { name: 'Relleno' }).getByRole('radio', { name: 'Azul' }).click();
  const alphaSlider = inspector.getByRole('slider', { name: 'Opacidad (A): relleno' });
  await expect(alphaSlider).toBeVisible();
  await alphaSlider.fill('50');
  const hexInput = inspector.getByLabel('Relleno en hex o rgba');
  await expect(hexInput).toHaveValue(/^rgba\(\d+, \d+, \d+, 0\.5\)$/);

  // También está disponible en borde y color del texto.
  await expect(inspector.getByRole('slider', { name: 'Opacidad (A): borde' })).toBeVisible();
  await expect(inspector.getByRole('slider', { name: 'Opacidad (A): color del texto' })).toBeVisible();
});
