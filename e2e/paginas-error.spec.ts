import { expect, test } from '@playwright/test';

const errores = [
  { ruta: '/pagina-inexistente', codigo: 404, titulo: 'No encontramos esta página.' },
  { ruta: '/403', codigo: 403, titulo: 'Acceso restringido' },
  { ruta: '/500', codigo: 500, titulo: 'No pudimos cargar la página' },
];

for (const { ruta, codigo, titulo } of errores) {
  test(`muestra la página institucional y conserva el estado HTTP ${codigo}`, async ({ page }) => {
    const respuesta = await page.goto(ruta);
    expect(respuesta?.status()).toBe(codigo);
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Volver al Inicio', exact: true })).toHaveAttribute('href', '/');
  });
}
