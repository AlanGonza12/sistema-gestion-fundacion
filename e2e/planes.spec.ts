import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

async function sesion(request: APIRequestContext) {
  const respuesta = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: 'coord.cl@fge.org', password: CLAVE },
  });
  expect(respuesta.ok()).toBe(true);
  const datos = (await respuesta.json()) as { access_token: string };
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${datos.access_token}` };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña').fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test.describe('Planes de Intervención', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('crea un Plan sin acciones y muestra avance 0 % (RF34-RF36, RF79)', async ({
    page,
    request,
  }, testInfo) => {
    const headers = await sesion(request);
    const paisRespuesta = await request.get(
      `${SUPABASE_URL}/rest/v1/paises?select=id&codigo=eq.CL`,
      { headers }
    );
    expect(paisRespuesta.ok()).toBe(true);
    const [pais] = (await paisRespuesta.json()) as { id: string }[];
    const organizacionesRespuesta = await request.get(
      `${SUPABASE_URL}/rest/v1/organizaciones?select=id,nombre&pais_id=eq.${pais.id}&eliminado_en=is.null&order=nombre.asc&limit=1`,
      { headers }
    );
    expect(organizacionesRespuesta.ok()).toBe(true);
    const [organizacion] = (await organizacionesRespuesta.json()) as { id: string; nombre: string }[];
    const nombre = `Plan E2E ${testInfo.project.name} ${Date.now()}`;
    let planId: string | null = null;

    try {
      await iniciarSesion(page);
      await page.goto(`/app/planes/nuevo?organizacion=${organizacion.id}`);
      await expect(page.getByLabel('Organización')).toHaveValue(organizacion.id);
      await page.getByLabel('Programa vinculado').selectOption({ label: 'Programa de Formalización' });
      await page.getByLabel('Nombre del Plan').fill(nombre);
      await page.getByLabel('Situación o necesidad que aborda').fill('Necesidad detectada en la prueba.');
      await page.getByLabel('Objetivo general').fill('Fortalecer la gestión comunitaria.');
      await page.getByLabel('Objetivos específicos').fill('Capacitar al equipo responsable.');
      await page.getByLabel('Resultado esperado').fill('Equipo con capacidades instaladas.');
      await page.getByLabel('Responsable').selectOption({ label: 'Coordinador Chile' });
      await page.getByLabel('Fecha de inicio').fill('2026-10-01');
      await page.getByLabel('Fecha de término').fill('2026-12-15');
      await page.getByRole('button', { name: 'Crear Plan' }).click();

      await expect(page).toHaveURL(/\/app\/planes\/[0-9a-f-]+$/);
      planId = page.url().split('/').pop() ?? null;
      await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
      await expect(page.getByText('Este Plan todavía no tiene acciones.')).toBeVisible();
      await expect(page.getByRole('progressbar')).toHaveAttribute('value', '0');
    } finally {
      if (planId) {
        const limpieza = await request.patch(
          `${SUPABASE_URL}/rest/v1/planes?id=eq.${planId}`,
          { headers: { ...headers, Prefer: 'return=minimal' }, data: { eliminado_en: new Date().toISOString() } }
        );
        expect(limpieza.ok()).toBe(true);
      }
    }
  });
});
