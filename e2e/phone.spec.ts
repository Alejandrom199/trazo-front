import { expect, test, type Page } from '@playwright/test';

/** Pares de controles del encabezado que se pisan, y los que se salen de la pantalla. */
const headerProblems = (page: Page) =>
  page.locator('header').first().evaluate((header) => {
    const boxes = [...header.querySelectorAll('button, input, [role=status]')]
      .map((element) => ({ name: element.getAttribute('aria-label') ?? element.textContent ?? '', box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0);
    const overlaps = boxes.flatMap((a, index) =>
      boxes.slice(index + 1)
        .filter((b) => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1)
        .map((b) => `${a.name} / ${b.name}`));
    const outside = boxes.filter(({ box }) => box.left < 0 || box.right > window.innerWidth).map(({ name }) => `fuera: ${name}`);
    return [...overlaps, ...outside];
  });

test('el encabezado no se encima en ningún ancho, con lienzo rápido o con proyecto', async ({ page }) => {
  const widths = [320, 340, 360, 390, 430, 639, 640, 767, 768, 900, 1023, 1024, 1280];
  const check = async () => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 740 });
      expect(await headerProblems(page), `a ${width} px`).toEqual([]);
    }
  };
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Ir directo al lienzo/ }).click();
  await check();

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Elegir un tipo de diagrama/ }).click();
  await page.getByRole('button', { name: /Proyecto de ejemplo/ }).click();
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  await check();
});

test.describe('en un teléfono', () => {
  test.use({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });

  test('la barra de formato se ve entera y no tapa la figura que se escribe', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Ir directo al lienzo/ }).tap();
    const palette = page.getByRole('complementary', { name: 'Artefactos' });
    await palette.getByRole('button', { name: 'Formas', exact: true }).tap();
    await page.getByRole('button', { name: 'Agregar Rectángulo al lienzo' }).tap();

    const bar = page.getByRole('toolbar', { name: 'Formato del texto' });
    await expect(bar).toBeVisible();
    await expect(palette).toBeHidden();
    // Entera y sin nada encima: cada botón recibe el toque en su centro.
    const covered = await bar.getByRole('button').evaluateAll((buttons) =>
      buttons.filter((button) => {
        const box = button.getBoundingClientRect();
        return !button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      }).map((button) => button.getAttribute('aria-label') ?? button.textContent));
    expect(covered).toEqual([]);
    const node = page.locator('.react-flow__node');
    const clearance = async () => (await node.boundingBox())!.y - ((await bar.boundingBox())!.y + (await bar.boundingBox())!.height);
    expect(await clearance()).toBeGreaterThan(0);

    // Usar la barra no abre el inspector encima de lo que se escribe.
    const inspector = page.getByRole('dialog', { name: 'Inspector' });
    await page.keyboard.type('hola');
    await bar.getByRole('button', { name: /^Negrita/ }).tap();
    await bar.getByRole('button', { name: 'Listo' }).tap();
    await expect(node).toContainText('hola');
    await expect(palette).toBeVisible();
    await page.waitForTimeout(500);
    await expect(inspector).toBeHidden();

    // Una figura pegada al borde de arriba baja lo justo para no quedar debajo de la barra.
    await page.keyboard.press('h');
    await page.mouse.move(330, 600);
    await page.mouse.down();
    await page.mouse.move(330, 330, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.press('v');
    await expect.poll(async () => (await node.boundingBox())!.y).toBeLessThan(160);
    const box = (await node.boundingBox())!;
    const tap = () => page.touchscreen.tap(box.x + 100, box.y + 40);
    await tap();
    await tap();
    await expect(bar).toBeVisible();
    await expect.poll(clearance).toBeGreaterThan(0);
    await expect(inspector).toBeHidden();

    // Un solo toque sí abre las propiedades.
    await bar.getByRole('button', { name: 'Listo' }).tap();
    await node.tap({ position: { x: 100, y: 40 } });
    await expect(inspector).toBeVisible();
  });

  test('el menú de figuras se ve entero en cualquier teléfono, con lienzo rápido o con proyecto', async ({ page }) => {
    const flyoutFits = async (where: string) => {
      for (const width of [320, 340, 362, 390, 430]) {
        await page.setViewportSize({ width, height: 740 });
        const palette = page.getByRole('complementary', { name: 'Artefactos' });
        if (!(await palette.isVisible())) await page.getByRole('button', { name: /Artefactos/ }).first().click();
        for (const category of ['Formas', 'Ecuaciones']) {
          await palette.getByRole('button', { name: category, exact: true }).click();
          const flyout = page.getByRole('group', { name: category, exact: true });
          const box = (await flyout.boundingBox())!;
          const toolbar = (await page.getByRole('button', { name: 'Cuadrícula' }).boundingBox())!;
          expect(box.x, `${where}, ${category} a ${width} px`).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, `${where}, ${category} a ${width} px`).toBeLessThanOrEqual(width);
          expect(box.y + box.height, `${where}, ${category} a ${width} px`).toBeLessThanOrEqual(toolbar.y);
          await flyout.getByRole('button', { name: 'Volver a las categorías' }).click();
          await expect(flyout).toHaveCount(0);
        }
      }
    };
    await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Ir directo al lienzo/ }).click();
    await flyoutFits('lienzo rápido');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Elegir un tipo de diagrama/ }).click();
    await page.getByRole('button', { name: /Proyecto de ejemplo/ }).click();
    await expect(page.locator('.react-flow__node').first()).toBeVisible();
    // El proyecto se abre con su lista de diagramas encima; se cierra tocando fuera para llegar al lienzo.
    await page.touchscreen.tap(380, 600);
    await flyoutFits('con proyecto');
  });
});
