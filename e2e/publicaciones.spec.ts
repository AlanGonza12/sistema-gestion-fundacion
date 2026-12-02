import { expect, test } from '@playwright/test';
try { process.loadEnvFile('.env'); } catch {}

test('las rutas retiradas no entregan cifras, archivos ni firmas públicas', async ({ request }) => {
  for (const ruta of ['/api/publico/cifras', '/api/publico/multimedia', '/api/publico/multimedia/11111111-1111-4111-8111-111111111111/firma']) {
    for (const method of ['GET', 'POST']) {
      const r = await request.fetch(ruta, { method });
      expect(r.status()).toBe(410);
      expect(await r.json()).toEqual({ error: 'Recurso no disponible en el sitio público' });
      expect(r.headers()['cache-control']).toContain('no-store');
    }
  }
});
test('el catálogo institucional sigue disponible', async ({ request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere el stack local.');
  const r = await request.get('/api/publico/institucional');
  expect(r.ok()).toBe(true);
  expect(Array.isArray((await r.json()).datos)).toBe(true);
});
test('Supabase no ofrece las consultas retiradas a visitantes anónimos', async ({ request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere la migración local.');
  const api = process.env.PUBLIC_SUPABASE_URL!;
  if (!['127.0.0.1','localhost'].includes(new URL(api).hostname)) throw Error('Solo stack local');
  const key = process.env.PUBLIC_SUPABASE_ANON_KEY!;
  for (const rpc of ['cifras_publicas', 'listar_multimedia_publica']) {
    const r = await request.post(api + '/rest/v1/rpc/' + rpc, { headers: { apikey: key, Authorization: 'Bearer ' + key }, data: {} });
    expect([401,403]).toContain(r.status());
  }
  const edge = await request.post(api + '/functions/v1/publicar-multimedia', { headers: { apikey: key }, data: { id: '11111111-1111-4111-8111-111111111111' } });
  expect(edge.status()).toBe(410);
});
