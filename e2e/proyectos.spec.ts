import { devices, expect, test, type Page } from '@playwright/test';
import { openWelcome } from './helpers';

/** Llevar un proyecto a otro navegador y quitarle diagramas. */

const manager = (page: Page) => page.getByRole('dialog', { name: 'Proyectos' });
const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Diagramas del proyecto' });
const listed = (page: Page) => sidebar(page).locator('[data-project-diagram]');

/** Crea el proyecto de ejemplo desde el gestor y lo deja abierto. */
async function openSample(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Un proyecto Varios/ }).click();
  await manager(page).getByText('Desde el ejemplo').click();
  await manager(page).getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(manager(page)).toBeHidden();
}

async function chooseFile(page: Page, file: Parameters<import('@playwright/test').FileChooser['setFiles']>[0]) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), manager(page).getByRole('button', { name: 'Importar proyecto' }).click()]);
  await chooser.setFiles(file);
}

test('un proyecto exportado se importa en otro navegador desde Proyectos', async ({ page, browser }, testInfo) => {
  await openSample(page);
  await page.getByRole('button', { name: 'Proyecto', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Exportar proyecto/ }).click()]);
  const file = testInfo.outputPath('biblioteca.trazo-project');
  await download.saveAs(file);

  const other = await (await browser.newContext()).newPage();
  const welcome = await openWelcome(other);
  await welcome.getByRole('button', { name: /Un proyecto Varios/ }).click();

  // Un archivo que no sirve explica por qué, sin cerrar el gestor.
  await chooseFile(other, { name: 'otra-cosa.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
  await expect(manager(other).getByRole('alert')).toContainText('No se pudo importar «otra-cosa.json»');

  await chooseFile(other, file);
  await expect(manager(other)).toBeHidden();
  await expect(other.getByRole('status').filter({ hasText: 'Se importó el proyecto «Biblioteca Digital» con 8 diagramas.' })).toBeVisible();
  await expect(listed(other)).toHaveCount(8);
  await other.reload({ waitUntil: 'domcontentloaded' });
  await other.getByRole('dialog', { name: '¿Qué quieres crear?' }).getByRole('button', { name: /Continuar con/ }).click();
  await expect(listed(other)).toHaveCount(8);
  await other.context().close();
});

test('un diagrama se quita del proyecto con confirmación y sigue guardado', async ({ page }) => {
  await openSample(page);
  await expect(listed(page)).toHaveCount(8);
  const item = sidebar(page).getByRole('listitem').filter({ has: page.locator('[data-project-diagram]') }).first();
  const name = (await item.locator('[data-project-diagram] span span').first().innerText()).trim();

  await item.hover();
  await item.getByRole('button', { name: `Quitar «${name}» del proyecto` }).click();
  const question = page.getByRole('alertdialog', { name: `Quitar «${name}»` });
  await expect(question).toContainText('Sigue guardado');
  await question.getByRole('button', { name: 'Cancelar' }).click();
  await expect(listed(page)).toHaveCount(8);

  await item.hover();
  await item.getByRole('button', { name: `Quitar «${name}» del proyecto` }).click();
  await question.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(listed(page)).toHaveCount(7);

  // También desde el gestor, aunque el proyecto esté cerrado.
  await page.getByRole('button', { name: 'Proyecto', exact: true }).click();
  await page.getByRole('menuitem', { name: /Proyectos…/ }).click();
  await manager(page).getByRole('button', { name: 'Cerrar proyecto' }).click();
  await manager(page).getByRole('button', { name: /^Quitar «/ }).first().click();
  await manager(page).getByRole('alertdialog').getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(manager(page).getByRole('button', { name: /^Quitar «/ })).toHaveCount(6);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Archivo' }).click();
  await page.getByRole('menuitem', { name: /Nuevo o abrir/ }).click();
  await expect(page.getByRole('dialog', { name: 'Nuevo o abrir' }).getByText(name, { exact: true }).first()).toBeVisible();
});

test('en el celular el botón de quitar un diagrama se ve sin pasar el ratón', async ({ browser }) => {
  const { defaultBrowserType: _browser, ...phone } = devices['Pixel 7'];
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  await openSample(page);
  const button = sidebar(page).getByRole('button', { name: /^Quitar «/ }).first();
  await expect(button).toHaveCSS('opacity', '1');
  await button.tap();
  await sidebar(page).getByRole('alertdialog').getByRole('button', { name: 'Quitar', exact: true }).tap();
  await expect(listed(page)).toHaveCount(7);
  await context.close();
});
