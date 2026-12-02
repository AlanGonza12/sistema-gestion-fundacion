import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

try { process.loadEnvFile('.env'); } catch { /* CI proporciona el entorno. */ }
const api = process.env.PUBLIC_SUPABASE_URL ?? '';
const anon = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';

test('el compromiso con contacto largo conserva su control y guarda el estado', async ({ page, request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local.');
  if (!['127.0.0.1', 'localhost'].includes(new URL(api).hostname)) throw new Error('Fixture exclusivamente local.');
  const login = await request.post(`${api}/functions/v1/auth-login`, { data: { email: 'coord.cl@fge.org', password: 'fge2026' } });
  expect(login.ok()).toBe(true);
  const { access_token } = await login.json();
  const headers = { apikey: anon, Authorization: `Bearer ${access_token}`, Prefer: 'return=representation' };
  const userId = JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url').toString()).sub;
  const [pais] = await (await request.get(`${api}/rest/v1/paises?select=id&codigo=eq.CL`, { headers })).json();
  const [organizacion] = await (await request.get(`${api}/rest/v1/organizaciones?select=id&pais_id=eq.${pais.id}&eliminado_en=is.null&limit=1`, { headers })).json();
  const [programa] = await (await request.get(`${api}/rest/v1/programas?select=id&estado=eq.activo&limit=1`, { headers })).json();
  const plan = randomUUID(), accion = randomUUID(), compromiso = randomUUID();
  const creados: { tabla: string; id: string }[] = [];
  const crear = async (tabla: string, id: string, data: object) => {
    const r = await request.post(`${api}/rest/v1/${tabla}`, { headers, data: { id, ...data } });
    if (!r.ok()) throw new Error(`No se pudo crear el fixture local de ${tabla}.`);
    creados.unshift({ tabla, id });
  };
  try {
    await crear('planes', plan, { organizacion_id: organizacion.id, programa_id: programa.id, pais_id: pais.id, nombre: 'Zz E2E Compromiso adaptable', situacion: 'Prueba', objetivo_general: 'Prueba', objetivos_especificos: 'Prueba', resultado_esperado: 'Prueba', responsable_id: userId, fecha_inicio: '2026-01-01', fecha_termino: '2027-12-31' });
    await crear('acciones', accion, { plan_id: plan, pais_id: pais.id, nombre: 'Zz E2E Acción adaptable', responsable_id: userId, fecha_inicio: '2026-01-01', fecha_termino: '2027-12-31' });
    await crear('compromisos', compromiso, { accion_id: accion, pais_id: pais.id, descripcion: 'Zz E2E Compromiso con contacto largo', responsable: 'Responsable ficticio', contacto: 'coordinacion.territorial.extensa@example.invalid', fecha_limite: '2027-12-31' });
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
    await page.getByLabel('Contraseña', { exact: true }).fill('fge2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto(`/app/compromisos/${compromiso}`);
    const control = page.getByRole('checkbox', { name: 'Marcar cumplido' });
    for (const width of [390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(control).toBeVisible();
      await control.scrollIntoViewIfNeeded();
      const medidas = await control.evaluate(e => {
        const r = e.getBoundingClientRect(), s = e.closest('section')!.getBoundingClientRect(), l = e.closest('label')!.getBoundingClientRect();
        const centro = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { dentro: r.left >= s.left && r.right <= s.right && r.right <= innerWidth, alcanzable: centro === e, alto: l.height, ancho: l.width, sinDesborde: document.documentElement.scrollWidth <= innerWidth };
      });
      expect(medidas.dentro && medidas.alcanzable && medidas.sinDesborde).toBe(true);
      expect(medidas.alto).toBeGreaterThanOrEqual(48);
      expect(medidas.ancho).toBeGreaterThanOrEqual(48);
    }
    // RF44: el control confirma el estado después de la respuesta del servidor.
    await control.click();
    await expect(page.getByRole('checkbox', { name: 'Desmarcar' })).toBeChecked();
    await expect.poll(async () => {
      const [fila] = await (await request.get(`${api}/rest/v1/compromisos?select=estado&id=eq.${compromiso}`, { headers })).json();
      return fila.estado;
    }).toBe('cumplido');
  } finally {
    for (const item of creados) {
      const r = await request.patch(`${api}/rest/v1/${item.tabla}?id=eq.${item.id}`, { headers, data: { eliminado_en: new Date().toISOString() } });
      if (!r.ok() || (await r.json()).length !== 1) throw new Error(`No se pudo retirar el fixture local de ${item.tabla}.`);
    }
  }
});
