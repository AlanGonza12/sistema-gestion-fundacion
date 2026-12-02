import { expect, test, type Page } from '@playwright/test';
import { abrirMenuSiMovil, selectorPais } from './fixtures/menu';

const PASSWORD = 'fge2026';

// Los intentos de acceso forman parte de RNF4. Ejecutarlos en paralelo con la
// misma cuenta convertiría la propia protección antibloqueo en una carrera.
test.describe.configure({ mode: 'serial' });

async function iniciarSesion(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test('el Administrador inicia y cierra sesion con acceso a administracion', async ({ page }, testInfo) => {
  await iniciarSesion(page, 'admin@fge.org');
  await abrirMenuSiMovil(page, testInfo);

  const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(navegacion.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
  await expect(navegacion.getByRole('link', { name: 'Usuarios' })).toBeVisible();
  await expect(navegacion.getByRole('link', { name: 'Países' })).toBeVisible();
  await expect(navegacion.getByRole('link', { name: 'Coberturas' })).toBeVisible();
  await expect(navegacion.getByRole('link', { name: 'Programas' })).toBeVisible();

  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Administración del sistema' })).toBeVisible();
  await expect(selectorPais(page, testInfo)).toHaveValue(/.+/);
  await expect(selectorPais(page, testInfo).locator('option')).toHaveCount(3);

  await abrirMenuSiMovil(page, testInfo);
  await page.getByRole('link', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);
  // RF01/RNF38: se comprueba la sesión retirada, además del destino del logout.
  expect((await page.context().cookies()).filter(cookie => cookie.name.includes('auth-token'))).toHaveLength(0);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login$/);
});

// RF18 y HU08: la lectura es multipais. El Coordinador abre en su pais y el
// selector le ofrece los tres, marcando los que son solo de consulta.
test('un Coordinador abre en su pais principal, consulta los tres y no entra a admin', async ({ page }, testInfo) => {
  await iniciarSesion(page, 'coord.cl@fge.org');

  const selector = selectorPais(page, testInfo);
  await expect(selector.locator('option')).toHaveText([
    'Chile — tu país',
    'Argentina — solo consulta',
    'Uruguay — solo consulta',
  ]);
  await expect(selector.locator('option:checked')).toHaveText('Chile — tu país');
  await abrirMenuSiMovil(page, testInfo);
  const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(navegacion.getByRole('link', { name: 'Inicio' })).toBeVisible();
  await expect(navegacion.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);

  await page.goto('/admin/usuarios');
  await expect(page).toHaveURL(/\/app$/);
  // RF18/RNF38: el rechazo vuelve al Inicio vigente de la candidata integrada.
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio', exact: true })).toBeVisible();
});

test('la cuenta técnica de Invitado solo accede en modo consulta', async ({ page }, testInfo) => {
  await iniciarSesion(page, 'invitado@fge.org');
  await abrirMenuSiMovil(page, testInfo);

  await expect(page.getByText('Invitado', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(selectorPais(page, testInfo)).toHaveCount(0);
  const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(navegacion.getByRole('link', { name: 'Inicio' })).toBeVisible();
  await expect(navegacion.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/app$/);
});

test('las pantallas administrativas muestran formularios y acciones de edicion', async ({ page }) => {
  await iniciarSesion(page, 'admin@fge.org');

  await page.goto('/admin/usuarios');
  await expect(page.getByRole('heading', { name: 'Alta de Coordinador' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled();
  await page.getByText('Editar', { exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Guardar cambios' }).first()).toBeVisible();

  await page.goto('/admin/paises');
  await expect(page.getByRole('heading', { name: 'Alta de país' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar país' })).toBeEnabled();
  await page.getByText('Editar', { exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Guardar cambios' }).first()).toBeVisible();

  await page.goto('/admin/coberturas');
  await expect(page.getByRole('heading', { name: 'Otorgar cobertura temporal' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Otorgar cobertura' })).toBeEnabled();

  await page.goto('/admin/programas');
  const nuevoPrograma = page.getByRole('button', { name: 'Nuevo programa', exact: true });
  await nuevoPrograma.click();
  const altaPrograma = page.getByRole('dialog', { name: 'Nuevo programa', exact: true });
  await expect(altaPrograma.getByRole('button', { name: 'Registrar Programa' })).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(nuevoPrograma).toBeFocused();
  await page.getByRole('button', { name: 'Editar' }).first().click();
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
});
