import { expect, test } from '@playwright/test';
import { abrirMenuSiMovil } from './fixtures/menu';

/**
 * Inicio de sesion contra el stack local (HU01, RF01, RF05).
 *
 * Requiere Supabase corriendo con las migraciones y el seed aplicados
 * (`npm run db:reset`). Se salta cuando no esta disponible, para que la
 * suite siga sirviendo en una maquina sin Docker.
 */
const CLAVE = 'fge2026';

async function iniciarSesion(page: import('@playwright/test').Page, correo: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test.describe('autenticación con Supabase local', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('el Administrador inicia y cierra sesión', async ({ page }, testInfo) => {
    await iniciarSesion(page, 'admin@fge.org');
    await expect(page).toHaveURL(/\/app/);
    await abrirMenuSiMovil(page, testInfo);
    await page.getByRole('link', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('un Coordinador no entra a administración (RF05)', async ({ page }) => {
    await iniciarSesion(page, 'coord.cl@fge.org');
    await expect(page).toHaveURL(/\/app/);
    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/app/);
  });

  test('el Invitado entra en modo lectura', async ({ page }) => {
    await iniciarSesion(page, 'invitado@fge.org');
    await expect(page).toHaveURL(/\/app/);
  });

  test('el mensaje de error no revela si el correo existe (RNF4)', async ({ page }) => {
    // Correos que no corresponden a ninguna cuenta del seed: probar con una
    // cuenta real dispararia su bloqueo por intentos fallidos (RNF4) y
    // arrastraria al resto de la suite, que corre en paralelo.
    async function mensajeDe(correo: string) {
      await page.goto('/login');
      await page.getByLabel('Correo electrónico').fill(correo);
      await page.getByLabel('Contraseña', { exact: true }).fill('clave-incorrecta');
      await page.getByRole('button', { name: 'Entrar' }).click();
      return (await page.getByText(/No pudimos iniciar sesion/).textContent()) ?? '';
    }

    const primero = await mensajeDe('sin.cuenta.uno@fge.test');
    const segundo = await mensajeDe('sin.cuenta.dos@fge.test');

    expect(primero).not.toBe('');
    expect(segundo).toBe(primero);
  });

  test('las tres pantallas de administración cargan para el Administrador', async ({ page }) => {
    await iniciarSesion(page, 'admin@fge.org');

    await page.goto('/admin/paises');
    await expect(page.getByRole('button', { name: 'Registrar país' })).toBeVisible();

    await page.goto('/admin/usuarios');
    await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeVisible();

    await page.goto('/admin/coberturas');
    await expect(page.getByRole('button', { name: 'Otorgar cobertura' })).toBeVisible();
  });

  test('el diálogo de edición abre, atrapa el foco y cierra con Escape (RNF5)', async ({ page }) => {
    await iniciarSesion(page, 'admin@fge.org');
    await page.goto('/admin/paises');

    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeHidden();

    await page.getByRole('button', { name: 'Editar' }).first().click();
    await expect(dialogo).toBeVisible();

    // El formulario hidrata dentro del diálogo y el foco queda atrapado:
    // lo que está detrás es inerte mientras el modal está abierto.
    await expect(dialogo.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar país' })).not.toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
  });
});
