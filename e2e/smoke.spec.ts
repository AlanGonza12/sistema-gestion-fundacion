import { test, expect } from '@playwright/test';

// Prueba trivial para que exista el habito desde el sprint 1.
test('el sitio publico carga', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('el area autenticada redirige a login', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/);
});
