import { expect, test, type Page } from '@playwright/test';

/** Abre la app en un diagrama de actividades en blanco, sin el tutorial encima. */
async function openBlankActivity(page: Page) {
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/');
  const gallery = page.getByRole('dialog', { name: 'Nuevo o abrir' });
  await gallery.getByRole('button', { name: 'Actividades', exact: true }).click();
  await expect(gallery).toBeHidden();
}

const nodes = (page: Page) => page.locator('.react-flow__node');

test('crear un diagrama y agregar una figura desde el menú del lienzo', async ({ page }) => {
  await openBlankActivity(page);
  await expect(nodes(page)).toHaveCount(0);

  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 400, y: 300 } });
  await page.keyboard.press('Enter');

  await expect(nodes(page)).toHaveCount(1);
});

test('el inspector se ordena por alcance', async ({ page }) => {
  await openBlankActivity(page);
  const tabs = page.getByRole('tablist', { name: 'Inspector del diagrama' }).getByRole('tab');
  await expect(tabs).toHaveText(['Elemento', 'Problemas', 'Probar', 'Vínculos']);

  await page.getByRole('tab', { name: 'Probar' }).click();
  await expect(page.getByRole('tablist', { name: 'Cómo probar el diagrama' }).getByRole('tab', { selected: true })).toHaveText('Recorrido');
});

test('la hoja de atajos se abre con ? y se cierra con Escape', async ({ page }) => {
  await openBlankActivity(page);
  await page.locator('.react-flow__pane').click();
  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Atajos de teclado' });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('las pantallas del proyecto tienen dirección y Atrás las cierra', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/');
  await page.getByRole('dialog', { name: 'Nuevo o abrir' }).getByRole('button', { name: /Proyecto de ejemplo/ }).click();

  await page.getByRole('button', { name: 'Proyecto', exact: true }).click();
  await page.getByRole('menuitem', { name: /^Requisitos/ }).click();
  await expect(page).toHaveURL(/#\/requisitos$/);
  const requirements = page.getByRole('dialog').filter({ hasText: 'Requisitos' }).first();
  await expect(requirements).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/$|\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/#/mapa');
  await expect(page.getByRole('dialog').first()).toBeVisible();
});

test('exportar un diagrama a JSON e importarlo de vuelta', async ({ page }, testInfo) => {
  await openBlankActivity(page);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 400, y: 300 } });
  await page.keyboard.press('Enter');
  await expect(nodes(page)).toHaveCount(1);

  await page.getByRole('button', { name: 'Archivo' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Diagrama \(\.json\)/ }).click()]);
  const file = testInfo.outputPath('diagrama.json');
  await download.saveAs(file);

  await page.getByRole('button', { name: 'Archivo' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Importar/ }).click()]);
  await chooser.setFiles(file);

  await expect(page.getByRole('status').filter({ hasText: /import/i })).toBeVisible();
  await expect(nodes(page)).toHaveCount(1);
});
