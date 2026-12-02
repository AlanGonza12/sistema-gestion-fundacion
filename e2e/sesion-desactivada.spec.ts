import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

try { process.loadEnvFile('.env'); } catch { /* CI proporciona el entorno. */ }
const api = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const apikey = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';

// RF03/RNF38: se conserva un JWT válido para demostrar la denegación por perfil,
// no confundir una sesión expirada con la aplicación real de RLS.
test.use({ trace: 'off', screenshot: 'off', video: 'off' });
test('desactivar una cuenta bloquea la gestión y la escritura con un JWT todavía válido', async ({ page, request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y cuentas semilla.');
  if (!['localhost', '127.0.0.1'].includes(new URL(api).hostname)) {
    throw new Error('El ensayo de desactivación solo admite un Supabase local.');
  }
  const administrador = await request.post(`${api}/functions/v1/auth-login`, {
    headers: { apikey }, data: { email: 'admin@fge.org', password: 'fge2026' },
  });
  expect(administrador.ok()).toBe(true);
  const { access_token: tokenAdmin } = await administrador.json();
  const gestion = { apikey, Authorization: `Bearer ${tokenAdmin}`, Prefer: 'return=representation' };
  const paises = await request.get(`${api}/rest/v1/paises?select=id&codigo=eq.CL`, { headers: gestion });
  expect(paises.ok()).toBe(true);
  const [pais] = await paises.json();
  const correo = `sesion-desactivada-${randomUUID()}@example.test`;
  const clave = `Zz-e2e-${randomUUID()}`;
  const alta = await request.post(`${api}/rest/v1/rpc/crear_coordinador`, {
    headers: gestion,
    data: { p_correo: correo, p_nombre: 'Zz E2E Sesión desactivada', p_pais_id: pais.id, p_password: clave },
  });
  expect(alta.ok()).toBe(true);
  const usuarioId: string = await alta.json();
  let planId: string | undefined;
  try {
    const acceso = await request.post(`${api}/functions/v1/auth-login`, {
      headers: { apikey }, data: { email: correo, password: clave },
    });
    expect(acceso.ok()).toBe(true);
    const { access_token: token } = await acceso.json();
    const sesion = { apikey, Authorization: `Bearer ${token}`, Prefer: 'return=representation' };
    const organizaciones = await request.get(`${api}/rest/v1/organizaciones?select=id&pais_id=eq.${pais.id}&eliminado_en=is.null&limit=1`, { headers: sesion });
    expect(organizaciones.ok()).toBe(true);
    const [organizacion] = await organizaciones.json();
    const programas = await request.get(`${api}/rest/v1/programas?select=id&estado=eq.activo&limit=1`, { headers: sesion });
    expect(programas.ok()).toBe(true);
    const [programa] = await programas.json();
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
    const nombre = `Zz E2E Plan sesión ${randomUUID()}`;
    const creado = await request.post(`${api}/rest/v1/planes`, {
      headers: sesion, data: {
        organizacion_id: organizacion.id, programa_id: programa.id, pais_id: pais.id,
        responsable_id: usuarioId, nombre, situacion: 'S', objetivo_general: 'O',
        objetivos_especificos: 'O', resultado_esperado: 'R', fecha_inicio: hoy, fecha_termino: hoy,
      },
    });
    expect(creado.status()).toBe(201);
    [{ id: planId }] = await creado.json();
    const lectura = await request.get(`${api}/rest/v1/planes?select=id,nombre&id=eq.${planId}`, { headers: sesion });
    expect(lectura.ok()).toBe(true);
    expect(await lectura.json()).toEqual([{ id: planId, nombre }]);

    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(clave);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app\/?$/);

    const baja = await request.patch(`${api}/rest/v1/perfiles?id=eq.${usuarioId}`, { headers: gestion, data: { activo: false } });
    expect(baja.ok()).toBe(true);
    expect(await baja.json()).toHaveLength(1);
    const identidad = await request.get(`${api}/auth/v1/user`, { headers: sesion });
    expect(identidad.status()).toBe(200);
    expect((await identidad.json()).id).toBe(usuarioId);
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    const denegada = await request.get(`${api}/rest/v1/planes?select=id&id=eq.${planId}`, { headers: sesion });
    expect(denegada.ok()).toBe(true);
    expect(await denegada.json()).toEqual([]);
    const edicion = await request.patch(`${api}/rest/v1/planes?id=eq.${planId}`, { headers: sesion, data: { nombre: 'Alterado tras desactivar' } });
    expect(edicion.ok()).toBe(true);
    expect(await edicion.json()).toEqual([]);
    const conservado = await request.get(`${api}/rest/v1/planes?select=nombre&id=eq.${planId}`, { headers: gestion });
    expect(conservado.ok()).toBe(true);
    expect(await conservado.json()).toEqual([{ nombre }]);
  } finally {
    // RNF26/RF03: solo se archivan los fixtures propios y se comprueba cada fila.
    if (planId) {
      const retiro = await request.patch(`${api}/rest/v1/planes?id=eq.${planId}`, { headers: gestion, data: { eliminado_en: new Date().toISOString() } });
      expect(retiro.ok()).toBe(true);
      expect(await retiro.json()).toHaveLength(1);
    }
    const retiro = await request.patch(`${api}/rest/v1/perfiles?id=eq.${usuarioId}`, { headers: gestion, data: { activo: false } });
    expect(retiro.ok()).toBe(true);
    expect(await retiro.json()).toHaveLength(1);
  }
});
