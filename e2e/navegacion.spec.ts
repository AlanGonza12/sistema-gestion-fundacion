import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirMenuSiMovil, selectorPais } from './fixtures/menu';

// Navegacion de la Fase 1: la ruta refleja la jerarquia y permite subir
// (RF19); el pais consultado y los filtros se conservan al cambiar de vista
// (RF18, RNF27); el menu se colapsa en movil (RNF10).

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

async function organizacionDeChile(request: APIRequestContext) {
  const login = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: 'coord.cl@fge.org', password: CLAVE },
  });
  expect(login.ok()).toBe(true);
  const { access_token } = (await login.json()) as { access_token: string };
  const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}` };

  const paises = await request.get(`${SUPABASE_URL}/rest/v1/paises?select=id&codigo=eq.CL`, { headers });
  const [chile] = (await paises.json()) as { id: string }[];
  const organizaciones = await request.get(
    `${SUPABASE_URL}/rest/v1/organizaciones?select=id,nombre&pais_id=eq.${chile.id}&estado=eq.activa&eliminado_en=is.null&order=nombre.asc&limit=1`,
    { headers }
  );
  const [organizacion] = (await organizaciones.json()) as { id: string; nombre: string }[];
  expect(organizacion).toBeDefined();

  const programas = await request.get(`${SUPABASE_URL}/rest/v1/programas?select=id&limit=1`, { headers });
  const [programa] = (await programas.json()) as { id: string }[];

  return { organizacion, programaId: programa.id };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

const ruta = (page: Page) => page.getByRole('navigation', { name: 'Ruta de navegación' });

test.describe('Navegación', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('desde la ficha se accede a Donaciones y a su alta sin conocer la URL', async ({ page, request }) => {
    const { organizacion } = await organizacionDeChile(request);
    await iniciarSesion(page);
    await page.goto(`/app/organizaciones/${organizacion.id}`);
    const antecedentes = page.getByRole('navigation', { name: 'Antecedentes de la organización' });
    const selector = antecedentes.locator('summary');
    if (await selector.isVisible()) await selector.click();
    await antecedentes.getByRole('link', { name: 'Donaciones', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/organizaciones/${organizacion.id}/donaciones$`));
    const crear = page.getByRole('link', { name: 'Nueva Donación', exact: true });
    await expect(crear).toBeVisible();
    expect(await crear.evaluate(e => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
    await crear.click();
    await expect(page.getByRole('heading', { name: 'Registrar Donación', exact: true })).toBeVisible();
    await expect(page.getByLabel(/Organización receptora/)).toBeVisible();
  });

  test('la ruta refleja la jerarquía desde el país y permite subir (RF19)', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'En móvil la ruta se colapsa; se prueba aparte');
    const { organizacion } = await organizacionDeChile(request);

    await iniciarSesion(page);
    await page.goto(`/app/organizaciones/${organizacion.id}/programas`);

    await expect(ruta(page).getByRole('listitem')).toHaveText([
      /Chile/,
      /Organizaciones/,
      new RegExp(organizacion.nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      /Programas/,
    ]);
    await expect(ruta(page).locator('[aria-current="page"]')).toHaveText('Programas');

    // Desde la Organizacion se pasa a sus Planes (RF21) y la ruta se actualiza.
    await page
      .getByRole('navigation', { name: 'Antecedentes de la organización' })
      .getByRole('link', { name: 'Planes de Intervención' })
      .click();
    await expect(page).toHaveURL(new RegExp(`/app/planes\\?organizacion=${organizacion.id}`));
    await expect(ruta(page).locator('[aria-current="page"]')).toHaveText('Planes');

    // Saltar al nivel superior: el pais.
    await ruta(page).getByRole('link', { name: 'Chile', exact: true }).click();
    await expect(page).toHaveURL(/\/app$/);
  });

  test('un Coordinador consulta otro país sin poder modificarlo, y el país se conserva (RF18, RNF27)', async ({
    page,
    context,
  }, testInfo) => {
    await iniciarSesion(page);

    // Abre en su pais asignado, sin pedir que se elija (HU08).
    await expect(selectorPais(page, testInfo).locator('option:checked')).toHaveText('Chile — tu país');

    // La lectura es multipais: Argentina se ofrece, marcada como solo consulta.
    await page.goto('/app?desde=2026-02-01&hasta=2026-09-30');
    await abrirMenuSiMovil(page, testInfo);
    await selectorPais(page, testInfo).selectOption({ label: 'Argentina — solo consulta' });
    await expect(page).toHaveURL(url => url.pathname === '/app'
      && url.searchParams.get('desde') === '2026-02-01'
      && url.searchParams.get('hasta') === '2026-09-30');
    await expect(page.getByRole('status').filter({ hasText: 'Estás consultando Argentina' })).toBeVisible();

    // Cambiar de vista conserva el pais.
    await abrirMenuSiMovil(page, testInfo);
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Planes' }).click();
    await expect(page).toHaveURL(/\/app\/planes$/);
    await expect(selectorPais(page, testInfo).locator('option:checked')).toHaveText('Argentina — solo consulta');

    // Gate 1: en un pais de solo consulta la interfaz no ofrece crear.
    await expect(page.getByRole('link', { name: 'Nuevo Plan' })).toHaveCount(0);

    // Tambien en otra pestana de la misma sesion.
    const otra = await context.newPage();
    await otra.goto('/app');
    await expect(selectorPais(otra, testInfo).locator('option:checked')).toHaveText('Argentina — solo consulta');
    await otra.close();
  });

  test('el filtro de Programa viaja entre vistas y la búsqueda no (RNF27)', async ({ page, request }, testInfo) => {
    const { programaId } = await organizacionDeChile(request);

    await iniciarSesion(page);
    await page.goto(`/app/planes?programa=${programaId}&q=aromos`);
    const documento = await page.evaluateHandle(() => document);

    await abrirMenuSiMovil(page, testInfo);
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Inicio' }).click();
    await expect(page).toHaveURL(url => url.pathname === '/app' && url.searchParams.get('programa') === programaId);
    expect(await documento.evaluate(anterior => anterior === document)).toBe(true);
    await documento.dispose();
  });

  test('en móvil el menú se colapsa y la ruta muestra solo el tramo final (RNF10)', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Comportamiento de pantalla angosta');
    const { organizacion } = await organizacionDeChile(request);

    await iniciarSesion(page);
    await page.goto(`/app/organizaciones/${organizacion.id}/programas`);

    const menu = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(menu.getByRole('link', { name: 'Planes' })).toBeHidden();
    await page.locator('summary', { hasText: 'Menú' }).click();
    await expect(menu.getByRole('link', { name: 'Planes' })).toBeVisible();

    await expect(ruta(page).getByRole('link', { name: 'Chile', exact: true })).toBeHidden();
    await expect(ruta(page).getByRole('link', { name: organizacion.nombre })).toBeVisible();
    await expect(ruta(page).locator('[aria-current="page"]')).toHaveText('Programas');

    const alto = await menu.getByRole('link', { name: 'Planes' }).evaluate((e) => e.getBoundingClientRect().height);
    expect(alto).toBeGreaterThanOrEqual(48);
  });
});
