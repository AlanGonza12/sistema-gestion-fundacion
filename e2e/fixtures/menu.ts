import type { Locator, Page, TestInfo } from '@playwright/test';

/**
 * En el perfil movil el menu principal, la cuenta y "Cerrar sesion" viven
 * dentro del menu colapsable (RNF10). Las pruebas que los usan lo abren
 * primero; en escritorio ya estan a la vista.
 */
export async function abrirMenuSiMovil(page: Page, testInfo: TestInfo) {
  if (testInfo.project.name !== 'mobile') return;
  const menu = page.locator('details:has(> summary)', { hasText: 'Menú' });
  if (!(await menu.evaluate((e) => (e as HTMLDetailsElement).open))) {
    await menu.locator('summary').click();
  }
}

/**
 * Selector de pais visible en el perfil de la prueba. El shell lo pinta en la
 * barra lateral (escritorio) y dentro del menu colapsable (movil), cada uno
 * con su id.
 */
export function selectorPais(page: Page, testInfo: TestInfo): Locator {
  return page.locator(testInfo.project.name === 'mobile' ? '#pais-activo-movil' : '#pais-activo');
}
