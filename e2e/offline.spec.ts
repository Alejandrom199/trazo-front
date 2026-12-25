import { expect, test, type Page } from '@playwright/test';
import { BUILT_APP_URL } from '../playwright.config';

const palette = (page: Page) => page.getByRole('complementary', { name: 'Artefactos' });
const nodes = (page: Page) => page.locator('.react-flow__node');

/** Un lienzo rápido con un rectángulo: lo que se perdería si la app se cayera. */
async function drawOnScratch(page: Page) {
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Ir directo al lienzo/ }).click();
  await palette(page).getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Rectángulo al lienzo' }).click();
  await page.keyboard.press('Escape');
  await expect(nodes(page)).toHaveCount(1);
}

const goTo = (page: Page, hash: string) => page.evaluate((value) => { window.location.hash = value; }, hash);

test.describe('app compilada', () => {
  test.use({ baseURL: BUILT_APP_URL });

  test('tras la primera visita, todas las pantallas y las ecuaciones funcionan sin conexión', async ({ page, context }) => {
    await drawOnScratch(page);
    // La lista se guarda al final: cuando está, ya se descargó todo lo demás.
    await expect.poll(() => page.evaluate(async () => Boolean(await caches.match('/offline-assets.json'))), { timeout: 20_000 }).toBe(true);
    await context.setOffline(true);

    await goTo(page, '#/aprender/activity');
    await expect(page.getByRole('heading', { name: 'Diagrama de actividades' }).first()).toBeVisible();
    await goTo(page, '#/');
    await expect(nodes(page)).toHaveCount(1);

    await palette(page).getByRole('button', { name: 'Ecuaciones', exact: true }).click();
    await page.getByRole('button', { name: /^Agregar .* al lienzo/ }).first().click();
    await expect(page.locator('.react-flow__node .katex').first()).toBeVisible();

    // Recargar sin red abre la app, y el proyecto de ejemplo con sus pantallas también.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Elegir un tipo de diagrama/ }).click();
    await page.getByRole('button', { name: /Proyecto de ejemplo/ }).click();
    await expect(nodes(page).first()).toBeVisible();
    await goTo(page, '#/mapa');
    await expect(page.getByText('8 diagramas · 8 relaciones')).toBeVisible();
    await goTo(page, '#/requisitos');
    await expect(page.getByText('Qué se pidió y qué parte del modelo lo cumple')).toBeVisible();
    await goTo(page, '#/versiones');
    await expect(page.getByLabel('Nombre de la versión')).toBeVisible();
    await goTo(page, '#/ers');
    await expect(page.getByRole('dialog', { name: /Documento ERS/ })).toBeVisible();
  });
});

test('si una pantalla no se puede cargar, avisa, deja reintentar y no se pierde el lienzo', async ({ page }) => {
  await drawOnScratch(page);
  const code = '**/ui/learn/LearnPage.tsx*';
  await page.route(code, (route) => route.abort());

  await goTo(page, '#/aprender');
  const notice = page.getByRole('alert').filter({ hasText: 'No se pudo abrir esta pantalla' });
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'Volver al editor' }).click();
  await expect(notice).toBeHidden();
  await expect(nodes(page)).toHaveCount(1);

  await goTo(page, '#/aprender');
  await expect(notice).toBeVisible();
  await page.unroute(code);
  await notice.getByRole('button', { name: 'Reintentar' }).click();
  await expect(notice).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
});

test('con la fuente sin llegar, la app se dibuja igual', async ({ page }) => {
  // La petición se queda en el aire, como con internet muy lento.
  await page.route('https://fonts.googleapis.com/**', () => {});
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('dialog', { name: '¿Qué quieres crear?' })).toBeVisible({ timeout: 25_000 });
});
