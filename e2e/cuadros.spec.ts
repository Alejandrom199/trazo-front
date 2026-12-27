import { expect, test, type Page } from '@playwright/test';
import { boxOf, connect, importDiagram, nodes, openBlankActivity, openExample, place } from './helpers';

/** Cuadros: el mismo diagrama en momentos distintos, para comparar AS IS con TO BE o para animarlo. */

const bar = (page: Page) => page.getByRole('region', { name: 'Cuadros', exact: true });
const panel = (page: Page) => page.getByRole('region', { name: 'Cuadros del diagrama' });
const openPanel = (page: Page) => page.locator('[aria-controls="trazo-frames"]').click();
/** Un diagrama con cuadros se abre en el limpio, con la tira apagada. */
const turnOn = (page: Page) => page.getByRole('button', { name: /^Ver los \d+ cuadros$/ }).click();
/** La ficha de un cuadro en la tira. */
const chip = (page: Page, name: string) => bar(page).getByRole('listitem').filter({ hasText: name });
const shown = (page: Page) => bar(page).locator('[aria-current="step"]');
const figure = (page: Page, name: string) => nodes(page).filter({ hasText: name });

const saved = (id: string, label: string, x: number) => ({ id, artifactType: 'node', label, position: { x, y: 0 }, size: { width: 160, height: 100 }, parentId: null, props: {}, notes: '', locked: false });
/** Un despliegue guardado antes de que existieran los cuadros. */
const OLD_DIAGRAM = {
  id: 'anterior', name: 'Tienda', description: '', diagramType: 'deployment', templateId: null, schemaVersion: 7,
  createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z', groups: [], variables: [],
  nodes: [saved('web', 'Servidor web', 0), saved('bd', 'Servidor de datos', 300)],
  edges: [{ id: 'web-bd', artifactType: 'communicationPath', sourceId: 'web', targetId: 'bd', guard: null, label: 'SQL', routing: 'orthogonal', waypoints: [], lineStyle: null, props: {} }],
};

test('un diagrama de antes pasa a AS IS / TO BE: lo que cambia en uno no toca al otro y se marca', async ({ page }) => {
  await openBlankActivity(page);
  await importDiagram(page, OLD_DIAGRAM);
  await expect(nodes(page)).toHaveCount(2);
  await expect(bar(page)).toHaveCount(0);

  await openPanel(page);
  await panel(page).getByRole('button', { name: /^AS IS \/ TO BE/ }).click();
  await expect(shown(page)).toContainText('TO BE');
  await expect(bar(page)).toContainText('Todavía es igual a «AS IS»');

  // En TO BE se retira un servidor y entra un servicio.
  await figure(page, 'Servidor de datos').click();
  await page.keyboard.press('Delete');
  await place(page, 'AWS', 'API Gateway', { x: 0, y: 200 });
  await expect(bar(page)).toContainText('1 nuevo');
  await expect(bar(page)).toContainText('2 se retiran');
  await expect(figure(page, 'Servidor de datos')).toHaveClass(/trazo-difference-removed/);

  await chip(page, 'AS IS').getByRole('button').click();
  await expect(shown(page)).toContainText('AS IS');
  await expect(nodes(page)).toHaveCount(2);
  await expect(figure(page, 'Servidor de datos')).not.toHaveClass(/trazo-difference/);

  // Sigue así al recargar, y pasar de cuadro no es algo que se deshaga.
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Continuar con/ }).click();
  await expect(bar(page)).toHaveCount(0);
  await turnOn(page);
  await expect(shown(page)).toContainText('AS IS');
  await chip(page, 'TO BE').getByRole('button').click();
  await expect(bar(page)).toContainText('2 se retiran');
  await expect(page.getByRole('button', { name: /^Deshacer/ })).toBeDisabled();
});

test('el panel nombra, anota, agrega y quita cuadros, y deshacer los devuelve', async ({ page }) => {
  await openBlankActivity(page);
  await importDiagram(page, OLD_DIAGRAM);
  await openPanel(page);
  await panel(page).getByRole('button', { name: /^Cuadros para animar/ }).click();
  await openPanel(page);
  await panel(page).getByLabel('Nombre').fill('Con CDN');
  await panel(page).getByLabel('Qué se cuenta aquí').fill('Entra CloudFront');
  await panel(page).getByRole('button', { name: 'Agregar un cuadro igual al que ves' }).click();
  await expect(bar(page).getByRole('listitem')).toHaveCount(3);

  // Lo que se olvidó poner al principio se lleva a los demás de una vez.
  await panel(page).getByRole('button', { name: 'Cerrar cuadros' }).click();
  await place(page, 'AWS', 'CloudFront', { x: 0, y: 200 });
  await figure(page, 'CloudFront').click();
  await openPanel(page);
  await panel(page).getByRole('button', { name: 'Llevar lo seleccionado a todos los cuadros' }).click();
  await panel(page).getByRole('button', { name: 'Cuadro 1' }).click();
  await expect(nodes(page)).toHaveCount(3);

  await panel(page).getByRole('button', { name: 'Quitar este cuadro' }).click();
  await expect(bar(page).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: /^Deshacer/ }).click();
  await expect(bar(page).getByRole('listitem')).toHaveCount(3);
  await panel(page).getByRole('button', { name: 'Cerrar cuadros' }).click();
  await chip(page, 'Con CDN').first().getByRole('button').click();
  await expect(bar(page)).toContainText('Entra CloudFront');
});

test('la migración a AWS marca lo nuevo, lo que cambia y lo que se retira, y se puede dejar de marcar', async ({ page }) => {
  await openExample(page, /^Despliegue/, /^Migrar a AWS/);
  await turnOn(page);
  await chip(page, 'TO BE').getByRole('button').click();
  await expect(bar(page)).toContainText('16 nuevos');
  await expect(bar(page)).toContainText('2 cambian');
  await expect(bar(page)).toContainText('4 se retiran');

  // Lo retirado se ve, pero ya no es parte de este cuadro: no se selecciona.
  const retired = figure(page, 'Servidor web');
  await expect(retired).toHaveClass(/trazo-difference-removed/);
  await retired.click({ force: true });
  await expect(page.getByText('Nada seleccionado')).toBeVisible();

  await bar(page).getByRole('button', { name: 'Marcar diferencias' }).click();
  await expect(retired).toHaveCount(0);
  await page.getByRole('tab', { name: 'Problemas' }).click();
  await expect(page.getByRole('complementary', { name: 'Inspector' })).not.toContainText(/subred|sin conectar/i);
});

test('el XOR se reproduce solo hasta el último cuadro, se puede pausar, y el punto va y vuelve', async ({ page }) => {
  await openExample(page, /^Red neuronal/, /^XOR: ida, error y backpropagation/);
  await turnOn(page);
  const output = figure(page, 'sal').first();
  const card = figure(page, 'Paso a paso');
  const dots = page.locator('.react-flow__edge animateMotion');

  await chip(page, '1.5 Suma de la salida').getByRole('button').click();
  await expect(dots).toHaveCount(2);
  await expect(dots.first()).toHaveAttribute('keyPoints', '0;1');
  await expect(output).toContainText('0.4914');
  await expect(output).not.toContainText('0.6204');
  await expect(card).toContainText('1.5 Suma de la salida');

  // En la vuelta, el punto regresa por las mismas flechas y aparecen la culpa y las pendientes.
  await chip(page, '3.2 Pendientes de la salida').getByRole('button').click();
  await expect(dots).toHaveCount(2);
  await expect(dots.first()).toHaveAttribute('keyPoints', '1;0');
  await expect(output).toContainText('δ = −0.3796');
  await expect(page.getByText('pendiente −0.2451')).toBeVisible();

  await chip(page, 'Atascada').getByRole('button').click();
  await bar(page).getByRole('button', { name: 'Velocidad: 1×' }).click();
  await bar(page).getByRole('button', { name: 'Reproducir' }).click();
  await expect(shown(page)).toContainText('Entrenada');
  await expect(bar(page).getByRole('button', { name: 'Reproducir' })).toBeVisible();
  await expect(dots).toHaveCount(0);

  // Desde el último vuelve a empezar, y elegir un cuadro lo detiene.
  await bar(page).getByRole('button', { name: 'Reproducir' }).click();
  await expect(shown(page)).toContainText('Valores iniciales');
  await expect(bar(page).getByRole('button', { name: 'Pausar' })).toBeVisible();
  await chip(page, '2.1 Pérdida').getByRole('button').click();
  await expect(bar(page).getByRole('button', { name: 'Reproducir' })).toBeVisible();
  await expect(figure(page, 'Error (L)')).toContainText('0.4773');
});

test('en el celular, la tira y el panel de cuadros caben enteros', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openExample(page, /^Despliegue/, /^Migrar a AWS/);
  await turnOn(page);
  await chip(page, 'TO BE').getByRole('button').click();
  await expect(bar(page)).toContainText('16 nuevos');
  // El menú de figuras se detiene antes de la tira: su último botón se puede tocar.
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: /^Buscar/ }).click({ trial: true });
  const fits = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => x >= 0 && y >= 0 && x + width <= 360 && y + height <= 740;
  expect(fits(await boxOf(bar(page)))).toBe(true);

  await openPanel(page);
  const [opened, strip] = [await boxOf(panel(page)), await boxOf(bar(page))];
  expect(fits(opened)).toBe(true);
  expect(opened.y + opened.height).toBeLessThanOrEqual(strip.y);
});

/** Una red neuronal guardada en blanco, sin nada de los ejemplos. */
async function openBlankNetwork(page: Page) {
  await openBlankActivity(page);
  await importDiagram(page, { ...OLD_DIAGRAM, name: 'Neuronas', diagramType: 'neural', nodes: [], edges: [] });
}

async function setProperty(page: Page, target: ReturnType<typeof figure>, label: string, value: string) {
  await target.click();
  await page.getByLabel(label).fill(value);
  await page.keyboard.press('Enter');
}

test('tres neuronas unidas a mano hacen su cuenta, y la tabla se llena sola', async ({ page }) => {
  await openBlankNetwork(page);
  const input = await place(page, 'Neuronas', 'Neurona', { x: -260, y: -80 });
  const other = await place(page, 'Neuronas', 'Neurona', { x: -260, y: 100 });
  const output = await place(page, 'Neuronas', 'Neurona', { x: 60, y: 0 });
  const table = await place(page, 'Neuronas', 'Tabla de ejemplos', { x: 60, y: 200 });
  await connect(page, input, output);
  await connect(page, other, output);

  await setProperty(page, input, 'Valor de entrada', '1');
  await setProperty(page, other, 'Valor de entrada', '0');
  await setProperty(page, output, 'Sesgo', '-1');
  await expect(output).toContainText('b = −1');
  await expect(output).toContainText('0.5');
  await expect(table.getByRole('row')).toHaveText(['Neurona, NeuronaNeurona', '0, 00.2689', '0, 10.5', '1, 00.5', '1, 10.7311']);
  await expect(table.locator('[aria-current="true"]')).toHaveText('1, 00.5');

  await output.click();
  await page.getByLabel('Activación').selectOption({ label: 'Escalón (0 o 1)' });
  await setProperty(page, output, 'Sesgo', '-1,5');
  await expect(table.getByRole('row')).toHaveText(['Neurona, NeuronaNeurona', '0, 00', '0, 10', '1, 00', '1, 11']);
});

test('en una red en blanco, el error muestra la vuelta y los cuadros de cada paso se arman solos', async ({ page }) => {
  await openBlankNetwork(page);
  const input = await place(page, 'Neuronas', 'Neurona', { x: -300, y: -60 });
  const output = await place(page, 'Neuronas', 'Neurona', { x: -80, y: -60 });
  const error = await place(page, 'Neuronas', 'Error', { x: 140, y: -60 });
  await connect(page, input, output);
  await connect(page, output, error);

  // Falta el valor de la entrada: el panel lo dice en vez de ofrecer algo que no sale.
  await openPanel(page);
  const steps = panel(page).getByRole('button', { name: /^La cuenta de la red, paso a paso/ });
  await expect(steps).toBeDisabled();
  await expect(steps).toContainText('Faltan valores');
  await openPanel(page);
  await setProperty(page, input, 'Valor de entrada', '1');
  await expect(output).toContainText('δ = −0.2689');

  await openPanel(page);
  await steps.click();
  await expect(bar(page).getByRole('listitem')).toHaveCount(9);
  await expect(shown(page)).toContainText('0 Valores iniciales');
  await expect(output).not.toContainText('δ');
  await chip(page, '3.1 Error de la salida').getByRole('button').click();
  await expect(figure(page, 'Paso a paso')).toContainText('3.1 Error de la salida');
  await expect(output).toContainText('δ = −0.2689');
});
