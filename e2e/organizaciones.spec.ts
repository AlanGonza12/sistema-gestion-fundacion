import { expect, test, type Page } from '@playwright/test';

// Gate 1: la ficha de Organizacion exige tipo y titular del telefono (RF22)
// y el formulario se usa bien en el perfil movil, con controles de 48 px
// (RNF9, RNF11). Tambien recorre alta -> ficha, que es la jerarquia de RF19.

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

// La isla React debe hidratarse antes de interactuar: un clic previo hace
// un envio nativo del formulario en vez de la validacion con Zod.
async function formularioListo(page: Page) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test.describe('Inscripción de Organizaciones', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('exige tipo y titular del teléfono y cumple 48 px (RF22, RNF11)', async ({ page }) => {
    await iniciarSesion(page);
    await page.goto('/app/organizaciones/crear');
      await formularioListo(page);

    await page.getByLabel('Nombre de la Organización').fill('Comedor E2E sin titular');
    await page.getByRole('button', { name: 'Inscribir Organización' }).click();
    await expect(page.getByLabel('Tipo de línea')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('combobox', { name: 'Titular del teléfono', exact: true })).toHaveAttribute('aria-invalid', 'true');

    // Todo control del formulario mide al menos 48 x 48 (RNF11).
    const controles = page.locator('form').locator('input:not([type=checkbox]), select, textarea, button');
    const alturas = await controles.evaluateAll((els) =>
      els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.getBoundingClientRect().height)
    );
    expect(alturas.length).toBeGreaterThan(10);
    expect(Math.min(...alturas)).toBeGreaterThanOrEqual(48);
    // Sin desplazamiento horizontal (RNF9).
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('inscribe una Organización y abre su ficha', async ({ page, request }, testInfo) => {
    // Empieza con "Zz" para quedar al final del orden alfabetico: otras pruebas
    // toman "la primera organizacion" y correrian en paralelo sobre esta.
    const nombre = `Zz E2E ${testInfo.project.name} ${Date.now()}`;
    let id: string | null = null;

    try {
      await iniciarSesion(page);
      await page.goto('/app/organizaciones/crear');
      await formularioListo(page);
      await page.getByLabel('Nombre de la Organización').fill(nombre);
      await page.getByLabel('Representante, dirigente o líder').fill('María Pérez');
      await page.getByLabel('Número').fill('+56 9 1234 5678');
      await page.getByLabel('Tipo de línea').selectOption({ label: 'Móvil' });
      await page.getByRole('combobox', { name: 'Titular del teléfono', exact: true }).selectOption({ label: 'Representante legal' });
      await page.getByLabel('Región o departamento').fill('Metropolitana');
      await page.getByLabel('Comuna, municipio o ciudad').fill('Maipú');
      await page.getByRole('textbox', { name: 'Dirección', exact: true }).fill('Pasaje 1 #123');
      await page.getByLabel('Tipo de Organización').selectOption({ label: 'Otra' });
      await page.getByLabel('Especifique el tipo').fill('Olla común');
      await page.getByLabel('Público objetivo').fill('Familias del sector');
      await page.getByLabel('Beneficiarios atendidos').fill('80');
      await page.getByLabel('Descripción general').fill('Olla común de fin de semana.');
      await page.getByRole('button', { name: 'Inscribir Organización' }).click();

      await expect(page).toHaveURL(/\/app\/organizaciones\/[0-9a-f-]{36}$/);
      id = page.url().split('/').pop() ?? null;
      await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
      await expect(page.getByText('Otra: Olla común')).toBeVisible();
      await expect(page.getByText('titular: Representante legal')).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Ruta de navegación' })).toContainText('Chile');

      // RF23 y RF25: la marca «No posee» se reemplaza después editando la ficha.
      await expect(page.getByText('No posee').first()).toBeVisible();
      await page.getByRole('link', { name: 'Editar ficha' }).click();
      await formularioListo(page);
      await page.getByLabel('Tiene correo electrónico').check();
      await page.getByLabel('Dirección de correo').fill('contacto@ollacomun.cl');
      await page.getByLabel('Titular del correo').selectOption({ label: 'La Organización' });
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(page).toHaveURL(new RegExp(`/app/organizaciones/${id}$`));
      await expect(page.getByText('contacto@ollacomun.cl · titular: La Organización')).toBeVisible();

      // RF26: archivar y reactivar, previa confirmación.
      await page.getByRole('button', { name: 'Archivar' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Sí, archivar' }).click();
      await expect(page.getByText('Histórica', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Editar ficha' })).toHaveCount(0);

      await page.getByRole('button', { name: 'Reactivar' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Sí, reactivar' }).click();
      // La confirmación espera la escritura y el render SSR; en Docker local
      // pueden tardar más que la aserción visual de cinco segundos por defecto.
      await expect(page.getByText('Activa', { exact: true })).toBeVisible({ timeout: 15_000 });
    } finally {
      if (id) {
        // Sin DELETE (RNF26): la limpieza es un borrado logico.
        const login = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
          data: { email: 'coord.cl@fge.org', password: CLAVE },
        });
        const { access_token } = (await login.json()) as { access_token: string };
        const limpieza = await request.patch(`${SUPABASE_URL}/rest/v1/organizaciones?id=eq.${id}`, {
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}`, Prefer: 'return=minimal' },
          data: { eliminado_en: new Date().toISOString() },
        });
        expect(limpieza.ok()).toBe(true);
      }
    }
  });
});
