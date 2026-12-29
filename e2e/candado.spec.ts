import { expect, test, type Locator, type Page } from '@playwright/test';
import { boxOf, centerOf, drag, exportImage, openScratch, place } from './helpers';

/** Flechas bloqueadas: por su propio candado o porque están bloqueadas las dos figuras que unen. */

const label = (page: Page) => page.locator('.trazo-edge-label');

/** Dos rectángulos unidos por una flecha que dice «paga»; al terminar, la flecha queda elegida. */
async function drawLabeledArrow(page: Page) {
  await openScratch(page);
  const source = await place(page, 'Formas', 'Rectángulo', { x: -260, y: 0 });
  const target = await place(page, 'Formas', 'Rectángulo', { x: 200, y: 0 });
  const from = await boxOf(source);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await drag(page, { x: from.x + from.width, y: from.y + from.height / 2 }, await centerOf(target));
  const line = await centerOf(page.locator('.react-flow__edge-path'));
  await page.mouse.dblclick(line.x, line.y);
  await page.getByRole('menuitem', { name: 'Escribir texto' }).click();
  await label(page).getByRole('textbox').fill('paga');
  await page.keyboard.press('Enter');
  await expect(label(page)).toHaveText('paga');
  return { source, target };
}

/** Intenta arrastrar el texto de la flecha y devuelve cuánto se movió. */
async function dragLabel(page: Page, by: number): Promise<number> {
  const before = await centerOf(label(page));
  await drag(page, before, { x: before.x, y: before.y + by });
  return Math.round((await centerOf(label(page))).y - before.y);
}

async function pick(page: Page, node: Locator, modifiers: 'Shift'[] = []) {
  const box = await boxOf(node);
  await node.click({ position: { x: box.width / 2, y: 14 }, modifiers });
}

test('con candado, ni el texto ni la flecha se mueven o se borran, y al quitarlo vuelven a moverse', async ({ page }) => {
  await drawLabeledArrow(page);
  expect(await dragLabel(page, 50)).toBe(50);

  await page.getByRole('switch', { name: 'Bloquear flecha' }).click();
  await expect(page.locator('[data-edge-lock]')).toBeVisible();
  expect(await dragLabel(page, 50)).toBe(0);
  const path = page.locator('.react-flow__edge-path');
  const route = await path.getAttribute('d');
  const line = await boxOf(path);
  await drag(page, { x: line.x + 40, y: line.y }, { x: line.x + 40, y: line.y + 80 });
  expect(await path.getAttribute('d')).toBe(route);
  await page.keyboard.press('Delete');
  await expect(path).toHaveCount(1);

  // Escribir sí se puede: el candado cuida el sitio, no lo que dice.
  await label(page).dblclick();
  await page.getByRole('menuitem', { name: 'Escribir texto' }).click();
  await label(page).getByRole('textbox').fill('cobra');
  await page.keyboard.press('Enter');
  await expect(label(page)).toHaveText('cobra');

  await page.getByRole('switch', { name: 'Desbloquear flecha' }).click();
  expect(await dragLabel(page, 50)).toBe(50);
});

test('al bloquear un grupo, el texto de la flecha que une sus figuras queda fijo', async ({ page }) => {
  const { source, target } = await drawLabeledArrow(page);
  await page.keyboard.press('Escape');
  await pick(page, source);
  await pick(page, target, ['Shift']);
  await page.keyboard.press('Control+g');
  await page.keyboard.press('Enter');
  expect(await dragLabel(page, 50)).toBe(50);

  await pick(page, source);
  await page.getByRole('switch', { name: 'Bloquear 2 nodos' }).click();
  expect(await dragLabel(page, 50)).toBe(0);

  await page.getByRole('switch', { name: 'Desbloquear 2 nodos' }).click();
  expect(await dragLabel(page, 50)).toBe(50);
});

test('ocultar candados esconde los iconos sin desbloquear figuras ni flechas', async ({ page }) => {
  const { source } = await drawLabeledArrow(page);
  await page.getByRole('switch', { name: 'Bloquear flecha' }).click();
  await pick(page, source);
  await page.getByRole('switch', { name: 'Bloquear elemento' }).click();

  await expect(page.locator('[data-edge-lock]')).toHaveCount(1);
  await expect(page.locator('[data-node-lock]')).toHaveCount(1);

  await page.getByRole('button', { name: /Vista/ }).click();
  await page.getByRole('switch', { name: /Ocultar candados/ }).click();
  // Cerrar el menú «Vista» antes de arrastrar (el menú flota sobre el centro del lienzo).
  await page.getByRole('button', { name: /Vista/ }).click();

  await expect(page.locator('[data-edge-lock]')).toHaveCount(0);
  await expect(page.locator('[data-node-lock]')).toHaveCount(0);
  // Sigue bloqueada: el texto no se mueve.
  expect(await dragLabel(page, 50)).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('trazo.showLocks'))).toBe('false');

  // Al volver a mostrarlos reaparecen.
  await page.getByRole('button', { name: /Vista/ }).click();
  await page.getByRole('switch', { name: /Ocultar candados/ }).click();
  await expect(page.locator('[data-edge-lock]')).toHaveCount(1);
  await expect(page.locator('[data-node-lock]')).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('trazo.showLocks'))).toBe('true');

  // La preferencia se recuerda al recargar.
  await page.getByRole('switch', { name: /Ocultar candados/ }).click();
  await page.reload();
  await openScratch(page);
  await page.getByRole('button', { name: /Vista/ }).click();
  await expect(page.getByRole('switch', { name: /Ocultar candados/ })).toHaveAttribute('aria-checked', 'true');
});

test('el fondo de un SVG cubre toda la imagen', async ({ page }) => {
  await openScratch(page);
  await place(page, 'Formas', 'Rectángulo', { x: 200, y: 120 });
  const svg = (await exportImage(page, 'SVG')).toString();
  // Como primera pieza y sin moverse con el diagrama.
  expect(svg).toMatch(/^<svg[^>]*><rect width="100%" height="100%" fill="[^"]+"\/><foreignObject/);
});

test('la barra de formato se ve entera aunque la figura esté en un borde del lienzo', async ({ page }) => {
  await openScratch(page);
  const node = await place(page, 'Formas', 'Rectángulo', { x: -260, y: 60 });
  const canvas = await boxOf(page.locator('.react-flow'));
  const palette = await boxOf(page.locator('[data-canvas-panel]'));
  const bar = page.getByRole('toolbar', { name: 'Formato del texto' });
  const write = async () => {
    await node.dblclick();
    await expect(bar).toBeVisible();
    // Entra creciendo: se mide cuando ya está quieta.
    await bar.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    return boxOf(bar);
  };

  const left = await write();
  const isBesidePalette = left.y < palette.y + palette.height;
  expect(left.x).toBeGreaterThanOrEqual(isBesidePalette ? palette.x + palette.width : canvas.x);
  await page.keyboard.press('Escape');

  const from = await boxOf(node);
  await drag(page, { x: from.x + from.width / 2, y: from.y + 14 }, { x: canvas.x + canvas.width - from.width / 2 - 10, y: from.y + 14 });
  const right = await write();
  expect(right.x + right.width).toBeLessThanOrEqual(canvas.x + canvas.width);
});
