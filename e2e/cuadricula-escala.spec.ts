import { expect, test } from '@playwright/test';
import { addTool, boxOf, drag, nodes, openScratch } from './helpers';

test('al redimensionar con la cuadrícula visible, los bordes se ajustan a las líneas de la celda', async ({ page }) => {
  await openScratch(page);

  // Activar cuadrícula de 100 px.
  await page.getByRole('button', { name: /Cuadrícula/ }).click();
  await page.getByRole('switch', { name: 'Mostrar cuadrícula' }).click();
  const sizeInput = page.getByLabel('Tamaño de celda en píxeles');
  await sizeInput.fill('100');
  await sizeInput.press('Enter');
  await page.keyboard.press('Escape');

  await addTool(page, 'Formas', 'Rectángulo');
  await page.keyboard.press('Escape');
  const rect = nodes(page).first();
  await rect.click();

  const inspector = page.getByRole('complementary', { name: 'Inspector' });
  const xInput = inspector.locator('input[type="number"]').nth(0);
  const wInput = inspector.locator('input[type="number"]').nth(2);

  // Arrastrar el tirador derecho un poco (+65 px): el borde derecho (x + width) debe caer en múltiplo exacto de 100.
  const rightHandle = rect.locator('.react-flow__resize-control.bottom.right.handle');
  await expect(rightHandle).toBeVisible();
  await page.waitForTimeout(250);
  const beforeW = Number(await wInput.inputValue());
  const handleBox = await boxOf(rightHandle);
  const start = { x: handleBox.x + handleBox.width / 2, y: handleBox.y + handleBox.height / 2 };
  await drag(page, start, { x: start.x + 125, y: start.y });

  const x = Number(await xInput.inputValue());
  const w = Number(await wInput.inputValue());
  expect(w).toBeGreaterThan(beforeW);
  expect((x + w) % 100).toBe(0);

  // Arrastrar de nuevo +100 px: salta a la siguiente línea vertical de 100 px.
  const handleBox2 = await boxOf(rightHandle);
  const start2 = { x: handleBox2.x + handleBox2.width / 2, y: handleBox2.y + handleBox2.height / 2 };
  await drag(page, start2, { x: start2.x + 100, y: start2.y });

  const x2 = Number(await xInput.inputValue());
  const w2 = Number(await wInput.inputValue());
  expect((x2 + w2) % 100).toBe(0);
  expect(x2 + w2).toBeGreaterThan(x + w);
});
