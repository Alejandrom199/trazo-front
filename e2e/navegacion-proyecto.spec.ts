import { expect, test } from '@playwright/test';
import { openSampleProject } from './helpers';

test('permite recorrer los diagramas del proyecto con anterior/siguiente y ver carpeta/tema', async ({ page }) => {
  await openSampleProject(page);

  const nav = page.getByRole('navigation', { name: 'Navegación de diagramas del proyecto' });
  await expect(nav).toBeVisible();

  // Ocultar el panel lateral del proyecto: la barra compacta sigue mostrando contexto y botones.
  await page.getByRole('button', { name: 'Ocultar navegador del proyecto' }).click();
  await expect(nav).toBeVisible();

  const initialText = (await nav.textContent()) ?? '';
  expect(initialText).toContain('/');

  const nextBtn = nav.getByRole('button', { name: 'Diagrama siguiente' });
  const prevBtn = nav.getByRole('button', { name: 'Diagrama anterior' });

  const prevXBefore = (await prevBtn.boundingBox())!.x;
  const nextXBefore = (await nextBtn.boundingBox())!.x;

  await expect(nextBtn).toBeEnabled();
  await nextBtn.click();
  await expect(nav).not.toHaveText(initialText);

  // Ancho fijo: los botones anterior/siguiente no se mueven aunque cambie el largo del nombre.
  expect(Math.abs((await prevBtn.boundingBox())!.x - prevXBefore)).toBeLessThan(1);
  expect(Math.abs((await nextBtn.boundingBox())!.x - nextXBefore)).toBeLessThan(1);

  await expect(prevBtn).toBeEnabled();
  await prevBtn.click();
  await expect(nav).toHaveText(initialText);
});
