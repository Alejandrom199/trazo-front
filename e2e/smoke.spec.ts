import { expect, test, type Page } from '@playwright/test';

/** Abre la app sin el tutorial encima; la bienvenida queda a la vista. */
async function openWelcome(page: Page) {
  await page.addInitScript(() => localStorage.setItem('trazo.tutorial', 'dismissed'));
  await page.goto('/');
  return page.getByRole('dialog', { name: '¿Qué quieres crear?' });
}

/** De la bienvenida a la galería de tipos, guardados y ejemplos. */
async function openGallery(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Elegir un tipo de diagrama/ }).click();
  return page.getByRole('dialog', { name: 'Nuevo o abrir' });
}

/** Abre la app directamente en un lienzo que no se guarda. */
async function openScratch(page: Page) {
  const welcome = await openWelcome(page);
  await welcome.getByRole('button', { name: /Ir directo al lienzo/ }).click();
  await expect(welcome).toBeHidden();
}

const palette = (page: Page) => page.getByRole('complementary', { name: 'Artefactos' });

async function addTool(page: Page, category: string, tool: string) {
  await palette(page).getByRole('button', { name: category, exact: true }).click();
  await page.getByRole('button', { name: `Agregar ${tool} al lienzo` }).click();
}

/** Abre la app en un diagrama de actividades en blanco, sin el tutorial encima. */
async function openBlankActivity(page: Page) {
  const gallery = await openGallery(page);
  await gallery.getByRole('button', { name: 'Actividades', exact: true }).click();
  await expect(gallery).toBeHidden();
}

const nodes = (page: Page) => page.locator('.react-flow__node');

test('crear un diagrama y agregar una figura desde el menú del lienzo', async ({ page }) => {
  await openBlankActivity(page);
  await expect(nodes(page)).toHaveCount(0);

  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 400, y: 300 } });
  await page.keyboard.press('Enter');

  await expect(nodes(page)).toHaveCount(1);
});

test('el inspector se ordena por alcance', async ({ page }) => {
  await openBlankActivity(page);
  const tabs = page.getByRole('tablist', { name: 'Inspector del diagrama' }).getByRole('tab');
  await expect(tabs).toHaveText(['Elemento', 'Problemas', 'Probar', 'Vínculos']);

  await page.getByRole('tab', { name: 'Probar' }).click();
  await expect(page.getByRole('tablist', { name: 'Cómo probar el diagrama' }).getByRole('tab', { selected: true })).toHaveText('Recorrido');
});

test('la hoja de atajos se abre con ? y se cierra con Escape', async ({ page }) => {
  await openBlankActivity(page);
  await page.locator('.react-flow__pane').click();
  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Atajos de teclado' });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('las pantallas del proyecto tienen dirección y Atrás las cierra', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: /Proyecto de ejemplo/ }).click();

  await page.getByRole('button', { name: 'Proyecto', exact: true }).click();
  await page.getByRole('menuitem', { name: /^Requisitos/ }).click();
  await expect(page).toHaveURL(/#\/requisitos$/);
  const requirements = page.getByRole('dialog').filter({ hasText: 'Requisitos' }).first();
  await expect(requirements).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/$|\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/#/mapa');
  await expect(page.getByRole('dialog').first()).toBeVisible();
});

test('exportar un diagrama a JSON e importarlo de vuelta', async ({ page }, testInfo) => {
  await openBlankActivity(page);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 400, y: 300 } });
  await page.keyboard.press('Enter');
  await expect(nodes(page)).toHaveCount(1);

  await page.getByRole('button', { name: 'Archivo' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Diagrama \(\.json\)/ }).click()]);
  const file = testInfo.outputPath('diagrama.json');
  await download.saveAs(file);

  await page.getByRole('button', { name: 'Archivo' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Importar/ }).click()]);
  await chooser.setFiles(file);

  await expect(page.getByRole('status').filter({ hasText: /import/i })).toBeVisible();
  await expect(nodes(page)).toHaveCount(1);
});

test('el diagrama libre junta formas, ecuaciones y piezas de otros diagramas', async ({ page }) => {
  const gallery = await openGallery(page);
  await gallery.getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  const palette = page.getByRole('complementary', { name: 'Artefactos' });

  await palette.getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');

  // La ecuación se arma en su editor: una estructura y sus cuadritos.
  await palette.getByRole('button', { name: 'Ecuaciones', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva ecuación' }).click();
  const editor = page.getByRole('dialog', { name: 'Editor de ecuaciones' });
  await editor.getByRole('tab', { name: 'Derivadas' }).click();
  await editor.getByRole('button', { name: 'Derivada parcial', exact: true }).click();
  await page.keyboard.type('f');
  await page.keyboard.press('Tab');
  await page.keyboard.type('x');
  await expect(editor.getByRole('textbox', { name: 'LaTeX' })).toHaveValue('\\frac{\\partial f}{\\partial x}');
  await page.keyboard.press('Enter');
  await expect(editor).toHaveCount(0);
  await expect(nodes(page).locator('mfrac')).toHaveCount(1);

  await palette.getByRole('button', { name: 'Otros diagramas' }).click();
  await page.getByText('Clases', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Interfaz al lienzo' }).click();
  await expect(nodes(page)).toHaveCount(3);
});

test('una ecuación soltada sobre una forma queda como una sola pieza con ella', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  const palette = page.getByRole('complementary', { name: 'Artefactos' });
  await palette.getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');
  await palette.getByRole('button', { name: 'Ecuaciones', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Fracción al lienzo' }).click();
  await expect(page.getByRole('dialog', { name: 'Editor de ecuaciones' })).toBeVisible();
  await page.keyboard.type('a');
  await page.keyboard.press('Tab');
  await page.keyboard.type('b');
  await page.keyboard.press('Enter');

  const equation = nodes(page).filter({ has: page.locator('mfrac') });
  const circle = nodes(page).filter({ hasNot: page.locator('mfrac') });
  const centerOf = async (locator: typeof circle) => {
    const box = (await locator.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const drag = async (from: { x: number; y: number }, dx: number, dy: number) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 5 });
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 5 });
    await page.mouse.up();
  };

  // Se aparta, y al volver encima del círculo queda enlazada.
  await drag(await centerOf(equation), 200, 0);
  await expect(page.getByText(/^Enlazado a «/)).toHaveCount(0);
  const away = await centerOf(equation);
  const target = await centerOf(circle);
  await drag(away, target.x - away.x, target.y - away.y);
  await expect(page.getByText(/^Enlazado a «Círculo»/)).toBeVisible();

  // Solo se ve el recuadro del círculo, y sus propiedades muestran la ecuación.
  await expect(page.locator('.react-flow__node.selected')).toHaveCount(1);
  await expect(circle).toHaveClass(/selected/);
  await expect(page.locator('[data-attachment-mark]')).toHaveCount(0);
  const properties = page.getByRole('group', { name: 'Lleva enlazado' });
  await expect(properties.getByRole('textbox', { name: 'Fracción' })).toHaveValue('\\frac{a}{b}');

  // Se arrastra desde la ecuación y se mueven los dos.
  const before = { circle: await centerOf(circle), equation: await centerOf(equation) };
  await drag(before.equation, -120, 100);
  const after = { circle: await centerOf(circle), equation: await centerOf(equation) };
  expect(Math.abs(after.circle.x - before.circle.x)).toBeGreaterThan(50);
  expect(after.equation.x - before.equation.x).toBeCloseTo(after.circle.x - before.circle.x, 0);
  expect(after.equation.y - before.equation.y).toBeCloseTo(after.circle.y - before.circle.y, 0);

  // Doble clic sobre ella abre el editor de la ecuación, no el texto del círculo.
  await page.mouse.dblclick(after.equation.x, after.equation.y);
  await expect(page.getByRole('dialog', { name: 'Editor de ecuaciones' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Desenlazada, el círculo se mueve solo.
  await circle.click({ button: 'right', position: { x: 50, y: 8 } });
  await page.getByRole('menuitem', { name: 'Desenlazar «Fracción»' }).click();
  await drag({ x: after.circle.x, y: after.circle.y - 42 }, 0, -100);
  expect((await centerOf(equation)).y).toBeCloseTo(after.equation.y, 0);
  expect((await centerOf(circle)).y).toBeLessThan(after.circle.y - 50);
});

test('desde las propiedades de una forma se le agrega una ecuación, se alinea y se le da color', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Rectángulo al lienzo' }).click();
  await page.keyboard.press('Escape');

  // Una ecuación que se deja vacía no se queda en el lienzo.
  const editor = page.getByRole('dialog', { name: 'Editor de ecuaciones' });
  const addEquation = page.getByRole('button', { name: 'Agregar ecuación a la forma' });
  await addEquation.click();
  await expect(editor).toBeVisible();
  await expect(nodes(page)).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(nodes(page)).toHaveCount(1);

  // Una matriz: las celdas nuevas traen cuadrito y la barra espaciadora escribe un espacio.
  await addEquation.click();
  await editor.getByRole('tab', { name: 'Matrices' }).click();
  await editor.getByRole('button', { name: 'Vector fila' }).click();
  await page.keyboard.type('a');
  await editor.getByRole('button', { name: '− Columna' }).click();
  await editor.getByRole('button', { name: '+ Fila' }).click();
  await page.keyboard.type('x y');
  await expect(editor.getByRole('textbox', { name: 'LaTeX' })).toHaveValue(String.raw`\begin{bmatrix}\placeholder{} & \placeholder{}\\ x\:y & \placeholder{}\end{bmatrix}`);
  await page.keyboard.press('Enter');

  const equation = nodes(page).filter({ has: page.locator('mtable') });
  const shape = nodes(page).filter({ hasNot: page.locator('mtable') });
  // La primera ecuación tarda en dibujarse: hasta entonces no se distingue de la forma.
  await expect(equation).toHaveCount(1);
  await expect(shape).toHaveClass(/selected/);
  const offset = async () => {
    const outer = (await shape.boundingBox())!;
    const inner = (await equation.boundingBox())!;
    return { left: inner.x - outer.x, right: outer.x + outer.width - inner.x - inner.width };
  };
  const centered = await offset();
  expect(centered.left).toBeCloseTo(centered.right, 0);
  await page.getByRole('radio', { name: 'A la derecha', exact: true }).click();
  await expect.poll(async () => (await offset()).right).toBeCloseTo(8, 0);

  // Sigue alineada a la derecha al ensanchar la forma.
  await page.getByRole('group', { name: 'Lleva enlazado' }).waitFor();
  await page.getByRole('spinbutton').nth(2).fill('260');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await shape.boundingBox())!.width).toBeCloseTo(260, 0);
  expect((await offset()).right).toBeCloseTo(8, 0);

  await page.getByRole('radiogroup', { name: 'Borde' }).getByRole('radio', { name: 'Rojo' }).click();
  await expect(shape.locator('svg').first()).toHaveAttribute('style', /--color-mark-red/);

  // El color también se aplica a las piezas de otros diagramas.
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Otros diagramas' }).click();
  await page.getByText('Clases', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Interfaz al lienzo' }).click();
  await page.keyboard.press('Escape');
  const box = nodes(page).filter({ hasText: '«interface»' }).locator('[style*="--color-shape-fill"] > div').first();
  const backgroundOf = () => box.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.getByRole('radiogroup', { name: 'Relleno' }).getByRole('radio', { name: 'Azul' }).click();
  const blue = await backgroundOf();
  await page.getByRole('radiogroup', { name: 'Relleno' }).getByRole('radio', { name: 'Rojo' }).click();
  expect(blue).not.toBe('rgba(0, 0, 0, 0)');
  expect(await backgroundOf()).not.toBe(blue);
});

test('doble clic en una flecha escribe su texto', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  const palette = page.getByRole('complementary', { name: 'Artefactos' });
  for (const figure of ['Círculo', 'Estrella']) {
    await palette.getByRole('button', { name: 'Formas', exact: true }).click();
    await page.getByRole('button', { name: `Agregar ${figure} al lienzo` }).click();
    await page.keyboard.press('Escape');
    // Cada figura nace en el centro: la primera se aparta para poder unirlas.
    if (figure === 'Círculo') {
      const box = (await nodes(page).first().boundingBox())!;
      await page.mouse.move(box.x + 50, box.y + 50);
      await page.mouse.down();
      await page.mouse.move(box.x + 330, box.y + 50, { steps: 8 });
      await page.mouse.up();
    }
  }
  const circle = (await nodes(page).first().boundingBox())!;
  const star = (await nodes(page).last().boundingBox())!;
  // Su punto de conexión está sobre el trazo, no en el borde de la caja.
  await page.mouse.move(star.x + star.width * 0.825, star.y + star.height / 2);
  await page.mouse.down();
  await page.mouse.move(circle.x + 10, circle.y + 50, { steps: 10 });
  await page.mouse.up();

  // Dos veces: recién creada (seleccionada) y sin seleccionar.
  const line = page.locator('.react-flow__edge-path').first();
  const doubleClickLine = async () => {
    const box = (await line.boundingBox())!;
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  };
  await doubleClickLine();
  await page.getByRole('menuitem', { name: 'Escribir texto' }).click();
  await page.locator('.trazo-edge-label input').fill('envía');
  await page.keyboard.press('Enter');
  await expect(page.locator('.trazo-edge-label')).toHaveText('envía');
  const { x, y, width } = (await line.boundingBox())!;
  await page.mouse.click(x, y - 200);
  await page.mouse.dblclick(x + width - 25, y);
  // Escribir es la primera opción: basta con Enter.
  await page.getByRole('menu').press('Enter');
  await expect(page.locator('.trazo-edge-label input')).toHaveValue('envía');
});

test('una flecha puede quedar con la punta suelta y unirse después a otra forma', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  const palette = page.getByRole('complementary', { name: 'Artefactos' });
  const add = async (figure: string) => {
    await palette.getByRole('button', { name: 'Formas', exact: true }).click();
    await page.getByRole('button', { name: `Agregar ${figure} al lienzo` }).click();
    await page.keyboard.press('Escape');
  };
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
  };
  await add('Círculo');
  const a = (await nodes(page).first().boundingBox())!;
  const middle = { x: a.x + 50, y: a.y + 50 };
  const looseEnd = page.locator('.trazo-loose-end');
  const edge = page.locator('.react-flow__edge');

  // Nace en A y se suelta en el vacío.
  await drag({ x: a.x + 100, y: a.y + 50 }, { x: middle.x + 250, y: middle.y - 120 });
  await expect(edge).toHaveCount(1);
  await expect(looseEnd).toHaveCount(1);
  await expect(page.getByText('«Círculo» → «punta suelta»')).toBeVisible();

  // Sin seleccionar, la punta se agarra y se mueve.
  await page.mouse.click(middle.x, middle.y + 250);
  await drag({ x: middle.x + 250, y: middle.y - 120 }, { x: middle.x + 250, y: middle.y - 200 });
  const tip = (await looseEnd.boundingBox())!;
  expect(Math.abs(tip.y + tip.height / 2 - (middle.y - 200))).toBeLessThan(12);

  // Soltada sobre B queda unida, y la punta suelta desaparece.
  await page.mouse.click(middle.x, middle.y + 250);
  await drag(middle, { x: middle.x - 150, y: middle.y + 100 });
  await add('Estrella');
  await page.mouse.click(middle.x, middle.y + 250);
  await drag({ x: tip.x + tip.width / 2, y: tip.y + tip.height / 2 }, middle);
  await expect(looseEnd).toHaveCount(0);
  await expect(page.getByText('«Círculo» → «Estrella»')).toBeVisible();

  // Y con la flecha seleccionada, su extremo se puede volver a soltar.
  const handle = page.getByTitle('Arrastra este extremo a otro nodo para reconectar la flecha').last();
  const end = (await handle.boundingBox())!;
  await drag({ x: end.x + end.width / 2, y: end.y + end.height / 2 }, { x: middle.x + 200, y: middle.y + 180 });
  await expect(looseEnd).toHaveCount(1);
  await page.keyboard.press('Delete');
  await expect(edge).toHaveCount(0);
  await expect(nodes(page)).toHaveCount(2);
});

test('una flecha queda en el punto de conexión elegido, se invierte y muestra la forma de su tipo', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');
  const a = (await nodes(page).first().boundingBox())!;
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
  };
  // El globo de ayuda pasa el title a aria-label cuando el ratón está encima.
  const endHint = 'Arrastra este extremo a otro nodo para reconectar la flecha';
  const ends = page.locator(`[title="${endHint}"], [aria-label="${endHint}"]`);
  const centerOfEnd = async (index: number) => {
    const box = (await ends.nth(index).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  // Nace en el punto derecho; su origen se lleva al de arriba, soltándolo cerca.
  await drag({ x: a.x + 100, y: a.y + 50 }, { x: a.x + 100, y: a.y - 100 });
  const right = await centerOfEnd(0);
  expect(Math.hypot(right.x - (a.x + 100), right.y - (a.y + 50))).toBeLessThan(3);
  await drag(right, { x: a.x + 56, y: a.y - 8 });
  const top = await centerOfEnd(0);
  expect(Math.hypot(top.x - (a.x + 50), top.y - a.y)).toBeLessThan(3);

  await page.getByRole('button', { name: 'Invertir sentido' }).click();
  await expect(page.getByText('«punta suelta» → «Círculo»')).toBeVisible();
  const tip = await centerOfEnd(1);
  expect(Math.hypot(tip.x - (a.x + 50), tip.y - a.y)).toBeLessThan(3);

  // El tipo se elige viendo su dibujo, también con el teclado.
  const type = page.getByRole('button', { name: 'Tipo de conexión' });
  await type.click();
  await expect(page.getByRole('option', { name: 'Flecha discontinua' }).locator('line')).toHaveAttribute('stroke-dasharray', '4 3');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(type).toHaveText('Línea');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Invertir sentido' })).toHaveCount(0);
});

test('con la cuadrícula visible, la punta suelta queda donde se deja y se alinea con el centro de la forma', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('trazo.tutorial', 'dismissed');
    localStorage.setItem('trazo.theme', 'dark');
    localStorage.setItem('trazo.grid', JSON.stringify({ visible: true, size: 100 }));
  });
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');
  const a = (await nodes(page).first().boundingBox())!;
  const center = a.x + a.width / 2;
  const looseEnd = page.locator('.trazo-loose-end');
  const tip = async () => {
    const box = (await looseEnd.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
  };

  // Desde el punto de arriba, soltada casi encima del centro: queda justo en él.
  await drag({ x: center, y: a.y }, { x: center + 5, y: a.y - 137 });
  expect(Math.abs((await tip()).x - center)).toBeLessThan(1.5);

  // A mitad de una celda, y sin seleccionar antes la flecha.
  await page.mouse.click(center + 250, a.y + 200);
  const free = { x: center + 78, y: a.y - 127 };
  await drag(await tip(), free);
  expect(Math.hypot((await tip()).x - free.x, (await tip()).y - free.y)).toBeLessThan(9);
  await expect(page.getByText('«Círculo» → «punta suelta»')).toBeVisible();

  await drag(await tip(), { x: center - 4, y: a.y - 130 });
  expect(Math.abs((await tip()).x - center)).toBeLessThan(1.5);
});

test('el texto de una flecha puede ser una ecuación', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('trazo.tutorial', 'dismissed');
    localStorage.setItem('trazo.theme', 'dark');
  });
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');
  const circle = (await nodes(page).first().boundingBox())!;
  await page.mouse.move(circle.x + 100, circle.y + 50);
  await page.mouse.down();
  await page.mouse.move(circle.x + 330, circle.y + 50, { steps: 8 });
  await page.mouse.up();

  // Lo que ya estaba escrito pasa a la ecuación.
  const editor = page.getByRole('dialog', { name: 'Editor de ecuaciones' });
  const latex = editor.getByRole('textbox', { name: 'LaTeX' });
  const label = page.locator('.trazo-edge-label');
  await page.getByRole('textbox', { name: 'Texto' }).fill('b');
  await page.keyboard.press('Enter');
  await expect(label).toHaveText('b');
  await page.getByRole('radio', { name: 'Ecuación' }).click();
  await expect(latex).toHaveValue('b');
  await editor.getByRole('button', { name: 'Fracción', exact: true }).click();
  await page.keyboard.type('x');
  await page.keyboard.press('Enter');
  await expect(editor).toBeHidden();
  await expect(label.locator('mfrac')).toHaveCount(1);

  // Doble clic sobre ella la vuelve a abrir; Escape no cambia nada.
  await label.dblclick();
  await expect(latex).toHaveValue(/frac/);
  await page.keyboard.press('Escape');
  await expect(label.locator('mfrac')).toHaveCount(1);

  // Con «bi» escrito, la «i» seleccionada baja a subíndice, y después se le pone un superíndice.
  await label.dblclick();
  await latex.fill('bi');
  await editor.locator('.trazo-math-field').focus();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+ArrowLeft');
  await editor.getByRole('button', { name: 'Subíndice', exact: true }).click();
  await editor.getByRole('button', { name: 'Superíndice', exact: true }).click();
  await page.keyboard.type('2');
  await expect(latex).toHaveValue('b_{i}^2');
  await page.keyboard.press('Enter');
  await expect(label.locator('msubsup')).toHaveCount(1);

  await page.getByRole('radio', { name: 'Texto', exact: true }).click();
  await expect(label.locator('math')).toHaveCount(0);

  // El texto de la flecha también se puede espaciar.
  const compact = (await label.boundingBox())!.width;
  await page.getByRole('slider', { name: 'Espaciado entre letras' }).press('End');
  await expect.poll(async () => (await label.boundingBox())!.width).toBeGreaterThan(compact * 1.3);
});

test('el espaciado entre letras se ajusta con una barra, en vivo y en un solo paso de deshacer', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('trazo.tutorial', 'dismissed');
    localStorage.setItem('trazo.theme', 'dark');
  });
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Ecuaciones', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva ecuación' }).click();
  const editor = page.getByRole('dialog', { name: 'Editor de ecuaciones' });
  await editor.getByRole('textbox', { name: 'LaTeX' }).fill('\\hat{y}=\\sum w_{ij}x_j+b_i');
  await editor.getByRole('button', { name: 'Listo' }).click();
  await expect(editor).toHaveCount(0);

  const equation = nodes(page).first();
  await expect(equation.locator('.katex-accent')).toHaveCount(1);

  const width = async () => (await equation.boundingBox())!.width;
  const normal = await width();
  /** Cuánto se aparta el gorro de su letra. */
  const hatShift = () =>
    equation.locator('.katex-accent').evaluate((accent) => accent.querySelector('.accent-body .mord')!.getBoundingClientRect().left - accent.querySelector('.mathnormal')!.getBoundingClientRect().left);
  const normalShift = await hatShift();
  const slider = page.getByRole('slider', { name: 'Espaciado entre letras' });
  const track = (await slider.boundingBox())!;
  await page.mouse.move(track.x + track.width * 0.1, track.y + track.height / 2);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.5, track.y + track.height / 2, { steps: 6 });
  // Sin soltar todavía, la ecuación ya se ha separado y su caja la acompaña.
  await expect.poll(width).toBeGreaterThan(normal * 1.3);
  await page.mouse.up();
  expect(Math.abs((await hatShift()) - normalShift)).toBeLessThan(1.5);

  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(slider).toHaveValue('0');
  await expect.poll(width).toBe(normal);
});

test('en el menú del lienzo cada miniatura se queda en su sitio', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } });
  const menu = page.getByRole('menu', { name: 'Agregar artefacto' });
  // El rombo de «Decisión» salía del tamaño de toda la lista.
  await menu.getByRole('option', { name: /^Decisión/ }).last().scrollIntoViewIfNeeded();
  const oversized = await menu.locator('.trazo-figure').evaluateAll((figures) =>
    figures.filter((figure) => {
      const box = figure.getBoundingClientRect();
      return [...figure.querySelectorAll('*')].some((part) => part.getBoundingClientRect().width > box.width * 2);
    }).length,
  );
  expect(oversized).toBe(0);
});

test('doble clic divide una flecha en dos tramos, cada uno con lo suyo, y se vuelven a unir', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('trazo.tutorial', 'dismissed');
    localStorage.setItem('trazo.theme', 'dark');
  });
  await (await openGallery(page)).getByRole('button', { name: 'Diagrama libre', exact: true }).click();
  await page.getByRole('complementary', { name: 'Artefactos' }).getByRole('button', { name: 'Formas', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');
  const circle = (await nodes(page).first().boundingBox())!;
  const y = circle.y + 50;
  await page.mouse.move(circle.x + 100, y);
  await page.mouse.down();
  await page.mouse.move(circle.x + 420, y, { steps: 8 });
  await page.mouse.up();

  const lines = page.locator('.react-flow__edge-path');
  const texts = page.locator('.trazo-edge-label');
  const writeAt = async (x: number, lineY: number, text: string) => {
    await page.mouse.dblclick(x, lineY);
    await page.getByRole('menuitem', { name: 'Escribir texto' }).click();
    await page.locator('.trazo-edge-label input').fill(text);
    await page.keyboard.press('Enter');
  };
  await page.mouse.dblclick(circle.x + 260, y);
  await page.getByRole('menuitem', { name: 'Dividir aquí' }).click();
  await expect(lines).toHaveCount(2);
  await writeAt(circle.x + 160, y, 'salida');
  await writeAt(circle.x + 350, y, 'peso');
  await expect(texts).toHaveText(['salida', 'peso']);

  // El segundo tramo cambia de color y el primero no.
  await page.getByRole('radio', { name: 'Azul' }).click();
  const colors = await lines.evaluateAll((paths) => paths.map((path) => getComputedStyle(path).stroke));
  expect(colors[0]).not.toBe(colors[1]);

  // La unión se arrastra y los dos tramos la siguen.
  const before = await lines.evaluateAll((paths) => paths.map((path) => path.getAttribute('d')));
  await page.mouse.move(circle.x + 260, y);
  await page.mouse.down();
  await page.mouse.move(circle.x + 260, y + 120, { steps: 6 });
  await page.mouse.up();
  const after = await lines.evaluateAll((paths) => paths.map((path) => path.getAttribute('d')));
  expect(after[0]).not.toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
  await expect(lines).toHaveCount(2);

  // Con Shift, pulsado a mitad del arrastre, vuelve a la recta entre sus extremos.
  await page.mouse.move(circle.x + 260, y + 120);
  await page.mouse.down();
  await page.mouse.move(circle.x + 200, y + 80, { steps: 4 });
  await page.keyboard.down('Shift');
  const heights = () => lines.evaluateAll((paths) => paths.map((path) => path.getBoundingClientRect().height));
  await expect.poll(async () => Math.max(...(await heights()))).toBeLessThan(1);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  expect(Math.max(...(await heights()))).toBeLessThan(1);

  await page.getByRole('button', { name: 'Unir con el tramo anterior' }).click();
  await expect(lines).toHaveCount(1);
  await expect(nodes(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(lines).toHaveCount(2);

  // También con doble clic en la unión.
  await page.mouse.dblclick(circle.x + 200, y);
  await expect(lines).toHaveCount(1);
});

test('la bienvenida deja ir directo al lienzo, que no se guarda hasta que se pide', async ({ page }) => {
  await openScratch(page);
  await addTool(page, 'Formas', 'Círculo');
  await page.keyboard.press('Escape');
  // Al recargar, el navegador pregunta si se quiere perder lo dibujado: se acepta.
  page.on('dialog', (dialog) => dialog.accept());
  const welcome = page.getByRole('dialog', { name: '¿Qué quieres crear?' });
  const continueSaved = welcome.getByRole('button', { name: /Continuar con «Lienzo rápido»/ });
  // Más que lo que tarda el guardado automático.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(welcome).toBeVisible();
  await expect(continueSaved).toHaveCount(0);

  await welcome.getByRole('button', { name: /Ir directo al lienzo/ }).click();
  await expect(nodes(page)).toHaveCount(0);
  await addTool(page, 'Formas', 'Círculo');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Sin guardar/ }).click();
  await expect(page.getByRole('button', { name: /Sin guardar/ })).toHaveCount(0);
  await page.waitForTimeout(500);
  await page.reload();
  await continueSaved.click();
  await expect(nodes(page)).toHaveCount(1);
});

test('un diagrama con notación trae las herramientas generales aparte, y no cuentan como parte del modelo', async ({ page }) => {
  await openBlankActivity(page);
  const general = palette(page).getByRole('group', { name: 'Herramientas generales' });
  await expect(general.getByRole('button')).toHaveText(['Formas', 'Texto', 'Ecuaciones', 'Anotación', 'Líneas y flechas'], { useInnerText: true });
  const problems = page.getByRole('tab', { name: 'Problemas' });
  const before = await problems.innerText();
  await general.getByRole('button', { name: 'Formas' }).click();
  await page.getByRole('button', { name: 'Agregar Círculo al lienzo' }).click();
  await page.keyboard.press('Escape');
  await expect(nodes(page)).toHaveCount(1);
  expect(await problems.innerText()).toBe(before);
});

test('relleno y borde admiten un color hex o rgba escrito a mano', async ({ page }) => {
  await openScratch(page);
  await addTool(page, 'Formas', 'Rectángulo');
  await page.keyboard.press('Escape');
  const shape = nodes(page).locator('svg').first();

  const fill = page.getByRole('textbox', { name: 'Relleno en hex o rgba' });
  await fill.fill('#112233');
  await fill.press('Enter');
  await expect(shape).toHaveCSS('fill', 'rgb(17, 34, 51)');
  const stroke = page.getByRole('textbox', { name: 'Borde en hex o rgba' });
  await stroke.fill('rgba(255, 0, 0, 0.5)');
  await stroke.press('Enter');
  await expect(shape).toHaveCSS('stroke', 'rgba(255, 0, 0, 0.5)');

  await fill.fill('morado');
  await fill.press('Enter');
  await expect(page.getByText('Ese color no es válido', { exact: false })).toBeVisible();
  await expect(shape).toHaveCSS('fill', 'rgb(17, 34, 51)');
});

test('un texto lleva formato, saltos de línea con Enter y ecuaciones intercaladas', async ({ page }) => {
  await openScratch(page);
  await addTool(page, 'Texto', 'Texto');
  const field = nodes(page).getByRole('textbox');
  await expect(field).toBeFocused();
  await page.keyboard.type('El total ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('sube');
  await page.keyboard.press('Control+b');
  await page.keyboard.press('Enter');
  await page.keyboard.type('cuando ');
  await page.getByRole('button', { name: 'Ecuación', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Editor de ecuaciones' });
  await expect(editor).toBeVisible();
  await expect(editor.locator('.trazo-math-field')).toBeFocused();
  await page.keyboard.type('x=2');
  await page.keyboard.press('Enter');
  await expect(editor).toHaveCount(0);
  await page.keyboard.type('es par');
  await page.getByRole('button', { name: 'Alineación: derecha' }).click();
  await page.getByRole('button', { name: 'Listo' }).click();

  await expect(field).toHaveCount(0);
  const node = nodes(page).first();
  await expect(node.locator('.font-semibold')).toHaveText('sube');
  await expect(node.locator('.katex')).toHaveCount(1);
  expect(await node.locator('.whitespace-pre-wrap').first().evaluate((element) => element.textContent)).toMatch(/^El total sube\ncuando .* es par$/s);
  await expect(node.locator('.trazo-node-body > div').first()).toHaveCSS('text-align', 'right');
});
