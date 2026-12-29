import { expect, test } from '@playwright/test';
import { nodes, openScratch, palette } from './helpers';

test('gráfica de funciones y campo con gradiente son interactivos y calculan derivadas, integrales y Hessiana', async ({ page }) => {
  await openScratch(page);

  // 1) Gráfica de funciones 1D
  await palette(page).getByRole('button', { name: 'Formas', exact: true }).click();
  await palette(page).getByText('Gráficas', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Gráfica de funciones al lienzo' }).click();

  const plot = nodes(page).first();
  await expect(plot).toBeVisible();
  const inspector = page.getByRole('complementary', { name: 'Inspector' });

  const curvePath = plot.locator('svg path[fill="none"]').first();
  const initialD = await curvePath.getAttribute('d');

  // Mover el parámetro «a» actualiza la curva en vivo.
  await inspector.getByRole('slider', { name: 'Parámetro a' }).fill('3');
  await expect(curvePath).not.toHaveAttribute('d', initialD ?? '');

  // Activar puntos notables, recta tangente e integral definida.
  await inspector.getByLabel('Puntos notables (raíces, extremos, cortes)').check();
  await inspector.getByLabel("Recta tangente (derivada f'(x₀))").check();
  await expect(plot).toContainText("f'(");
  await inspector.getByLabel('Sombrear área bajo la curva').check();
  await expect(inspector).toContainText('∫ₐᵇ f(x) dx ≈');

  // Cambiar la expresión actualiza la gráfica.
  const expr1 = inspector.getByLabel('Expresión f1');
  await expr1.fill('x^2 - 1');
  await expect(plot).toContainText('x^2 - 1');

  // 2) Campo escalar, derivadas parciales, gradiente y Hessiana 2D
  await palette(page).getByRole('button', { name: 'Formas', exact: true }).click();
  await palette(page).getByText('Gráficas', { exact: true }).click();
  await page.getByRole('button', { name: 'Agregar Campo y gradiente al lienzo' }).click();
  await expect(nodes(page)).toHaveCount(2);

  const field = nodes(page).nth(1);
  await expect(field).toBeVisible();
  await expect(field).toContainText('∇f(');

  // En x^2 - y^2 en (0, 0), la Hessiana clasifica «punto de silla».
  const surfaceInput = inspector.getByLabel(/Superficie z = f\(x, y\)/);
  await surfaceInput.fill('x^2 - y^2');
  const probeGroup = inspector.getByRole('group', { name: 'Punto de prueba (x₀, y₀)' });
  await probeGroup.locator('input[type="number"]').nth(0).fill('0');
  await probeGroup.locator('input[type="number"]').nth(0).press('Enter');
  await probeGroup.locator('input[type="number"]').nth(1).fill('0');
  await probeGroup.locator('input[type="number"]').nth(1).press('Enter');
  await expect(inspector).toContainText('∂f/∂x');
  await expect(inspector).toContainText('∂f/∂y');
  await expect(inspector).toContainText('punto de silla');
});
