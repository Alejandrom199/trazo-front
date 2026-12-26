import { expect, test, type Locator, type Page } from '@playwright/test';
import { boxOf, centerOf, drag, openGallery } from './helpers';

/** El ancho de las dos columnas del editor se cambia arrastrando su borde con el lienzo. */

const project = (page: Page) => page.getByRole('complementary', { name: 'Diagramas del proyecto' });
const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' });
const projectEdge = (page: Page) => page.getByRole('separator', { name: 'Ancho del proyecto' });
const inspectorEdge = (page: Page) => page.getByRole('separator', { name: 'Ancho del inspector' });

const widthOf = async (panel: Locator) => Math.round((await boxOf(panel)).width);
/** Espera a que se dibuje: soltar el ratón no garantiza que el último tramo ya esté en pantalla. */
const expectWidth = (panel: Locator, width: number) => expect.poll(() => widthOf(panel)).toBe(width);

async function dragEdge(page: Page, edge: Locator, by: number) {
  const from = await centerOf(edge);
  await drag(page, from, { x: from.x + by, y: from.y });
}

async function openSample(page: Page) {
  const gallery = await openGallery(page);
  await gallery.getByRole('button', { name: /Proyecto de ejemplo/ }).click();
  await expect(gallery).toBeHidden();
}

test('el borde de los paneles se arrastra, su ancho se recuerda y el doble clic lo devuelve', async ({ page }) => {
  await openSample(page);
  await expect(projectEdge(page)).toHaveCSS('cursor', 'ew-resize');
  const canvas = page.getByRole('main');
  const before = await widthOf(canvas);
  await dragEdge(page, projectEdge(page), 90);
  await dragEdge(page, inspectorEdge(page), -60);
  await expectWidth(project(page), 370);
  await expectWidth(inspector(page), 460);
  // El lienzo cede lo que ganan los paneles: nada queda tapado.
  await expectWidth(canvas, before - 150);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Continuar con/ }).click();
  await expectWidth(project(page), 370);
  await expectWidth(inspector(page), 460);

  await projectEdge(page).dblclick();
  await inspectorEdge(page).dblclick();
  await expectWidth(project(page), 280);
  await expectWidth(inspector(page), 400);
});

test('un panel no se puede cerrar ni tapar el lienzo al arrastrarlo, y también se ajusta con las flechas', async ({ page }) => {
  await openSample(page);
  await dragEdge(page, projectEdge(page), -260);
  await expectWidth(project(page), 200);
  await dragEdge(page, projectEdge(page), 900);
  await expectWidth(project(page), 480);
  await projectEdge(page).press('ArrowLeft');
  await expectWidth(project(page), 464);
  await inspectorEdge(page).press('ArrowLeft');
  await expectWidth(inspector(page), 416);
  // Con la ventana más angosta, los dos siguen dejando lienzo entre medio.
  await page.setViewportSize({ width: 1024, height: 800 });
  expect(await widthOf(page.getByRole('main'))).toBeGreaterThan(200);
  // En pantallas chicas los paneles se abren encima: no hay borde que arrastrar.
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(projectEdge(page)).toBeHidden();
  await expect(inspectorEdge(page)).toHaveCount(0);
});
