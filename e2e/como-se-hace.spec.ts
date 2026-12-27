import { expect, test, type Page } from '@playwright/test';
import { boxOf, edges, exportImage, importDiagram, nodes, openBlankActivity, openExample } from './helpers';

/** «Cómo se hace»: el diagrama sale limpio y, si se enciende la tira, se arma paso a paso. */

const strip = (page: Page) => page.getByRole('region', { name: 'Cuadros', exact: true });
const turnOn = (page: Page) => page.getByRole('button', { name: 'Ver cómo se hace', exact: true });
const button = (page: Page, name: string) => strip(page).getByRole('button', { name, exact: true });
const shown = (page: Page) => strip(page).locator('[aria-current="step"]');
const pending = (page: Page) => page.locator('.react-flow__node.trazo-pending');
const figure = (page: Page, name: string) => nodes(page).filter({ hasText: name });

/** Un despliegue guardado antes de que existiera «Cómo se hace». */
const saved = (extra: object = {}) => ({
  id: 'anterior', name: 'Tienda', description: '', diagramType: 'deployment', templateId: null, schemaVersion: 7,
  createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z', groups: [], variables: [], nodes: [], edges: [], ...extra,
});

test('un ejemplo sale limpio; encendido se arma paso a paso y, al apagarlo, queda como estaba', async ({ page }) => {
  await openExample(page, /^Despliegue/, /^API sin servidores en AWS/);
  await expect(nodes(page)).toHaveCount(10);
  await expect(strip(page)).toHaveCount(0);
  await expect(page.locator('.trazo-pending, .trazo-highlight')).toHaveCount(0);

  await turnOn(page).click();
  await expect(shown(page)).toContainText('Quién lo usa');
  await expect(pending(page)).toHaveCount(9);
  // De lo que falta no asoma nada, tampoco los textos de las flechas.
  await expect(page.locator('.react-flow').getByText('HTTPS', { exact: true })).toHaveCount(0);
  await expect(figure(page, 'Aplicación del cliente')).toHaveClass(/trazo-highlight/);

  await button(page, 'Siguiente').click();
  await button(page, 'Siguiente').click();
  await expect(shown(page)).toContainText('La puerta de entrada');
  await expect(pending(page)).toHaveCount(5);
  // Cada pieza del paso se explica y se señala en el lienzo.
  await strip(page).getByRole('button', { name: 'API Gateway', exact: true }).click();
  await expect(strip(page)).toContainText('va entre el usuario y Lambda');
  await expect(strip(page)).toContainText('Después va');
  await expect(figure(page, 'API de pedidos')).toHaveClass(/trazo-highlight/);

  await button(page, 'Anterior').click();
  await expect(shown(page)).toContainText('Los límites');
  await strip(page).getByRole('listitem').filter({ hasText: 'Las flechas' }).getByRole('button').click();
  await expect(pending(page)).toHaveCount(0);
  await expect(button(page, 'Siguiente')).toBeDisabled();

  await button(page, 'Apagar los cuadros').click();
  await expect(strip(page)).toHaveCount(0);
  await expect(page.locator('.trazo-pending, .trazo-highlight')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Deshacer/ })).toBeDisabled();
});

test('reproducir recorre los pasos solo, y la imagen se exporta entera', async ({ page }) => {
  await openExample(page, /^Despliegue/, /^API sin servidores en AWS/);
  await turnOn(page).click();
  await button(page, 'Velocidad: 1×').click();
  await button(page, 'Reproducir').click();
  await expect(shown(page)).toContainText('Los límites');
  await expect(button(page, 'Pausar')).toBeVisible();
  await expect(shown(page)).toContainText('La puerta de entrada', { timeout: 8000 });
  await button(page, 'Siguiente').click();
  await expect(button(page, 'Reproducir')).toBeVisible();
  await expect(shown(page)).toContainText('Lo que ejecuta tu código');

  const svg = (await exportImage(page, 'SVG')).toString();
  expect(svg).toContain('Facturar');
  await expect(pending(page)).toHaveCount(0);
});

test('en un despliegue de antes y en blanco, los pasos ponen cada pieza en su sitio', async ({ page }) => {
  await openBlankActivity(page);
  await expect(turnOn(page)).toHaveCount(0);
  await importDiagram(page, saved());
  await turnOn(page).click();

  const add = (name: string) => strip(page).getByRole('button', { name: `Agregar ${name}`, exact: true });
  await add('Dispositivo').click();
  await page.keyboard.press('Escape');
  await button(page, 'Siguiente').click();
  await add('Región de AWS').click();
  await strip(page).getByRole('button', { name: 'VPC', exact: true }).click();
  await add('VPC').click();
  await strip(page).getByRole('button', { name: 'Subred', exact: true }).click();
  await add('Subred').click();
  await strip(page).getByRole('button', { name: 'Agregar otra' }).click();
  await expect(figure(page, 'Subred pública')).toHaveCount(1);
  await expect(figure(page, 'Subred privada')).toHaveCount(1);

  await button(page, 'Siguiente').click();
  await strip(page).getByRole('button', { name: 'Balanceador (ELB)', exact: true }).click();
  await add('Balanceador (ELB)').click();

  // Desde Propiedades, plegado hasta que se pide, lo que sigue se agrega ya unido.
  await button(page, 'Apagar los cuadros').click();
  await expect(edges(page)).toHaveCount(1);
  const inspector = page.getByRole('complementary', { name: 'Inspector' });
  await expect(inspector.getByText('Después va')).toBeHidden();
  await inspector.getByText('Qué va antes y después').click();
  await inspector.getByRole('button', { name: 'Agregar ECS (contenedores) después de esta figura' }).click();
  await expect(edges(page)).toHaveCount(2);
  const [subnet, app] = [await boxOf(figure(page, 'Subred privada')), await boxOf(page.locator('.react-flow__node.selected'))];
  expect(app.x > subnet.x && app.x + app.width < subnet.x + subnet.width && app.y > subnet.y).toBe(true);
  await page.getByRole('button', { name: /^Deshacer/ }).click();
  await expect(edges(page)).toHaveCount(1);

  // Y en «Qué es», como parte de la ficha.
  await figure(page, 'Subred privada').click({ position: { x: 12, y: 12 } });
  await inspector.getByText('Qué es', { exact: true }).click();
  await expect(inspector.getByRole('heading', { name: 'Qué va antes y después' })).toBeVisible();
});

test('una figura agregada a medio camino no queda oculta: la tira pasa a su paso', async ({ page }) => {
  await openExample(page, /^Despliegue/, /^API sin servidores en AWS/);
  await turnOn(page).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'AWS', exact: true }).click();
  await page.getByText('Datos y archivos', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar RDS al lienzo' }).click();
  await expect(shown(page)).toContainText('Los datos');
  await expect(page.locator('.react-flow__node.selected')).not.toHaveClass(/trazo-pending/);
});

test('cualquier cuadro puede ser el limpio: es el que se ve al abrir y al apagar la tira', async ({ page }) => {
  await openExample(page, /^Despliegue/, /^Migrar a AWS/);
  await expect(strip(page)).toHaveCount(0);
  await expect(figure(page, 'Servidor web')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ver los 2 cuadros' }).click();
  await button(page, 'Siguiente').click();
  await expect(shown(page)).toContainText('TO BE');

  await page.locator('[aria-controls="trazo-frames"]').click();
  const panel = page.getByRole('region', { name: 'Cuadros del diagrama' });
  await panel.getByRole('button', { name: 'Usar como diagrama limpio' }).click();
  await expect(panel).toContainText('Es el limpio');
  await panel.getByRole('button', { name: 'Cerrar cuadros' }).click();

  await button(page, 'Anterior').click();
  await expect(shown(page)).toContainText('AS IS');
  await button(page, 'Apagar los cuadros').click();
  await expect(strip(page)).toHaveCount(0);
  await expect(figure(page, 'CloudFront')).toHaveCount(1);
  await expect(page.locator('[class*="trazo-difference"]')).toHaveCount(0);

  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Continuar con/ }).click();
  await expect(strip(page)).toHaveCount(0);
  await expect(figure(page, 'CloudFront')).toHaveCount(1);

  // Con cuadros propios, los pasos son los del que se ve.
  await page.getByRole('button', { name: 'Ver los 2 cuadros' }).click();
  await button(page, 'Cómo se hace').click();
  await expect(shown(page)).toContainText('Quién lo usa');
  await expect(figure(page, 'CloudFront')).toHaveClass(/trazo-pending/);
  // Abrir el panel, donde se cambian los cuadros, vuelve a mostrarlos.
  await page.locator('[aria-controls="trazo-frames"]').click();
  await expect(shown(page)).toContainText('TO BE');
});

test('los pasos se pueden guardar como cuadros propios', async ({ page }) => {
  await openExample(page, /^Despliegue/, /^API sin servidores en AWS/);
  await page.locator('[aria-controls="trazo-frames"]').click();
  await page.getByRole('button', { name: /^Los pasos de «Cómo se hace»/ }).click();
  await expect(strip(page).getByRole('listitem')).toHaveCount(8);
  await expect(shown(page)).toContainText('Diagrama');
  await button(page, 'Siguiente').click();
  await expect(nodes(page)).toHaveCount(1);
});

test('en el celular la tira cabe entera y no tapa el botón de las figuras', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openExample(page, /^Despliegue/, /^API sin servidores en AWS/);
  await turnOn(page).click();
  for (const name of ['Siguiente', 'Siguiente']) await button(page, name).click();
  const box = await boxOf(strip(page));
  expect(box.x >= 0 && box.y >= 300 && box.x + box.width <= 360 && box.y + box.height <= 740).toBe(true);
  for (const name of ['Reproducir', 'Anterior', 'Siguiente', 'Apagar los cuadros']) {
    const { x, width } = await boxOf(button(page, name));
    expect(x >= box.x && x + width <= box.x + box.width, name).toBe(true);
  }
});
