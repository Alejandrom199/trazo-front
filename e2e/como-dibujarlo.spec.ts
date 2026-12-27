import { expect, test, type Page } from '@playwright/test';
import { nodes } from './helpers';

/** «Cómo dibujarlo», en Aprender: un ejemplo que se arma paso a paso y que se puede seguir en el editor. */

const TYPES = ['activity', 'state', 'neural', 'sequence', 'usecase', 'class', 'component', 'deployment', 'package', 'object', 'profile', 'composite', 'communication', 'interactionOverview', 'timing', 'er', 'free'];

const section = (page: Page) => page.locator('#guia-dibujar');
const button = (page: Page, name: string) => section(page).getByRole('button', { name, exact: true });
const strip = (page: Page) => page.getByRole('region', { name: 'Cuadros', exact: true });

async function openGuide(page: Page, type: string) {
  await page.goto(`/#/aprender/${type}`);
  // Aprender se carga aparte: la primera vez, el servidor de desarrollo la compila.
  await expect(section(page).getByRole('heading', { name: 'Así queda' })).toBeVisible({ timeout: 20_000 });
}

test('la guía de los 17 tipos cuenta cómo dibujarlo, del primer paso al último', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const type of TYPES) {
    await openGuide(page, type);
    const steps = await section(page).getByRole('button', { name: /^Paso \d+:/ }).count();
    expect(steps, type).toBeGreaterThan(1);
    for (let step = 1; step <= steps; step++) {
      await button(page, 'Siguiente').click();
      await expect(section(page).getByRole('heading', { level: 3 }), type).toHaveText(new RegExp(`^${step}\\. `));
    }
    await expect(button(page, 'Siguiente'), type).toBeDisabled();
  }
  expect(errors).toEqual([]);
});

test('lo de los pasos siguientes no se ve, «Anterior» vuelve y reproducir llega solo al final', async ({ page }) => {
  await openGuide(page, 'deployment');
  const hidden = section(page).locator('[data-slide] .opacity-0');
  await expect(hidden).toHaveCount(0);
  await button(page, 'Siguiente').click();
  const atFirst = await hidden.count();
  expect(atFirst).toBeGreaterThan(0);
  await button(page, 'Siguiente').click();
  expect(await hidden.count()).toBeLessThan(atFirst);
  await button(page, 'Anterior').click();
  await expect(hidden).toHaveCount(atFirst);

  await page.clock.install();
  await button(page, 'Reproducir').click();
  await expect(button(page, 'Pausar')).toBeVisible();
  for (let i = 0; i < 12; i++) await page.clock.runFor(7100);
  await expect(button(page, 'Reproducir')).toBeVisible();
  await expect(button(page, 'Siguiente')).toBeDisabled();
  await expect(hidden).toHaveCount(0);
});

test('se elige qué dibujar y se sigue en el editor, en blanco o con el ejemplo', async ({ page }) => {
  await openGuide(page, 'deployment');
  const choice = section(page).getByLabel('Qué quieres dibujar');
  const names = await choice.locator('option').allTextContents();
  expect(names.length).toBe(2);
  await choice.selectOption({ index: 1 });
  await expect(section(page).getByRole('heading', { name: 'Así queda' })).toBeVisible();
  await button(page, 'Ver este ejemplo en el editor').click();
  await expect(strip(page)).toBeVisible();
  expect(await nodes(page).count()).toBeGreaterThan(0);

  await openGuide(page, 'neural');
  await button(page, 'Dibujar el mío con estos pasos').click();
  await expect(strip(page)).toBeVisible();
  await expect(nodes(page)).toHaveCount(0);
  await strip(page).getByRole('button', { name: /^Agregar/ }).first().click();
  await expect(nodes(page)).toHaveCount(1);
});

test('en un teléfono la sección cabe a lo ancho', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGuide(page, 'activity');
  await button(page, 'Siguiente').click();
  const box = (await section(page).boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
