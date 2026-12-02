import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const supabase = process.env.PUBLIC_SUPABASE_URL ?? '';
const anon = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const buzon = process.env.INVITADOS_MAILBOX_URL ?? '';
test.use({ trace: 'off' }); // Los enlaces de prueba tampoco se guardan en trazas.
test.describe('Invitados con persistencia y correo local reales', () => {
  test.skip(process.env.E2E_INVITADOS !== '1', 'Requiere stack aislado y buzón de pruebas.');
  test.beforeAll(() => {
    // RF10/RNF44: permitir el cierre aislado sin tocar el stack de trabajo ni Cloud.
    const destinos = new Map([
      ['http://127.0.0.1:55421', 'supabase_db_FGE_S5_T02'],
      ['http://127.0.0.1:55521', 'supabase_db_FGE_GATE5_20261026'],
      ['http://127.0.0.1:55721', 'supabase_db_FGE_GATE5_20261026'],
    ]);
    if (!destinos.has(supabase) || !/^http:\/\/127\.0\.0\.1:\d+$/.test(buzon) ||
      process.env.INVITADOS_TEST_DB_CONTAINER !== destinos.get(supabase)) {
      throw new Error('Este ensayo requiere un destino aislado autorizado y un buzón loopback.');
    }
  });
  async function admin(page: Page) {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('admin@fge.org');
    await page.getByLabel('Contraseña').fill('fge2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
  }
  async function solicitar(page: Page, correo: string) {
    await page.goto('/solicitar-acceso');
    await page.getByLabel('Nombre completo').fill('Persona ficticia de prueba');
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByRole('status')).toContainText('Solicitud recibida');
    expect((await page.context().cookies()).some((c) => c.name === 'fge_invitado')).toBe(false);
  }
  async function mensaje(request: APIRequestContext, correo: string) {
    const r = await request.get(`${buzon}/mensajes?correo=${encodeURIComponent(correo)}`);
    const mensajes = await r.json() as { text: string }[];
    if (mensajes.length !== 1) throw new Error('No se recibió exactamente un correo de acceso.');
    const enlace = mensajes[0].text.match(/http:\/\/localhost:\d+\/invitado\/entrar#token=[a-f0-9]{64}/)?.[0];
    if (!enlace) throw new Error('El correo de prueba no contiene el enlace esperado.');
    return enlace;
  }
  async function reloj(correo: string, expresion: 'clock_timestamp()' | "primer_uso + interval '24 hours'") {
    // El correo se genera aquí con UUID; nunca procede de entrada libre o un entorno Cloud.
    if (!/^flujo-[a-f0-9-]+@example\.test$/.test(correo)) throw new Error('Fixture inválido.');
    await promisify(execFile)('docker', ['exec', process.env.INVITADOS_TEST_DB_CONTAINER!, 'psql',
      '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c',
      `update public.accesos_invitado set vencimiento=${expresion} where solicitud_id in
        (select id from public.solicitudes_invitado where solicitante_email='${correo}');`]);
  }

  test('solicitud, aprobación, correo, uso único, consulta, expiración y revocación', async ({ browser, page, request }) => {
    test.slow();
    const correo = `flujo-${randomUUID()}@example.test`;
    const contextoAdmin = await browser.newContext(); const personal = await contextoAdmin.newPage();
    try {
      await solicitar(page, correo);
      await admin(personal); await personal.goto('/admin/invitados');
      const tarjeta = personal.locator('article').filter({ hasText: correo });
      await tarjeta.getByRole('button', { name: /^aprobar$/i }).click();
      await expect(personal.getByRole('status')).toContainText('aceptó el envío');
      const enlace = await mensaje(request, correo);
      await page.goto(enlace); await page.getByRole('button', { name: 'Iniciar consulta' }).click();
      await expect(page).toHaveURL(/\/invitado$/);
      await expect(page.getByRole('heading', { name: /¡Hola,/ })).toBeVisible();
      await expect(page.getByRole('region', {name:'Resumen del territorio'})).toBeVisible();
      await expect(page.getByRole('link', {name:/Ver acciones/})).toHaveCount(0);
      const paisId = await page.locator('#pais-consulta').inputValue();
      const prohibida = await request.post(`${supabase}/rest/v1/rpc/consultar_registros_invitado`, {
        headers: {apikey:anon,Authorization:`Bearer ${anon}`},
        data:{p_sesion:(await page.context().cookies()).find(c=>c.name==='fge_invitado')!.value,p_categoria:'acciones',p_pais_id:paisId},
      });
      expect(prohibida.status()).toBe(400);
      expect((await prohibida.json()).code).toBe('22023');
      await expect(page.locator('section[aria-label="Organizaciones"] article').first()).toBeVisible();
      const cookies = await page.context().cookies(); const cookie = cookies.find((c) => c.name === 'fge_invitado');
      expect(Boolean(cookie?.httpOnly && cookie.path === '/invitado')).toBe(true);
      // El secreto de sesión no convierte el cliente anónimo en un usuario Auth.
      const directo = await request.get(`${supabase}/rest/v1/organizaciones?select=*`, {
        headers: { apikey: anon, Authorization: `Bearer ${anon}` },
      });
      expect(await directo.json()).toEqual([]);
      const segundoContexto = await browser.newContext();
      try {
        const segundo = await segundoContexto.newPage(); await segundo.goto(enlace);
        await segundo.getByRole('button', { name: 'Iniciar consulta' }).click();
        await expect(segundo.getByRole('alert')).toContainText('ya no es válido');
      } finally { await segundoContexto.close(); }
      await reloj(correo, 'clock_timestamp()');
      const vencida = await request.post(`${supabase}/rest/v1/rpc/consultar_sesion_invitado`, {
        headers: { apikey: anon, Authorization: `Bearer ${anon}` }, data: { p_sesion: cookie!.value },
      });
      expect(vencida.status()).toBe(401); // PostgREST traduce 42501 de anon a 401.
      expect((await vencida.json()).code).toBe('42501');
      await reloj(correo, "primer_uso + interval '24 hours'");
      await personal.goto('/admin/invitados');
      await personal.locator('article').filter({ hasText: correo }).getByRole('button', { name: /^revocar$/i }).click();
      await page.reload(); await expect(page).toHaveURL(/\/invitado\/entrar(?:\?invalido=1)?$/);
      expect((await page.context().cookies()).some((c) => c.name === 'fge_invitado')).toBe(false);
      const revocada = await request.post(`${supabase}/rest/v1/rpc/consultar_sesion_invitado`, {
        headers: { apikey: anon, Authorization: `Bearer ${anon}` }, data: { p_sesion: cookie!.value },
      });
      expect(revocada.status()).toBe(401);
      expect((await revocada.json()).code).toBe('42501');
    } finally { await contextoAdmin.close(); }
  });

  test('rechazar no envía enlace; un fallo de correo permite reintentar sin duplicar aprobación', async ({ browser, page, request }) => {
    test.slow();
    const contextoAdmin = await browser.newContext(); const personal = await contextoAdmin.newPage();
    try {
      await admin(personal);
      const rechazada = `rechazo-${randomUUID()}@example.test`;
      await solicitar(page, rechazada); await personal.goto('/admin/invitados');
      await personal.locator('article').filter({ hasText: rechazada }).getByRole('button', { name: /^rechazar$/i }).click();
      const mensajes = await request.get(`${buzon}/mensajes?correo=${encodeURIComponent(rechazada)}`);
      expect(await mensajes.json()).toEqual([]);
      const correo = `reintento-${randomUUID()}@example.test`;
      await request.post(`${buzon}/fallos?correo=${encodeURIComponent(correo)}`);
      await solicitar(page, correo); await personal.goto('/admin/invitados');
      await personal.locator('article').filter({ hasText: correo }).getByRole('button', { name: /^aprobar$/i }).click();
      await expect(personal.getByRole('alert')).toContainText('no se pudo enviar');
      await request.delete(`${buzon}/fallos?correo=${encodeURIComponent(correo)}`);
      await personal.locator('article').filter({ hasText: correo }).getByRole('button', { name: 'Reenviar enlace' }).click();
      await expect(personal.getByRole('status')).toContainText('aceptó el envío');
      const enlace = await mensaje(request, correo);
      await expect(personal.locator('article').filter({ hasText: correo })).toHaveCount(1);
      await page.goto(enlace); await page.getByRole('button', { name: 'Iniciar consulta' }).click();
      await expect(page).toHaveURL(/\/invitado$/);
      const sesion = (await page.context().cookies()).find((c) => c.name === 'fge_invitado')!.value;
      if (!(await page.getByRole('button', { name: 'Cerrar consulta' }).isVisible())) await page.getByText('Menú y país', {exact:true}).click();
      await page.getByRole('button', { name: 'Cerrar consulta' }).click();
      await expect(page).toHaveURL(/\/solicitar-acceso$/);
      expect((await page.context().cookies()).some((c) => c.name === 'fge_invitado')).toBe(false);
      const cerrada = await request.post(`${supabase}/rest/v1/rpc/consultar_sesion_invitado`, {
        headers: { apikey: anon, Authorization: `Bearer ${anon}` }, data: { p_sesion: sesion },
      });
      expect(cerrada.status()).toBe(401);
      expect((await cerrada.json()).code).toBe('42501');
    } finally { await contextoAdmin.close(); }
  });
});
