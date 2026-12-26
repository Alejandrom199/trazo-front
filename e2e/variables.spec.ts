import { expect, test, type Page } from '@playwright/test';
import { addTool, boxOf, connect, exportImage, nodes, openBlankActivity, openGallery, openSampleProject, openScratch, place } from './helpers';

/** Variables del diagrama de actividades: declararlas, decir cuándo cambian, enlazarlas a una decisión y verlas en el recorrido. */

const values = (page: Page) => page.getByRole('region', { name: 'Valores de las variables' });
const button = (page: Page, name: string | RegExp, exact = false) => page.getByRole('button', { name, exact });

async function openExample(page: Page, title: RegExp) {
  await (await openGallery(page)).getByRole('button', { name: /^Ejemplos/ }).click();
  const examples = page.getByRole('dialog', { name: 'Ejemplos' });
  await examples.getByRole('tab', { name: /^Actividades/ }).click();
  await examples.getByRole('button', { name: title }).click();
  await expect(examples).toBeHidden();
}
const openLoginExample = (page: Page) => openExample(page, /Inicio de sesión con 3 intentos/);

test('el recorrido cuenta los intentos, muestra los valores y bloquea la cuenta al tercero', async ({ page }) => {
  await openLoginExample(page);
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  await expect(values(page)).toContainText('intentos0');
  for (const attempt of [1, 2, 3]) {
    await button(page, 'Hasta decidir').click();
    await button(page, /^\[no\]/).click();
    await expect(values(page)).toContainText(`de ${attempt - 1} a ${attempt}`);
    await button(page, 'Hasta decidir').click();
    await expect(page.getByText(`intentos vale ${attempt}.`, { exact: true })).toBeVisible();
    if (attempt === 1) {
      // Atrás devuelve también los valores.
      await button(page, 'Atrás').click();
      await button(page, 'Atrás').click();
      await expect(values(page)).toContainText('intentos0');
      await button(page, /^\[no\]/).click();
      await button(page, 'Hasta decidir').click();
    }
    await button(page, 'Siguiente').click();
  }
  await button(page, 'Hasta decidir').click();
  await expect(page.getByText('El proceso termina en el final de actividad «cuenta bloqueada».')).toBeVisible();

  await page.getByRole('tab', { name: 'Escenarios' }).click();
  await expect(page.getByRole('heading', { name: /Caminos posibles/ })).toHaveText('Caminos posibles 2');
  // Recuperada la clave, en la otra vuelta entra a la primera.
  await expect(page.getByRole('listitem').filter({ hasText: 'credencialesValidas vale sí' })).toContainText('sesión abierta');
});

/** El panel que despliega el botón «Variables» y, dentro, la tarjeta de la decisión seleccionada. */
const panel = (page: Page) => page.getByRole('region', { name: 'Variables del diagrama' });
const decision = (page: Page) => page.getByRole('region', { name: 'Cómo decide' });
const chips = (page: Page) => page.locator('[data-variable-chip]');

test('crear una variable, decir cuándo cambia, renombrarla y conservarla al recargar', async ({ page }) => {
  await openBlankActivity(page);
  await expect(panel(page)).toHaveCount(0);
  await button(page, 'Variables', true).click();
  await panel(page).getByRole('button', { name: 'Agregar variable' }).click();
  await panel(page).getByLabel('Nombre de variable1').fill('mi total');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('alert')).toContainText('sin espacios');
  await panel(page).getByLabel('Nombre de variable1').fill('total');
  await page.keyboard.press('Enter');
  await panel(page).getByLabel('Valor inicial de total').fill('2,5');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByLabel('Valor inicial de total')).toHaveValue('2.5');
  // Sin figuras no hay nada que la pueda cambiar.
  await expect(panel(page).getByRole('button', { name: 'Agregar un cambio' })).toHaveCount(0);

  await place(page, 'Acciones', 'Acción', { x: -200, y: 120 });
  await panel(page).getByRole('button', { name: 'Agregar un cambio' }).click();
  await expect(panel(page).getByLabel('Cuándo cambia', { exact: true })).toContainText('pasa por «');
  await panel(page).getByLabel('Qué le pasa').selectOption('pasa a valer');
  await panel(page).getByLabel('Valor del cambio de total').fill('total * "dos"');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('alert')).toBeVisible();
  await panel(page).getByLabel('Valor del cambio de total').fill('total * 2');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('alert')).toHaveCount(0);

  await panel(page).getByLabel('Nombre de total').fill('suma');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByLabel('Valor del cambio de suma')).toHaveValue('suma * 2');

  // Sin la figura, el cambio queda señalado; deshacer lo recupera.
  await place(page, 'Acciones', 'Acción', { x: -200, y: -120 });
  await nodes(page).first().click();
  await page.keyboard.press('Delete');
  await expect(panel(page).getByRole('alert')).toContainText('ya no está en el diagrama');
  await page.getByRole('tab', { name: 'Problemas' }).click();
  await expect(page.getByText(/ya no existe la figura que lo provocaba/)).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(panel(page).getByRole('alert')).toHaveCount(0);

  await page.waitForTimeout(1200);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, /^Continuar con/).click();
  await expect(panel(page)).toHaveCount(0);
  // Junto a la figura va un botón con el nombre, que abre la variable.
  await expect(chips(page)).toHaveText(/suma/);
  await expect(chips(page).getByText('suma pasa a valer suma * 2')).toBeHidden();
  await chips(page).click();
  await expect(panel(page).getByLabel('Valor del cambio de suma')).toHaveValue('suma * 2');
  await expect(panel(page).getByLabel('Valor inicial de suma')).toHaveValue('2.5');

  // En la imagen no hay botón que pulsar: ahí se lee el cambio completo.
  expect((await exportImage(page, 'SVG')).toString()).toContain('suma pasa a valer suma * 2');
});

test('enlazar una decisión arma sus caminos, que se pueden cambiar o volver a elegir a mano', async ({ page }) => {
  await openBlankActivity(page);
  const decide = await place(page, 'Control', 'Nodo de decisión', { x: -200, y: 0 });
  await connect(page, decide, await place(page, 'Acciones', 'Acción', { x: 60, y: -130 }));
  await connect(page, decide, await place(page, 'Acciones', 'Acción', { x: 60, y: 130 }));

  await button(page, 'Variables', true).click();
  await panel(page).getByRole('button', { name: 'Agregar variable' }).click();
  await panel(page).getByLabel('Tipo de variable1').selectOption('Sí / no');
  await panel(page).getByLabel('Enlazar una decisión a variable1').selectOption({ index: 1 });
  // La decisión queda seleccionada, con sus dos casos puestos y señalada en el lienzo.
  await expect(decision(page).getByLabel('Decide según')).toHaveValue('variable1');
  expect((await decision(page).getByLabel('En qué caso').evaluateAll((selects) => selects.map((select) => (select as HTMLSelectElement).value))).sort()).toEqual(['no', 'sí']);
  await expect(page.locator('[data-edge-label]')).toHaveText(['[sí]', '[no]']);

  // Con un número, cada camino pide su comparación; lo escrito se puede cambiar.
  await panel(page).getByLabel('Tipo de variable1').selectOption('Número');
  await decision(page).getByLabel('En qué caso').first().selectOption('menor que');
  await decision(page).getByLabel('Valor del caso').first().fill('3');
  await page.keyboard.press('Enter');
  await decision(page).getByLabel('En qué caso').nth(1).selectOption('cualquier otro caso');
  await expect(page.locator('[data-edge-label]')).toHaveText(['[variable1 < 3]', '[else]']);

  await decision(page).getByLabel('Decide según').selectOption('Ninguna, elijo yo');
  await expect(decision(page).getByLabel('En qué caso')).toHaveCount(0);
  await expect(decision(page)).toContainText('eliges tú el camino');
});

test('en el recorrido, el panel dice cuánto vale cada variable y por qué valores pasó', async ({ page }) => {
  await openLoginExample(page);
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  for (const attempt of [1, 2]) {
    await button(page, 'Hasta decidir').click();
    await button(page, /^\[no\]/).click();
    await button(page, 'Hasta decidir').click();
    await expect(page.getByText(`intentos vale ${attempt}.`, { exact: true })).toBeVisible();
    await button(page, 'Siguiente').click();
  }
  await button(page, 'Variables (2)').click();
  await panel(page).getByRole('button', { name: /^intentos.*ahora 2/ }).click();
  await expect(panel(page)).toContainText('Ahora vale 2. Antes: 0, 1');
  // Al desplegarla se señala lo que la cambia y lo que decide con ella.
  await expect(page.locator('.react-flow__node.trazo-highlight')).toHaveCount(3);
  await expect(page.locator('.react-flow__edge.trazo-highlight')).toHaveCount(2);
  await panel(page).getByRole('button', { name: '¿Quedan intentos?' }).click();
  await expect(decision(page).getByLabel('Valor del caso')).toHaveValue('3');
  await panel(page).getByRole('button', { name: 'Agregar otro cambio' }).click();
  await expect(panel(page).getByLabel('Cuándo cambia', { exact: true })).toHaveCount(4);
});

/** Un diagrama de actividades guardado con una versión anterior de la app. */
const oldFigure = (id: string, artifactType: string, x: number, y: number, label = '', props = {}) =>
  ({ id, artifactType, label, position: { x, y }, size: { width: 140, height: 60 }, parentId: null, props, notes: '', locked: false });
const oldFlow = (sourceId: string, targetId: string, guard: string | null = null) =>
  ({ id: `${sourceId}-${targetId}`, artifactType: 'controlFlow', sourceId, targetId, guard, label: '', routing: 'orthogonal', waypoints: [], props: {} });
const oldDiagram = (content: object) =>
  ({ id: 'anterior', name: 'Anterior', description: '', diagramType: 'activity', templateId: null, createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z', groups: [], ...content });

async function openOld(page: Page, diagram: object) {
  await openBlankActivity(page);
  await button(page, 'Archivo').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Importar/ }).click()]);
  await chooser.setFiles({ name: 'anterior.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(diagram)) });
}

test('un diagrama con el formato anterior se abre con sus asignaciones convertidas en cambios', async ({ page }) => {
  await openOld(page, oldDiagram({
    schemaVersion: 6,
    nodes: [oldFigure('i', 'initialNode', 0, 0), oldFigure('a', 'action', 0, 120, 'Cobrar', { assignments: 'total = total + 5' }), oldFigure('f', 'activityFinal', 0, 260)],
    edges: [oldFlow('i', 'a'), oldFlow('a', 'f')],
    variables: [{ name: 'total', type: 'number', initial: 1 }],
  }));
  await chips(page).click();
  await expect(panel(page).getByLabel('Cuándo cambia', { exact: true })).toContainText('pasa por «Cobrar»');
  await expect(panel(page).getByLabel('Qué le pasa')).toHaveValue('add');
  await expect(panel(page).getByLabel('Valor del cambio de total')).toHaveValue('5');
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  await button(page, 'Siguiente').click();
  await expect(values(page)).toContainText('de 1 a 6');
});

test('un diagrama creado antes de que existieran las variables las usa como uno nuevo', async ({ page }) => {
  await openOld(page, oldDiagram({
    schemaVersion: 5,
    nodes: [oldFigure('i', 'initialNode', 0, 0), oldFigure('v', 'action', 0, 120, 'Validar la tarjeta'), oldFigure('d', 'decision', 0, 260, '¿Aprobado?'), oldFigure('si', 'activityFinal', 0, 420, 'pago aprobado'), oldFigure('no', 'activityFinal', 260, 260, 'pago rechazado')],
    edges: [oldFlow('i', 'v'), oldFlow('v', 'd'), oldFlow('d', 'no', 'rechazado'), oldFlow('d', 'si', 'aprobado')],
  }));
  await button(page, 'Variables', true).click();
  await panel(page).getByRole('button', { name: 'Agregar variable' }).click();
  await panel(page).getByLabel('Tipo de variable1').selectOption('Texto');
  await panel(page).getByLabel('Enlazar una decisión a variable1').selectOption({ label: '¿Aprobado?' });
  // Lo que decían sus flechas pasa a ser el valor que tiene que tener la variable.
  await expect(decision(page).getByLabel('Valor del caso')).toHaveCount(2);
  await expect(page.locator('[data-edge-label]')).toHaveText(['[variable1 = "rechazado"]', '[variable1 = "aprobado"]']);
  await panel(page).getByRole('button', { name: 'Agregar un cambio' }).click();
  await panel(page).getByLabel('Cuándo cambia', { exact: true }).selectOption({ label: 'pasa por «Validar la tarjeta»' });
  await panel(page).getByLabel('Valor del cambio de variable1').fill('aprobado');
  await page.keyboard.press('Enter');
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  for (let step = 0; step < 4; step += 1) await button(page, 'Siguiente').click();
  await expect(page.getByText(/termina en el final de actividad «pago aprobado»/)).toBeVisible();
});

test('en el celular, el panel de variables cabe entero y el inspector no lo tapa', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openLoginExample(page);
  await button(page, 'Mostrar inspector').click();
  await button(page, 'Ver las variables del diagrama (2)').click();
  const { x, y, width, height } = await boxOf(panel(page));
  expect(x >= 0 && x + width <= 360 && y + height <= 740).toBe(true);
  await panel(page).getByRole('button', { name: 'Agregar variable' }).click();
  await expect(panel(page).getByLabel('Nombre de variable3')).toBeVisible();
});

/** Sigue el recorrido hasta el final, sin entrar en subprocesos y respondiendo que sí a lo que pregunte. */
async function walkToEnd(page: Page) {
  const next = button(page, 'Siguiente', true).or(button(page, 'Seguir sin entrar', true)).or(button(page, /^\[sí\]/));
  for (let step = 0; step < 30 && !(await page.getByText('Recorrido terminado').isVisible()); step += 1) await next.and(page.locator(':enabled')).last().click();
  await expect(page.getByText('Recorrido terminado')).toBeVisible();
}

test('otra vuelta repite el proceso con los valores que quedaron, hasta agotar el stock', async ({ page }) => {
  await openExample(page, /^Pedido en línea/);
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  await expect(button(page, 'Otra vuelta')).toHaveCount(0);
  for (const [round, left] of [[2, 1], [3, 0]]) {
    await walkToEnd(page);
    await expect(page.getByText(`La vuelta ${round} empieza con los valores de ahora:`)).toBeVisible();
    await button(page, 'Otra vuelta').click();
    await expect(page.getByText(`Vuelta ${round}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`Empieza la vuelta ${round} de «Pedido en línea»: stock vale ${left}, pagoAprobado vale sí.`)).toBeVisible();
    await expect(values(page)).toContainText(`stock${left}`);
  }
  await walkToEnd(page);
  await expect(page.getByText(/se ejecuta «Ver aviso de falta de stock»/)).toBeVisible();

  // Atrás deshace también la vuelta, y Reiniciar vuelve a la primera con el valor inicial.
  await button(page, 'Otra vuelta').click();
  await expect(page.getByText('Vuelta 4', { exact: true })).toBeVisible();
  await button(page, 'Atrás').click();
  await expect(page.getByText('Vuelta 3', { exact: true })).toBeVisible();
  await button(page, 'Reiniciar').click();
  await expect(values(page)).toContainText('stock2');
  await expect(page.getByText(/^Vuelta \d/)).toHaveCount(0);
});

test('Escenarios lista también los caminos que aparecen al dar otra vuelta, y se recorren desde ella', async ({ page }) => {
  await openExample(page, /^Pedido en línea/);
  await page.getByRole('tab', { name: 'Probar' }).click();
  await page.getByRole('tab', { name: 'Escenarios' }).click();
  await expect(page.getByRole('heading', { name: /Caminos posibles/ })).toHaveText('Caminos posibles 3');
  await expect(page.getByRole('heading', { name: /Al dar otra vuelta/ })).toHaveText('Al dar otra vuelta 1');
  const later = page.getByRole('listitem').filter({ hasText: 'Vuelta 3, cuando stock vale 0' });
  await expect(later).toContainText('stock = 0');
  // La cobertura sigue midiendo la primera vuelta, que es lo que un caso de prueba puede repetir.
  await expect(page.getByRole('region', { name: 'Cobertura de los casos de prueba' })).toContainText('0 de 5');
  await later.getByRole('button', { name: 'Recorrer' }).click();
  await expect(page.getByText('Vuelta 3', { exact: true })).toBeVisible();
  await expect(page.getByText('Recorrido terminado')).toBeVisible();
  await expect(page.getByText(/se ejecuta «Ver aviso de falta de stock»/)).toBeVisible();
});

test('sin stock no se puede seguir por «stock > 0», y el stock nunca baja de 0', async ({ page }) => {
  await openExample(page, /^Pedido en línea/);
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  for (let round = 1; round < 3; round += 1) {
    await walkToEnd(page);
    await button(page, 'Otra vuelta').click();
  }
  const soldOut = button(page, /^\[stock = 0\]/);
  while (!(await soldOut.isVisible())) await button(page, 'Siguiente', true).click();
  await expect(page.getByText('Deciden las variables')).toBeVisible();
  await expect(soldOut).toContainText('Se cumple');
  const inStock = button(page, /^\[stock > 0\]/);
  await expect(inStock).toContainText('No se cumple');
  await expect(inStock).toBeDisabled();
  await button(page, 'Siguiente', true).click();
  await expect(page.getByText(/se ejecuta «Ver aviso de falta de stock»/)).toBeVisible();
  await expect(values(page)).toContainText('stock0');
});

test('sin sus variables, un ejemplo se responde a mano y no ofrece otra vuelta hasta que tiene una', async ({ page }) => {
  await openSampleProject(page);
  await button(page, 'Variables (1)').click();
  await panel(page).getByRole('button', { name: /^disponible/ }).click();
  await panel(page).getByRole('button', { name: 'Quitar disponible' }).click();
  await button(page, 'Cerrar variables').click();
  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  const next = button(page, 'Siguiente', true).or(button(page, 'Seguir sin entrar', true));
  while (!(await button(page, /^\[no\]/).isVisible())) await next.and(page.locator(':enabled')).click();
  await expect(page.getByText('¿Por dónde sigue?')).toBeVisible();
  await expect(button(page, /^\[no\]/)).toBeEnabled();
  await walkToEnd(page);
  const savedCase = page.getByText(/caso de prueba/);
  await expect(savedCase).toBeVisible();
  await expect(button(page, 'Otra vuelta')).toHaveCount(0);

  await button(page, 'Variables', true).click();
  await panel(page).getByRole('button', { name: 'Agregar variable' }).click();
  await button(page, 'Reiniciar').click();
  await walkToEnd(page);
  await expect(savedCase).toBeVisible();
  await button(page, 'Otra vuelta').click();
  await walkToEnd(page);
  // Un caso de prueba empieza en los valores iniciales: una vuelta posterior no se puede guardar.
  await expect(button(page, 'Otra vuelta')).toBeVisible();
  await expect(savedCase).toHaveCount(0);
});

test('un lienzo libre no ofrece variables', async ({ page }) => {
  await openScratch(page);
  await expect(page.getByText('Nada seleccionado')).toBeVisible();
  await expect(button(page, /^Variables/)).toHaveCount(0);
});
