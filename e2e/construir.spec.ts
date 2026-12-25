import { expect, test, type Locator, type Page } from '@playwright/test';
import { addTool, drag, exportImage, nodes, openGallery, openScratch, type Point } from './helpers';

/**
 * Diagramas armados desde cero, con las manos: agregar figuras, separarlas, unirlas
 * arrastrando y exportar. Abrir un ejemplo ya hecho no prueba nada de esto.
 */

const edges = (page: Page) => page.locator('.react-flow__edge');
const inspector = (page: Page) => page.getByRole('complementary').last();

const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
const centerOf = async (locator: Locator): Promise<Point> => {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Agrega una figura (nace en el centro del lienzo) y la lleva a su sitio tomándola de cerca de su borde de arriba. */
async function place(page: Page, category: string, tool: string, by: Point): Promise<Locator> {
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

/** Une dos figuras arrastrando desde el punto derecho de la primera hasta la segunda. */
async function connect(page: Page, source: Locator, target: Locator) {
  const count = await edges(page).count();
  const from = await boxOf(source);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await drag(page, { x: from.x + from.width, y: from.y + from.height / 2 }, await centerOf(target));
  await expect(edges(page)).toHaveCount(count + 1);
}

async function chooseType(page: Page, name: string) {
  await page.getByRole('button', { name: 'Tipo de conexión' }).click();
  await page.getByRole('option', { name, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tipo de conexión' })).toHaveText(name);
}

/** Puntas de flecha de un SVG exportado: cuántas pide y cuáles no trae definidas (saldrían sin dibujar). */
const arrowheads = (page: Page, svg: string) =>
  page.evaluate((source) => {
    const image = new DOMParser().parseFromString(source, 'image/svg+xml');
    const asked = [...image.querySelectorAll('[marker-end]')].map((path) => /url\(['"]?#(.+?)['"]?\)$/.exec(path.getAttribute('marker-end')!)?.[1] ?? '');
    const defined = new Set([...image.querySelectorAll('marker')].map((marker) => marker.id));
    return { asked: asked.length, missing: asked.filter((id) => !defined.has(id)) };
  }, svg);

const LEFT = { x: -260, y: 0 };
const RIGHT = { x: 200, y: 0 };

type Tool = [category: string, name: string];

/** En un diagrama en blanco de ese tipo: dos figuras de su paleta, la conexión que debe salir sola al unirlas y su imagen. */
async function buildPair(page: Page, type: string, from: Tool, to: Tool, edge: string) {
  const gallery = await openGallery(page);
  await gallery.getByRole('button', { name: type, exact: true }).click();
  await expect(gallery).toBeHidden();

  const source = await place(page, ...from, LEFT);
  const target = await place(page, ...to, RIGHT);
  await connect(page, source, target);
  await expect(inspector(page)).toContainText(edge);

  const image = await arrowheads(page, (await exportImage(page, 'SVG')).toString());
  expect(image.missing).toEqual([]);
}

test('construir a mano: Diagrama libre', ({ page }) => buildPair(page, 'Diagrama libre', ['Formas', 'Rectángulo'], ['Formas', 'Rombo'], 'Flecha'));
test('construir a mano: Clases', ({ page }) => buildPair(page, 'Clases', ['Clasificadores', 'Clase'], ['Clasificadores', 'Interfaz'], 'Asociación'));
test('construir a mano: Componentes', ({ page }) => buildPair(page, 'Componentes', ['Componentes', 'Componente'], ['Interfaces', 'Interfaz requerida'], 'Requerimiento'));
test('construir a mano: Despliegue', ({ page }) => buildPair(page, 'Despliegue', ['Infraestructura', 'Nodo'], ['Infraestructura', 'Dispositivo'], 'Camino de comunicación'));
test('construir a mano: Objetos', ({ page }) => buildPair(page, 'Objetos', ['Clasificadores', 'Objeto'], ['Clasificadores', 'Objeto'], 'Enlace'));
test('construir a mano: Paquetes', ({ page }) => buildPair(page, 'Paquetes', ['Agrupación', 'Paquete'], ['Clasificadores', 'Elemento'], 'Dependencia'));
test('construir a mano: Estructura compuesta', ({ page }) => buildPair(page, 'Estructura compuesta', ['Componentes', 'Parte'], ['Componentes', 'Parte'], 'Conector'));
test('construir a mano: Perfiles', ({ page }) => buildPair(page, 'Perfiles', ['Clasificadores', 'Estereotipo'], ['Clasificadores', 'Metaclase'], 'Extensión'));
test('construir a mano: Casos de uso', ({ page }) => buildPair(page, 'Casos de uso', ['Participantes', 'Actor'], ['Casos de uso', 'Caso de uso'], 'Asociación'));
test('construir a mano: Actividades', ({ page }) => buildPair(page, 'Actividades', ['Control', 'Nodo inicial'], ['Acciones', 'Acción'], 'Flujo de control'));
test('construir a mano: Máquina de estados', ({ page }) => buildPair(page, 'Máquina de estados', ['Estados', 'Estado'], ['Pseudoestados', 'Estado final'], 'Transición'));
test('construir a mano: Secuencia', ({ page }) => buildPair(page, 'Secuencia', ['Participantes', 'Actor'], ['Participantes', 'Línea de vida'], 'Mensaje síncrono'));
test('construir a mano: Comunicación', ({ page }) => buildPair(page, 'Comunicación', ['Participantes', 'Participante'], ['Participantes', 'Actor'], 'Mensaje numerado'));
test('construir a mano: Descripción general de la interacción', ({ page }) => buildPair(page, 'Descripción general de la interacción', ['Control', 'Inicio'], ['Fragmentos', 'Uso de interacción'], 'Flujo de interacción'));
test('construir a mano: Tiempos', ({ page }) => buildPair(page, 'Tiempos', ['Estados', 'Invariante de estado'], ['Estados', 'Invariante de estado'], 'Evento temporal'));
test('construir a mano: Diagrama entidad-relación (MER)', ({ page }) => buildPair(page, 'Diagrama entidad-relación (MER)', ['Entidades', 'Entidad'], ['Relaciones', 'Relación'], 'Participación'));

test('un modelo de clases hecho a mano exporta sus puntas huecas', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Clases', exact: true }).click();
  const child = await place(page, 'Clasificadores', 'Clase', { x: -260, y: 160 });
  const parent = await place(page, 'Clasificadores', 'Clase abstracta', { x: 180, y: 160 });
  const contract = await place(page, 'Clasificadores', 'Interfaz', { x: 180, y: -180 });

  await connect(page, child, parent);
  await chooseType(page, 'Generalización');
  // Con la flecha elegida, su extremo se movería en vez de nacer otra: se suelta la selección en un sitio vacío.
  await page.locator('.react-flow__pane').click({ position: { x: 200, y: 700 } });
  await connect(page, child, contract);
  await chooseType(page, 'Realización');

  const image = await arrowheads(page, (await exportImage(page, 'SVG')).toString());
  expect(image).toEqual({ asked: 2, missing: [] });
  // El PNG se dibuja del mismo SVG; basta con que sea una imagen de verdad.
  const png = await exportImage(page, 'PNG');
  expect(png.subarray(1, 4).toString()).toBe('PNG');
});

test('un área resaltada queda detrás de las flechas que se dibujan sobre ella', async ({ page }) => {
  await openScratch(page);
  const source = await place(page, 'Formas', 'Rectángulo', LEFT);
  const target = await place(page, 'Formas', 'Círculo', RIGHT);
  await connect(page, source, target);
  await page.keyboard.press('Escape');
  await addTool(page, 'Anotación', 'Área resaltada');
  await page.keyboard.press('Escape');
  await expect(nodes(page)).toHaveCount(3);

  // El área nació en el centro, justo donde pasa la flecha: ahí manda la flecha.
  const from = await boxOf(source);
  const to = await boxOf(target);
  const middle = { x: (from.x + from.width + to.x) / 2, y: from.y + from.height / 2 };
  const area = await boxOf(nodes(page).filter({ hasText: 'Área' }));
  expect(middle.x > area.x && middle.x < area.x + area.width && middle.y > area.y && middle.y < area.y + area.height).toBe(true);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.react-flow__edge') !== null, middle)).toBe(true);
});
