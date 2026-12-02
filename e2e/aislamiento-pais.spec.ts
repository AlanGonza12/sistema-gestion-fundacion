import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirMenuSiMovil, selectorPais } from './fixtures/menu';

// Gate 1: un Coordinador de Chile ve organizaciones de Argentina, la interfaz
// no le ofrece editarlas y el servidor rechaza el intento directo
// (RF05, RF18, HU08 · RNF3, RNF38).

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

async function sesionCoordinadorChile(request: APIRequestContext) {
  const login = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: 'coord.cl@fge.org', password: CLAVE },
  });
  expect(login.ok()).toBe(true);
  const { access_token } = (await login.json()) as { access_token: string };
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}` };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
  // No iniciar otra navegación mientras termina de cargar el dashboard.
  await page.waitForLoadState('load');
}

test.describe('Aislamiento por país', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('un Coordinador de Chile consulta Argentina sin poder modificarla (interfaz)', async ({ page }, testInfo) => {
    await iniciarSesion(page);

    // En su país la interfaz ofrece inscribir.
    await abrirMenuSiMovil(page, testInfo);
    await page.getByRole('navigation', {name:'Navegación principal'})
      .getByRole('link', {name:'Organizaciones',exact:true}).click();
    await expect(page).toHaveURL(/\/app\/organizaciones$/);
    await expect(page.getByRole('link', { name: 'Nueva Organización' })).toBeVisible();

    // La lectura es multipaís: elige Argentina y ve sus organizaciones.
    await abrirMenuSiMovil(page, testInfo);
    await selectorPais(page, testInfo).selectOption({ label: 'Argentina — solo consulta' });
    await expect(page.getByRole('status').filter({ hasText: 'Estás consultando Argentina' })).toBeVisible();
    // En escritorio el listado es una tabla; en movil, una lista de tarjetas.
    const esMovil = testInfo.project.name === 'mobile';
    const filas = esMovil
      ? page.getByRole('region', { name: 'Listado móvil de organizaciones' }).getByRole('listitem')
      : page.getByRole('table', { name: 'Organizaciones activas' }).getByRole('row');
    const primera = filas.nth(esMovil ? 0 : 1);
    await expect(primera).toContainText('Argentina');

    // Pero no se le ofrece inscribir, y la ruta directa lo devuelve al listado.
    await expect(page.getByRole('link', { name: 'Nueva Organización' })).toHaveCount(0);
    await page.goto('/app/organizaciones/crear');
    await expect(page).toHaveURL(/\/app\/organizaciones$/);

    // La ficha de una organización argentina se consulta en su país.
    await primera.getByRole('link').first().click();
    await expect(page.getByRole('navigation', { name: 'Ruta de navegación' })).toContainText('Argentina');
  });

  test('el servidor rechaza la petición directa sobre Argentina', async ({ request }) => {
    const headers = await sesionCoordinadorChile(request);

    const paises = await request.get(`${SUPABASE_URL}/rest/v1/paises?select=id&codigo=eq.AR`, { headers });
    const [argentina] = (await paises.json()) as { id: string }[];
    const orgs = await request.get(
      `${SUPABASE_URL}/rest/v1/organizaciones?select=id,descripcion&pais_id=eq.${argentina.id}&limit=1`,
      { headers }
    );
    const [organizacion] = (await orgs.json()) as { id: string; descripcion: string }[];
    expect(organizacion, 'la lectura es multipaís').toBeDefined();

    // Alta en Argentina: RLS la rechaza.
    const alta = await request.post(`${SUPABASE_URL}/rest/v1/organizaciones`, {
      headers: { ...headers, Prefer: 'return=minimal' },
      data: {
        nombre: 'Intrusa E2E', representante: 'R',
        telefono: { numero: '1', tipo: 'movil', titular: 'organizacion' },
        correo: { posee: false }, redes_sociales: { posee: false },
        pais_id: argentina.id, region: 'R', comuna: 'C', direccion: 'D',
        tipo: 'centro_comunitario', publico_objetivo: 'P', beneficiarios_atendidos: 1, descripcion: 'D',
      },
    });
    expect(alta.status()).toBe(403);

    // Edición de una organización argentina: RLS no la deja ver para
    // actualizar, así que no cambia nada.
    await request.patch(`${SUPABASE_URL}/rest/v1/organizaciones?id=eq.${organizacion.id}`, {
      headers: { ...headers, Prefer: 'return=minimal' },
      data: { descripcion: 'Alterada por E2E' },
    });
    const despues = await request.get(
      `${SUPABASE_URL}/rest/v1/organizaciones?select=descripcion&id=eq.${organizacion.id}`,
      { headers }
    );
    const [fila] = (await despues.json()) as { descripcion: string }[];
    expect(fila.descripcion).toBe(organizacion.descripcion);
  });
});
