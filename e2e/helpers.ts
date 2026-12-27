import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';

/** Abre la app sin el tutorial encima; la bienvenida queda a la vista. */
export async function openWelcome(page: Page) {
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  return page.getByRole('dialog', { name: '¿Qué quieres crear?' });
}

/** De la bienvenida a la galería de tipos, guardados y ejemplos. */
export async function openGallery(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Elegir un tipo de diagrama/ }).click();
  return page.getByRole('dialog', { name: 'Nuevo o abrir' });
}

/** Abre un ejemplo ya hecho, buscándolo en la pestaña de su tipo. */
export async function openExample(page: Page, type: RegExp, title: RegExp) {
  await (await openGallery(page)).getByRole('button', { name: /^Ejemplos/ }).click();
  const examples = page.getByRole('dialog', { name: 'Ejemplos' });
  await examples.getByRole('tab', { name: type }).click();
  await examples.getByRole('button', { name: title }).click();
  await expect(examples).toBeHidden();
}

/** Con un diagrama abierto, importa otro desde un archivo JSON. */
export async function importDiagram(page: Page, diagram: object) {
  await page.getByRole('button', { name: 'Archivo' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Importar/ }).click()]);
  await chooser.setFiles({ name: 'diagrama.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(diagram)) });
}

/** Abre la app directamente en un lienzo que no se guarda. */
export async function openScratch(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Ir directo al lienzo/ }).click();
  await expect(welcome).toBeHidden();
}

export const projectManager = (page: Page) => page.getByRole('dialog', { name: 'Proyectos' });

/** Crea el proyecto de ejemplo «Biblioteca Digital» desde el gestor y lo deja abierto. */
export async function openSampleProject(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Un proyecto Varios/ }).click();
  await projectManager(page).getByText('Desde el ejemplo').click();
  await projectManager(page).getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(projectManager(page)).toBeHidden();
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

export const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
export const centerOf = async (locator: Locator): Promise<Point> => {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Agrega una figura (nace en el centro del lienzo) y la lleva a su sitio tomándola de cerca de su borde de arriba. */
export async function place(page: Page, category: string, tool: string, by: Point): Promise<Locator> {
  const known = await nodes(page).evaluateAll((elements) => elements.map((element) => element.getAttribute('data-id')));
  await addTool(page, category, tool);
  await page.keyboard.press('Escape');
  await expect(nodes(page)).toHaveCount(known.length + 1);
  const ids = await nodes(page).evaluateAll((elements) => elements.map((element) => element.getAttribute('data-id')));
  const node = page.locator(`.react-flow__node[data-id="${ids.find((id) => !known.includes(id))}"]`);
  const before = await boxOf(node);
  const grip = { x: before.x + before.width / 2, y: before.y + Math.min(before.height / 2, 24) };
  await drag(page, grip, { x: grip.x + by.x, y: grip.y + by.y });
  expect((await boxOf(node)).x, `${tool} se movió`).not.toBeCloseTo(before.x, 0);
  return node;
}

export const edges = (page: Page) => page.locator('.react-flow__edge');

/** Une dos figuras arrastrando desde el punto derecho de la primera hasta la segunda. */
export async function connect(page: Page, source: Locator, target: Locator) {
  const count = await edges(page).count();
  const from = await boxOf(source);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await drag(page, { x: from.x + from.width, y: from.y + from.height / 2 }, await centerOf(target));
  await expect(edges(page)).toHaveCount(count + 1);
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
