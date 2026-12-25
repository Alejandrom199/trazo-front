import { expect, test, type Locator, type Page } from '@playwright/test';
import { boxOf, drag, exportImage, nodes, openScratch, place } from './helpers';

/** Grupos de figuras hechos a mano: agrupar, ponerles nombre, moverlos, duplicarlos y deshacerlos. */

const CODE = /G-[2-9A-Z]{4}/;
const selected = (page: Page) => page.locator('.react-flow__node.selected');
const groupMark = (page: Page) => page.locator('[data-group-mark]');

/** Hace clic en la figura cerca de su borde de arriba, lejos de su texto. */
async function pick(page: Page, node: Locator, modifiers: 'Shift'[] = []) {
  const box = await boxOf(node);
  await node.click({ position: { x: box.width / 2, y: 14 }, modifiers });
}

/** Dos rectángulos agrupados como «Pagos» y un tercero suelto; al terminar no hay nada elegido. */
async function drawGroup(page: Page) {
  await openScratch(page);
  const a = await place(page, 'Formas', 'Rectángulo', { x: -260, y: -120 });
  const b = await place(page, 'Formas', 'Rectángulo', { x: 40, y: -120 });
  const loose = await place(page, 'Formas', 'Rectángulo', { x: 40, y: 140 });
  await pick(page, a);
  await pick(page, b, ['Shift']);
  await page.keyboard.press('Control+g');
  // El nombre queda listo para escribirse, sin buscar el campo.
  await expect(page.getByRole('textbox', { name: 'Nombre del grupo' })).toBeFocused();
  await page.keyboard.type('Pagos');
  await page.keyboard.press('Enter');
  await expect(groupMark(page)).toHaveText(/^Pagos/);
  await clearSelection(page);
  return { a, b, loose };
}

async function clearSelection(page: Page) {
  const pane = await boxOf(page.locator('.react-flow__pane'));
  await page.mouse.click(pane.x + 60, pane.y + pane.height - 140);
  await expect(selected(page)).toHaveCount(0);
}

test('un grupo lleva nombre y código, se mueve entero y el segundo clic toma una sola figura', async ({ page }) => {
  const { a, b, loose } = await drawGroup(page);
  const before = { a: await boxOf(a), b: await boxOf(b), loose: await boxOf(loose) };

  // Arrastrar una figura sin haberla elegido antes ya se lleva a la otra.
  const grip = { x: before.a.x + before.a.width / 2, y: before.a.y + 14 };
  await drag(page, grip, { x: grip.x - 40, y: grip.y + 60 });
  const after = { a: await boxOf(a), b: await boxOf(b), loose: await boxOf(loose) };
  expect(after.a.y - before.a.y).toBeGreaterThan(40);
  expect(after.b.x - before.b.x).toBeCloseTo(after.a.x - before.a.x, 0);
  expect(after.b.y - before.b.y).toBeCloseTo(after.a.y - before.a.y, 0);
  expect(after.loose).toEqual(before.loose);

  await clearSelection(page);
  await pick(page, a);
  await expect(selected(page)).toHaveCount(2);
  await expect(groupMark(page)).toHaveText(CODE);
  await pick(page, a);
  await expect(selected(page)).toHaveCount(1);

  // Desde las propiedades de esa figura se vuelve al grupo, y desagrupar las separa.
  await page.getByTitle('Seleccionar el grupo entero').click();
  await expect(selected(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Desagrupar' }).click();
  await expect(groupMark(page)).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(groupMark(page)).toHaveText(/^Pagos/);
});

test('un recuadro que toca un grupo lo toma entero, y duplicarlo da otro grupo con su propio código', async ({ page }) => {
  const { a } = await drawGroup(page);
  const box = await boxOf(a);
  await drag(page, { x: box.x - 20, y: box.y - 20 }, { x: box.x + box.width + 20, y: box.y + box.height + 20 });
  await expect(selected(page)).toHaveCount(2);

  await page.keyboard.press('Control+d');
  await expect(nodes(page)).toHaveCount(5);
  await page.getByRole('button', { name: 'Capas' }).click();
  const groups = page.getByRole('list', { name: 'Grupos' }).getByRole('button');
  await expect(groups).toHaveText([/^Pagos/, /^Pagos/]);
  const codes = await groups.evaluateAll((items) => items.map((item) => item.querySelector('code')!.textContent));
  expect(new Set(codes).size).toBe(2);

  // El recuadro del grupo es de edición: no sale en la imagen.
  await groups.first().click();
  await expect(groupMark(page)).toHaveCount(1);
  expect((await exportImage(page, 'SVG')).toString('utf8')).not.toMatch(new RegExp(codes[0]!));

  // Ctrl+K encuentra un grupo por su código.
  await page.keyboard.press('Control+k');
  await page.keyboard.type(codes[1]!);
  await page.keyboard.press('Enter');
  await expect(groupMark(page)).toHaveText(new RegExp(codes[1]!));
});
