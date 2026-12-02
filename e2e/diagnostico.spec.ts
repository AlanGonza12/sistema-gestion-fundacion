import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// Gate 2: el autoguardado local se prueba cortando la red a mitad del
// formulario (RNF20), y una cantidad negativa enviada directo a la Action se
// rechaza en el servidor, no solo en el navegador (RNF28).

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';
const INTERVALO_AUTOGUARDADO_MS = 30_000;

async function sesion(request: APIRequestContext) {
  const respuesta = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: 'coord.cl@fge.org', password: CLAVE },
  });
  expect(respuesta.ok()).toBe(true);
  const datos = (await respuesta.json()) as { access_token: string };
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${datos.access_token}` };
}

/** Un comedor activo de Chile: el formulario muestra raciones solo a comedores. */
async function comedorDeChile(request: APIRequestContext) {
  const headers = await sesion(request);
  const pais = await request.get(`${SUPABASE_URL}/rest/v1/paises?select=id&codigo=eq.CL`, { headers });
  const [{ id: paisId }] = (await pais.json()) as { id: string }[];
  const respuesta = await request.get(
    `${SUPABASE_URL}/rest/v1/organizaciones?select=id&pais_id=eq.${paisId}&estado=eq.activa` +
      `&tipo=eq.comedor_solidario_merendero&eliminado_en=is.null&order=nombre.asc&limit=1`,
    { headers }
  );
  expect(respuesta.ok()).toBe(true);
  const [organizacion] = (await respuesta.json()) as { id: string }[];
  expect(organizacion).toBeTruthy();
  return { organizacionId: organizacion.id, headers };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña').fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Borradores de este formulario en el navegador, por clave. */
async function borradores(page: Page, organizacionId: string) {
  return page.evaluate((prefijo) => {
    const encontrados: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const clave = localStorage.key(i) ?? '';
      if (clave.startsWith(prefijo)) encontrados[clave] = localStorage.getItem(clave) ?? '';
    }
    return encontrados;
  }, `fge:borrador:diagnostico:${organizacionId}:`);
}

test.describe('Diagnóstico en terreno', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('lo escrito al perder la conexión queda en el dispositivo y se recupera (RNF20)', async ({
    page,
    context,
    request,
  }, testInfo) => {
    const { organizacionId } = await comedorDeChile(request);
    const texto = `Misión E2E sin red ${testInfo.project.name} ${Date.now()}`;

    // El reloj se controla para no esperar 30 segundos reales.
    await page.clock.install();
    await iniciarSesion(page);
    await page.goto(`/app/organizaciones/${organizacionId}/diagnostico`);
    await expect(page.getByRole('button', { name: 'Guardar Diagnóstico' })).toBeEnabled();

    // Se corta la red a mitad del formulario.
    await page.getByLabel('Misión').fill(texto);
    await context.setOffline(true);

    await page.clock.runFor(INTERVALO_AUTOGUARDADO_MS + 1_000);
    // El aviso acordado conserva el formulario y pide esperar; no permite
    // editar detrás de una pantalla cuya sesión todavía no se puede revalidar.
    await expect(page.getByRole('heading', {name:'Esperando conexión'})).toBeVisible();

    const guardados = Object.values(await borradores(page, organizacionId));
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toContain(texto);

    // Vuelve la red y se reabre el formulario: lo escrito sigue ahí.
    await context.setOffline(false);
    await expect(page.getByRole('heading', {name:'Conexión restablecida'})).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Misión')).toHaveValue(texto);

    // Limpieza: el borrador no se envio al servidor; solo se descarta.
    await page.getByRole('button', { name: 'Descartar borrador' }).click();
    expect(Object.keys(await borradores(page, organizacionId))).toHaveLength(0);
  });

  test('una cantidad negativa enviada directo a la Action se rechaza (RNF28)', async ({ page, request }) => {
    const { organizacionId, headers } = await comedorDeChile(request);
    const antes = await request.get(
      `${SUPABASE_URL}/rest/v1/diagnosticos?select=raciones,actualizado_en&organizacion_id=eq.${organizacionId}`,
      { headers }
    );
    const filasAntes = await antes.json();

    await iniciarSesion(page);

    // Sin pasar por el formulario: la peticion que armaria alguien con la sesion abierta.
    const respuesta = await page.request.post('/_actions/diagnosticos.guardar', {
      data: { organizacionId, espacioFisico: true, raciones: -5, periodicidad: 'diaria' },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(respuesta.status()).toBe(400);
    expect(await respuesta.text()).toMatch(/raciones/i);

    const despues = await request.get(
      `${SUPABASE_URL}/rest/v1/diagnosticos?select=raciones,actualizado_en&organizacion_id=eq.${organizacionId}`,
      { headers }
    );
    expect(await despues.json()).toEqual(filasAntes);
  });
});
