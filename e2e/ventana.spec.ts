import { expect, test } from '@playwright/test';
import { boxOf, nodes, openScratch, palette } from './helpers';

test('la ventana separa barra de título y pantalla con colores, textos y tres controles', async ({ page }) => {
  await openScratch(page);
  await palette(page).getByRole('button', { name: 'Formas', exact: true }).click();
  await palette(page).getByText('Más figuras', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Ventana al lienzo' }).click();

  const win = nodes(page).first();
  await expect(win).toBeVisible();
  // Cierra la edición automática del texto en el lienzo para probar también el Inspector.
  await page.keyboard.press('Escape');

  const inspector = page.getByRole('complementary', { name: 'Inspector' });
  const titleInput = inspector.getByLabel('Título de la ventana');
  const contentInput = inspector.getByRole('textbox', { name: 'Contenido de la pantalla' });
  await expect(titleInput).toHaveValue('Ventana');

  const barTitle = win.getByText('Ventana', { exact: true });
  await expect(barTitle).toBeVisible();

  // Tres controles circulares dentro de la barra.
  const shell = win.locator('.trazo-node-body > div');
  const bar = shell.locator('> div').first();
  const body = shell.locator('> div').nth(1);
  const dots = bar.locator('span.rounded-full');
  await expect(dots).toHaveCount(3);

  // El color de fondo de la barra y el de la pantalla interior son distintos por defecto.
  const defaultBarBg = await bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  const defaultBodyBg = await body.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(defaultBarBg).not.toBe(defaultBodyBg);

  // El contenido de la pantalla queda debajo de la barra incluso alineado arriba a la izquierda.
  await contentInput.fill('Hola pantalla');
  await contentInput.blur();
  await inspector.getByRole('combobox', { name: 'Alineación', exact: true }).selectOption('left');
  await inspector.getByRole('combobox', { name: 'Alineación vertical' }).selectOption('top');

  const bodyText = body.getByText('Hola pantalla', { exact: true });
  await expect(bodyText).toBeVisible();
  const barBox = await boxOf(bar);
  const bodyTextBox = await boxOf(bodyText);
  const dotsBox = await boxOf(dots.first());
  expect(bodyTextBox.y).toBeGreaterThanOrEqual(barBox.y + barBox.height - 1);
  expect(dotsBox.y + dotsBox.height).toBeLessThanOrEqual(barBox.y + barBox.height + 1);

  // Editar título y colores de la barra no altera el texto ni colores del interior.
  await titleInput.fill('Inicio de sesión');
  await titleInput.press('Enter');
  await expect(win.getByText('Inicio de sesión', { exact: true })).toBeVisible();
  await expect(bodyText).toHaveText('Hola pantalla');

  const barFillGroup = inspector.getByRole('radiogroup', { name: 'Relleno de la barra' });
  const bodyFillGroup = inspector.getByRole('radiogroup', { name: 'Relleno', exact: true });
  const titleColorGroup = inspector.getByRole('radiogroup', { name: 'Color del título' });
  const bodyColorGroup = inspector.getByRole('radiogroup', { name: 'Color del texto' });

  await barFillGroup.getByRole('radio', { name: 'Azul' }).click();
  await bodyFillGroup.getByRole('radio', { name: 'Amarillo' }).click();
  await titleColorGroup.getByRole('radio', { name: 'Rojo' }).click();
  await bodyColorGroup.getByRole('radio', { name: 'Verde' }).click();

  const barBg = await bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  const bodyBg = await body.evaluate((el) => getComputedStyle(el).backgroundColor);
  const barColor = await win.getByText('Inicio de sesión', { exact: true }).evaluate((el) => getComputedStyle(el).color);
  const contentColor = await bodyText.evaluate((el) => getComputedStyle(el).color);
  expect(barBg).not.toBe(bodyBg);
  expect(barColor).not.toBe(contentColor);

  // Al bajar la opacidad de la barra a 0%, el envoltorio exterior no pinta el fondo del cuerpo detrás de ella.
  const shellBg = await shell.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(shellBg).toBe('rgba(0, 0, 0, 0)');
  await inspector.getByRole('slider', { name: 'Opacidad (A): relleno de la barra' }).fill('0');
  const transparentBarBg = await bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(transparentBarBg).toMatch(/^rgba\(\d+, \d+, \d+, 0\)$/);

  // Al seleccionarla, los tres circulitos mantienen su propio color (no se vacían en aros de borde).
  const dotBg = await dots.first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(dotBg).not.toBe('rgba(0, 0, 0, 0)');
  expect(dotBg).not.toBe(barBg);
});
