import { expect, test } from '@playwright/test';

/** T02: estas pruebas de frontera/UI no envían solicitudes válidas ni mutan datos. */
test('el formulario público explica la revisión y distingue campos obligatorios', async ({ page }) => {
  await page.goto('/solicitar-acceso');
  await expect(page.locator('.acceso-relato')).toHaveCount(0);
  await expect(page.locator('.acceso-vista-centrada')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Solicitar acceso de Invitado' })).toBeVisible();
  await expect(page.getByLabel('Nombre completo')).toHaveAttribute('required', '');
  await expect(page.getByLabel('Correo electrónico')).toHaveAttribute('type', 'email');
  await expect(page.getByLabel('Institución (opcional)')).not.toHaveAttribute('required', '');
  await expect(page.getByRole('button', { name: 'Enviar solicitud' })).toBeVisible();
});

test('el servidor rechaza campos inválidos aunque se evite la validación del navegador', async ({ request, baseURL }) => {
  const r = await request.post('/solicitar-acceso', { headers: { Origin: baseURL! },
    form: { nombre: 'Ana', correo: 'invalido' } });
  expect(r.status()).toBe(400);
  expect(await r.text()).toContain('correo electrónico válido');
  expect(r.headers()['cache-control']).toContain('no-store');
});

test('un POST de otro origen es denegado antes de persistir', async ({ request }) => {
  const r = await request.post('/solicitar-acceso', { headers: { Origin: 'https://ajeno.test' },
    form: { nombre: 'Ana', correo: 'a@ejemplo.test' } });
  expect(r.status()).toBe(403);
  // Astro puede rechazar el formulario antes de llegar a la guarda del módulo.
  expect(await r.text()).not.toContain('Solicitud recibida');
});

test('la previsualización del enlace no consume ni transmite el secreto en la URL HTTP', async ({ page }) => {
  const token = 'a'.repeat(64);
  await page.goto(`/invitado/entrar#token=${token}`);
  await expect(page.getByRole('button', { name: 'Iniciar consulta' })).toBeEnabled();
  await expect(page).toHaveURL(/\/invitado\/entrar$/);
  await expect(page.locator('input[name="token"]')).toHaveValue(token);
  const cookies = await page.context().cookies();
  expect(cookies.some((cookie) => cookie.name === 'fge_invitado')).toBe(false);
});

test('sin enlace no ofrece activación y sin sesión no permite consultar', async ({ page, request }) => {
  await page.goto('/invitado/entrar');
  await expect(page.getByRole('button', { name: 'Iniciar consulta' })).toBeDisabled();
  const r = await request.get('/invitado', { maxRedirects: 0 });
  expect(r.status()).toBe(303);
  expect(r.headers().location).toBe('/invitado/entrar?invalido=1');
});

test('el acceso administrativo exige sesión y el Invitado no abre gestión', async ({ request }) => {
  const admin = await request.get('/admin/invitados', { maxRedirects: 0 });
  expect(admin.status()).toBe(302); expect(admin.headers().location).toBe('/login');
  const gestion = await request.get('/app/organizaciones', { maxRedirects: 0,
    headers: { Cookie: `fge_invitado=${'a'.repeat(64)}` } });
  expect(gestion.status()).toBe(302); expect(gestion.headers().location).toContain('/login');
});
