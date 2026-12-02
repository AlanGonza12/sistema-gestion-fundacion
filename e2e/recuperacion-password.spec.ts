import { expect, test, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

try { process.loadEnvFile('.env'); } catch { /* CI proporciona el entorno. */ }
const api = process.env.PUBLIC_SUPABASE_URL ?? '';
const anon = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const original = 'Zz E2E Inicial 2026!';
const nueva = 'Zz E2E Recuperacion 2026!';
const cabeceras = { apikey: anon };

test('sin sesión, código inventado o verificador ausente no se ofrece cambiar la contraseña', async ({ page, request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local.');
  if (!['127.0.0.1', 'localhost'].includes(new URL(api).hostname)) throw new Error('Solo se permite Supabase local.');
  await page.goto('/restablecer-password/nueva');
  await expect(page.getByRole('alert')).toContainText('El enlace no es válido');
  await expect(page.getByRole('button', { name: 'Actualizar contraseña' })).toHaveCount(0);
  await page.goto('/restablecer-password/nueva?code=00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('alert')).toContainText('El enlace no es válido');
  expect(new URL(page.url()).searchParams.has('code')).toBe(false);
  const respuesta = await request.post('/_actions/auth.actualizarPassword', {
    form: { password: nueva, confirmacion: nueva },
  });
  expect(respuesta.status()).toBe(401);
});

// RF02/RNF7: funciona sin hidratación y no conserva secretos en artefactos.
test.use({ javaScriptEnabled: false, trace: 'off', screenshot: 'off', video: 'off' });
test.describe.configure({ mode: 'serial' });

async function autenticar(request: APIRequestContext, correo: string, password: string) {
  return request.post(`${api}/auth/v1/token?grant_type=password`, {
    headers: cabeceras, data: { email: correo, password },
  });
}

test('correo real local → nueva contraseña → cambio confirmado → login', async ({ page, request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local con Mailpit.');
  const destino = new URL(api);
  if (!['127.0.0.1', 'localhost'].includes(destino.hostname)) throw new Error('Solo se permiten cuentas semilla locales.');
  // El buzón pertenece al mismo stack: API +3 según config.toml (55321/55324).
  const buzon = `${destino.protocol}//${destino.hostname}:${Number(destino.port) + 3}`;
  const correo = `recuperacion-${randomUUID()}@example.test`;
  const admin = await request.post(`${api}/functions/v1/auth-login`, {
    data: { email: 'admin@fge.org', password: 'fge2026' },
  });
  if (!admin.ok()) throw new Error('No se pudo preparar la cuenta ficticia de recuperación.');
  const { access_token: adminToken } = await admin.json();
  const gestion = { ...cabeceras, Authorization: `Bearer ${adminToken}` };
  const paises = await request.get(`${api}/rest/v1/paises?select=id&codigo=eq.UY`, { headers: gestion });
  const [pais] = await paises.json();
  const alta = await request.post(`${api}/rest/v1/rpc/crear_coordinador`, {
    headers: gestion, data: { p_correo: correo, p_nombre: 'Zz E2E Recuperación', p_pais_id: pais.id, p_password: original },
  });
  if (!alta.ok()) throw new Error('No se pudo crear la cuenta ficticia de recuperación.');
  const id: string = await alta.json();
  try {
    await page.goto('/restablecer-password');
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByRole('status')).toContainText('Si el correo está registrado');
    let mensajeId: string | undefined;
    await expect.poll(async () => {
      const respuesta = await request.get(`${buzon}/api/v1/messages`);
      const datos = await respuesta.json();
      mensajeId = datos.messages.find((m: { To: { Address: string }[]; Subject: string }) =>
        m.To.some(d => d.Address === correo) && /reset|recover|restablec/i.test(m.Subject))?.ID;
      return Boolean(mensajeId);
    }).toBe(true);
    const mensaje = await (await request.get(`${buzon}/api/v1/message/${mensajeId}`)).json();
    const enlace = String(mensaje.HTML).match(/href="([^"]*\/auth\/v1\/verify[^\"]*)"/)?.[1]?.replaceAll('&amp;', '&');
    if (!enlace || new URL(enlace).origin !== destino.origin) throw new Error('No se recibió un enlace de recuperación del stack local.');
    const cookiesPrevias = await page.context().cookies();
    expect(cookiesPrevias.some(c => c.name.includes('code-verifier') && c.httpOnly)).toBe(true);
    try { await page.goto(enlace); } catch { throw new Error('No se pudo abrir el enlace de recuperación local.'); }
    await expect(page.getByRole('heading', { name: 'Nueva contraseña', exact: true })).toBeVisible();
    await page.getByLabel(/Nueva contrase[nñ]a/i).fill(nueva);
    await page.getByLabel(/Confirmar contrase[nñ]a/i).fill(nueva);
    await page.getByRole('button', { name: /Actualizar contrase[nñ]a/i }).click();
    await expect(page.getByRole('status')).toContainText(/contrase[nñ]a actualizada/i);
    expect(new URL(page.url()).searchParams.has('code')).toBe(false);
    await page.getByRole('link', { name: 'Volver al inicio de sesión' }).click();
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(nueva);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app$/);
    expect((await page.context().cookies()).some(c => c.name.includes('auth-token') && c.httpOnly)).toBe(true);
    expect(await page.evaluate(() => document.cookie.includes('auth-token'))).toBe(false);
    expect((await autenticar(request, correo, original)).ok()).toBe(false);
  } finally {
    // RF03/RNF26: cada prueba retira su propia cuenta, sin cambiar las semilla.
    const retirar = await request.patch(`${api}/rest/v1/perfiles?id=eq.${id}`, {
      headers: { ...gestion, Prefer: 'return=representation' }, data: { activo: false },
    });
    if (!retirar.ok() || (await retirar.json()).length !== 1) throw new Error('No se pudo desactivar la cuenta ficticia de recuperación.');
  }
});
