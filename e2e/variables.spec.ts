import { expect, test, type Page } from '@playwright/test';
import { addTool, nodes, openBlankActivity, openGallery, openScratch } from './helpers';

/** Variables del diagrama de actividades: declararlas, asignarlas y verlas decidir en el recorrido. */

const values = (page: Page) => page.getByRole('region', { name: 'Valores de las variables' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test('el recorrido cuenta los intentos, muestra los valores y bloquea la cuenta al tercero', async ({ page }) => {
  await (await openGallery(page)).getByRole('button', { name: /^Ejemplos/ }).click();
  const examples = page.getByRole('dialog', { name: 'Ejemplos' });
  await examples.getByRole('tab', { name: /^Actividades/ }).click();
  await examples.getByRole('button', { name: /Inicio de sesión con 3 intentos/ }).click();
  await expect(examples).toBeHidden();

  await page.getByRole('tab', { name: 'Probar' }).click();
  await button(page, 'Empezar recorrido').click();
  await expect(values(page)).toContainText('intentos0');
  for (const attempt of [1, 2, 3]) {
    await button(page, 'Hasta decidir').click();
    await button(page, /^\[no\]/).click();
    await expect(values(page)).toContainText(`${attempt - 1} → ${attempt}`);
    await button(page, 'Hasta decidir').click();
    await expect(page.getByText(`intentos vale ${attempt} y máximo vale 3.`, { exact: true })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: /Caminos posibles/ })).toHaveText('Caminos posibles 4');
});

test('crear una variable, asignarla en una acción, renombrarla y conservarla al recargar', async ({ page }) => {
  await openBlankActivity(page);
  const list = page.getByRole('region', { name: 'Variables del diagrama' });
  await list.getByRole('button', { name: 'Agregar variable' }).click();
  await list.getByLabel('Nombre de variable1').fill('mi total');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('alert')).toContainText('sin espacios');
  await list.getByLabel('Nombre de variable1').fill('total');
  await page.keyboard.press('Enter');
  await list.getByLabel('Valor inicial de total').fill('2,5');
  await page.keyboard.press('Enter');
  await expect(list.getByLabel('Valor inicial de total')).toHaveValue('2.5');

  await addTool(page, 'Acciones', 'Acción');
  await page.keyboard.press('Escape');
  await nodes(page).first().click();
  const assignments = page.getByLabel(/^Asignaciones/);
  await assignments.fill('total = total * 2');
  await assignments.blur();
  await expect(nodes(page).first()).toContainText('total = total * 2');

  await button(page, 'Ver las variables del diagrama (1)').click();
  await list.getByLabel('Nombre de total').fill('suma');
  await page.keyboard.press('Enter');
  await expect(nodes(page).first()).toContainText('suma = suma * 2');

  // Sin la variable, la asignación queda señalada; deshacer la recupera.
  await list.getByRole('button', { name: 'Quitar suma' }).click();
  await page.getByRole('tab', { name: 'Problemas' }).click();
  await expect(page.getByText(/«suma» no está entre las variables del diagrama/)).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(page.getByText(/«suma» no está entre las variables del diagrama/)).toBeHidden();

  await page.getByRole('tab', { name: 'Elemento' }).click();
  await page.waitForTimeout(1200);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(nodes(page).first()).toContainText('suma = suma * 2');
  await expect(list.getByLabel('Valor inicial de suma')).toHaveValue('2.5');
});

test('un lienzo libre no ofrece variables', async ({ page }) => {
  await openScratch(page);
  await expect(page.getByText('Nada seleccionado')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Variables del diagrama' })).toHaveCount(0);
});
