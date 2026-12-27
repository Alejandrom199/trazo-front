import { expect, test, type Page } from '@playwright/test';
import { edges, nodes, openGallery } from './helpers';

/** «Cómo se hace» en todos los tipos: de un lienzo en blanco a un diagrama, con el botón de cada paso. */

const strip = (page: Page) => page.getByRole('region', { name: 'Cuadros', exact: true });

async function openBlank(page: Page, type: string) {
  await (await openGallery(page)).getByRole('button', { name: type, exact: true }).click();
  await page.getByRole('button', { name: 'Ver cómo se hace', exact: true }).click();
}

/**
 * Agrega la primera pieza de cada paso. `links`: si alguna debe quedar unida sola; en unos tipos no hay
 * dos que se unan así, o su flecha cuenta algo que tiene que escribir quien dibuja.
 */
async function buildBySteps(page: Page, type: string, { links }: { links: boolean }) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBlank(page, type);
  const bar = strip(page);
  // Desde el primer paso, aunque no siempre haga falta, y con la primera pieza de cada uno.
  await bar.getByRole('listitem').filter({ hasText: /^1/ }).getByRole('button').click();
  const next = bar.getByRole('button', { name: 'Siguiente', exact: true });
  for (let count = 0; ; ) {
    const add = bar.getByRole('button', { name: /^Agregar (?!otra)/ });
    if (await add.isVisible()) {
      await add.click();
      await expect(nodes(page)).toHaveCount(++count);
    }
    if (await next.isDisabled()) break;
    await next.click();
  }
  await expect(page.locator('.react-flow__node.trazo-pending')).toHaveCount(0);
  if (links) expect(await edges(page).count()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
}

test('paso a paso desde un lienzo en blanco: Actividades', ({ page }) => buildBySteps(page, 'Actividades', { links: true }));
test('paso a paso desde un lienzo en blanco: Máquina de estados', ({ page }) => buildBySteps(page, 'Máquina de estados', { links: true }));
test('paso a paso desde un lienzo en blanco: Red neuronal (deep learning)', ({ page }) => buildBySteps(page, 'Red neuronal (deep learning)', { links: true }));
test('paso a paso desde un lienzo en blanco: Secuencia', ({ page }) => buildBySteps(page, 'Secuencia', { links: false }));
test('paso a paso desde un lienzo en blanco: Casos de uso', ({ page }) => buildBySteps(page, 'Casos de uso', { links: false }));
test('paso a paso desde un lienzo en blanco: Clases', ({ page }) => buildBySteps(page, 'Clases', { links: true }));
test('paso a paso desde un lienzo en blanco: Componentes', ({ page }) => buildBySteps(page, 'Componentes', { links: true }));
test('paso a paso desde un lienzo en blanco: Despliegue', ({ page }) => buildBySteps(page, 'Despliegue', { links: true }));
test('paso a paso desde un lienzo en blanco: Paquetes', ({ page }) => buildBySteps(page, 'Paquetes', { links: false }));
test('paso a paso desde un lienzo en blanco: Objetos', ({ page }) => buildBySteps(page, 'Objetos', { links: true }));
test('paso a paso desde un lienzo en blanco: Perfiles', ({ page }) => buildBySteps(page, 'Perfiles', { links: true }));
test('paso a paso desde un lienzo en blanco: Estructura compuesta', ({ page }) => buildBySteps(page, 'Estructura compuesta', { links: true }));
test('paso a paso desde un lienzo en blanco: Comunicación', ({ page }) => buildBySteps(page, 'Comunicación', { links: false }));
test('paso a paso desde un lienzo en blanco: Descripción general de la interacción', ({ page }) => buildBySteps(page, 'Descripción general de la interacción', { links: true }));
test('paso a paso desde un lienzo en blanco: Tiempos', ({ page }) => buildBySteps(page, 'Tiempos', { links: false }));
test('paso a paso desde un lienzo en blanco: Diagrama entidad-relación (MER)', ({ page }) => buildBySteps(page, 'Diagrama entidad-relación (MER)', { links: true }));
test('paso a paso desde un lienzo en blanco: Diagrama libre', ({ page }) => buildBySteps(page, 'Diagrama libre', { links: false }));
