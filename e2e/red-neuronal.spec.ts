import { expect, test, type Page } from '@playwright/test';
import { boxOf, centerOf, drag, nodes, openGallery, place } from './helpers';

/** Red neuronal: las formas se calculan mientras se arma, y el recorrido muestra la ida, la vuelta y la corrección. */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const readings = (page: Page) => page.getByRole('region', { name: 'Datos del paso' });

test('cada capa muestra la forma de lo que sale y avisa si deja de encajar', async ({ page }) => {
  const gallery = await openGallery(page);
  await gallery.getByRole('button', { name: 'Red neuronal (deep learning)', exact: true }).click();
  await expect(gallery).toBeHidden();
  const input = await place(page, 'Entrada y salida', 'Entrada', { x: -260, y: 0 });
  const conv = await place(page, 'Capas de la red', 'Convolución', { x: 200, y: 0 });
  await expect(conv).not.toContainText('26 × 26');

  const from = await boxOf(input);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await drag(page, { x: from.x + from.width, y: from.y + from.height / 2 }, await centerOf(conv));
  await expect(conv).toContainText('26 × 26 × 32');

  await conv.click();
  await page.getByLabel('Filtros').fill('8');
  await page.keyboard.press('Enter');
  await expect(conv).toContainText('26 × 26 × 8');
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('Parámetros80');

  await input.click();
  await page.getByLabel(/^Forma del dato/).fill('784');
  await page.keyboard.press('Enter');
  await expect(conv).toContainText('No encaja');
  await page.getByRole('tab', { name: 'Problemas' }).click();
  await expect(page.getByText(/La convolución trabaja sobre una imagen/).first()).toBeVisible();
});

test('el recorrido entrena la red: ida, vuelta por las mismas capas y corrección de los pesos', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: /^Ejemplos/ }).click();
  const examples = page.getByRole('dialog', { name: 'Ejemplos' });
  await examples.getByRole('tab', { name: /^Red neuronal/ }).click();
  await examples.getByRole('button', { name: /Clasificar imágenes \(CNN\)/ }).click();
  await expect(examples).toBeHidden();
  await expect(nodes(page)).toHaveCount(10);

  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  await button(page, /^Entrenar la red/).click();
  await button(page, 'Siguiente').click();
  await expect(readings(page)).toContainText('de 28 × 28 × 1 a 26 × 26 × 32');
  await button(page, 'Hasta decidir').click();
  await expect(page.getByText(/^Vuelta por «Conv 1»/)).toBeVisible();
  await expect(page.getByText(/^Adam mueve un poco los 34.826 parámetros/)).toBeVisible();
  await button(page, /^Terminar el entrenamiento/).click();
  await expect(page.getByText('Recorrido terminado')).toBeVisible();

  // Usarla, sin entrenar, no mide el error.
  await button(page, 'Reiniciar').click();
  await button(page, /^Usar la red/).click();
  await button(page, 'Hasta decidir').click();
  await expect(page.getByText('La red termina en «Clase»: 10.')).toBeVisible();
  await expect(page.getByText(/^Vuelta por/)).toHaveCount(0);

  await page.getByRole('tab', { name: 'Escenarios' }).click();
  await expect(page.getByRole('heading', { name: /Caminos posibles/ })).toHaveText('Caminos posibles 3');
});
