import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';

/** Abre la app sin el tutorial encima; la bienvenida queda a la vista. */
export async function openWelcome(page: Page) {
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/');
  return page.getByRole('dialog', { name: '¿Qué quieres crear?' });
}

/** De la bienvenida a la galería de tipos, guardados y ejemplos. */
export async function openGallery(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Elegir un tipo de diagrama/ }).click();
  return page.getByRole('dialog', { name: 'Nuevo o abrir' });
}

/** Abre la app directamente en un lienzo que no se guarda. */
export async function openScratch(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Ir directo al lienzo/ }).click();
  await expect(welcome).toBeHidden();
}

export const palette = (page: Page) => page.getByRole('complementary', { name: 'Artefactos' });

export async function addTool(page: Page, category: string, tool: string) {
  await palette(page).getByRole('button', { name: category, exact: true }).click();
  await page.getByRole('button', { name: `Agregar ${tool} al lienzo` }).click();
}

/** Abre la app en un diagrama de actividades en blanco, sin el tutorial encima. */
export async function openBlankActivity(page: Page) {
  const gallery = await openGallery(page);
  await gallery.getByRole('button', { name: 'Actividades', exact: true }).click();
  await expect(gallery).toBeHidden();
}

export const nodes = (page: Page) => page.locator('.react-flow__node');

export interface Point {
  x: number;
  y: number;
}

/** Arrastra con el ratón, en pasos, como lo haría una persona. */
export async function drag(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/** Descarga el diagrama en ese formato y devuelve el contenido del archivo. */
export async function exportImage(page: Page, format: 'PNG' | 'SVG'): Promise<Buffer> {
  await page.getByRole('button', { name: /^Archivo/ }).click();
  await page.getByRole('menuitem', { name: /Imagen/ }).click();
  const dialog = page.getByRole('dialog').last();
  await dialog.getByText(format, { exact: true }).first().click();
  const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: `Exportar ${format}` }).click()]);
  return readFile(await download.path());
}
