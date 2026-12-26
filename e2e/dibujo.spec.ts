import { expect, test, type Page } from '@playwright/test';
import { boxOf, centerOf, drag, exportImage, nodes, openScratch, palette, place, type Point } from './helpers';

/** Dibuja con el ratón pasando por esos puntos, sin soltar. */
async function draw(page: Page, points: Point[]) {
  await page.mouse.move(points[0]!.x, points[0]!.y);
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(point.x, point.y, { steps: 6 });
  await page.mouse.up();
}

const options = (page: Page) => page.getByRole('group', { name: 'Opciones de dibujo' });
const tool = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('la pluma y el marcador dibujan a mano alzada, y el trazo se mueve, se deshace y se exporta', async ({ page }) => {
  await openScratch(page);
  const figure = await place(page, 'Formas', 'Rectángulo', { x: 120, y: 60 });
  const box = await boxOf(figure);
  await page.keyboard.press('Escape');

  // Un cuadro alrededor de la figura, y encima de ella una raya de marcador.
  await page.keyboard.press('p');
  await expect(tool(page, 'Pluma')).toHaveAttribute('aria-pressed', 'true');
  const [left, top, right, bottom] = [box.x - 30, box.y - 30, box.x + box.width + 30, box.y + box.height + 30];
  await draw(page, [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }, { x: left, y: top }]);
  await expect(nodes(page)).toHaveCount(2);
  await options(page).getByRole('radio', { name: 'Marcador' }).click();
  await options(page).getByRole('radio', { name: 'Verde' }).click();
  await draw(page, [{ x: left, y: bottom + 60 }, { x: right, y: bottom + 60 }]);
  await expect(nodes(page)).toHaveCount(3);

  const ink = await boxOf(nodes(page).nth(1));
  expect(Math.abs(ink.x - left)).toBeLessThan(4);
  expect(Math.abs(ink.width - (right - left))).toBeLessThan(8);

  const svg = (await exportImage(page, 'SVG')).toString();
  expect(svg.match(/<path[^>]* d="M[^"]*Q/g)?.length).toBeGreaterThanOrEqual(2);
  await page.keyboard.press('Escape');

  // Lo que el trazo rodea se sigue eligiendo; el trazo se toma por su tinta.
  await page.keyboard.press('v');
  await expect(options(page)).toBeHidden();
  const center = await centerOf(figure);
  await page.mouse.click(center.x, center.y);
  await expect(figure).toHaveClass(/selected/);
  await drag(page, { x: left, y: (top + bottom) / 2 }, { x: left - 50, y: (top + bottom) / 2 });
  expect((await boxOf(nodes(page).nth(1))).x).toBeLessThan(ink.x - 30);
  expect((await boxOf(figure)).x).toBeCloseTo(box.x, 0);

  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect(nodes(page)).toHaveCount(2);
});

test('elegir «Trazo a mano» en la paleta toma la pluma, y en el celular sus opciones caben', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openScratch(page);
  await palette(page).getByRole('button', { name: 'Anotación', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Trazo a mano al lienzo' }).click();
  await expect(nodes(page)).toHaveCount(0);
  await expect(options(page)).toBeVisible();
  for (const choice of await options(page).getByRole('radio').all()) {
    const { x, width } = await boxOf(choice);
    expect(x >= 0 && x + width <= 360).toBe(true);
  }
});
