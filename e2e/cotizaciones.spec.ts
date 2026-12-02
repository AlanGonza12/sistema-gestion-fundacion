import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { abrirMenuSiMovil } from './fixtures/menu';

test.describe('Catálogo, cotizaciones y auditoría', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local con las migraciones de la candidata');

  test('el formulario público no exige sesión y conserva el catálogo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Ver catálogo y cotizar', exact: true }).click();
    await expect(page).toHaveURL(/\/cotizacion\/?$/);
    await expect(page.getByRole('heading', { name: 'Productos con propósito' })).toBeVisible();
    await expect(page.getByLabel('Ver productos de')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver mi cotización' })).toBeVisible();
    expect(await page.context().cookies()).toEqual([]);
  });

  test('muestra cinco productos de prueba con imagen y filtra por país', async ({ page }) => {
    await page.goto('/cotizacion');
    await expect(page.locator('[data-producto] h2')).toHaveText(['Producto 1', 'Producto 2', 'Producto 3', 'Producto 4', 'Producto 5']);
    await expect(page.locator('[data-result-count]')).toHaveText('5');
    const imagen = page.getByRole('img', { name: 'Imagen de muestra de Producto 1', exact: true });
    await expect(imagen).toBeVisible();
    await expect.poll(() => imagen.evaluate((elemento: HTMLImageElement) => elemento.naturalWidth)).toBeGreaterThan(0);
    expect((await imagen.boundingBox())!.height).toBeGreaterThan(200);
    await page.getByLabel('Ver productos de').selectOption({ label: 'Argentina' });
    await expect(page.locator('[data-producto]:visible h2')).toHaveText(['Producto 3', 'Producto 4']);
    await expect(page.locator('[data-result-count]')).toHaveText('2');
    await page.getByLabel('Ver productos de').selectOption('');
    await expect(page.locator('[data-producto]:visible')).toHaveCount(5);
  });

  test('abre el detalle y agrega el mismo producto al carrito desde ambas vistas', async ({ page }) => {
    await page.goto('/cotizacion');
    const tarjeta = page.locator('[data-producto]').filter({ has: page.getByRole('heading', { name: 'Producto 1', exact: true }) });
    await tarjeta.locator('[data-agregar]').click();
    await tarjeta.getByRole('img').click();
    await expect(page).toHaveURL(/\/cotizacion\/productos\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Producto 1');
    await expect(page.getByRole('link', { name: 'Volver al catálogo', exact: true })).toHaveCount(1);
    await expect(page.getByText(/Producto de prueba 1 para visualizar/)).toBeVisible();
    await expect(page.getByRole('img', { name: 'Imagen de muestra de Producto 1', exact: true })).toBeVisible();
    await expect(page.locator('[data-cart-count]')).toHaveText('1');
    await page.getByRole('button', { name: 'Agregar a mi cotización', exact: true }).click();
    await expect(page.locator('[data-cart-count]')).toHaveText('2');
    await page.getByRole('link', { name: 'Ver mi cotización', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Mi cotización', exact: true })).toBeVisible();
    await expect(page.locator('#carrito-lista h2')).toHaveText('Producto 1');
    await expect(page.locator('[data-total-unidades]')).toHaveText('2');
  });

  test('el detalle rechaza identificadores inválidos o productos inexistentes', async ({ page }) => {
    for (const id of ['no-es-un-id', 'ffffffff-ffff-4fff-8fff-ffffffffffff']) {
      const respuesta = await page.goto(`/cotizacion/productos/${id}`);
      expect(respuesta?.status()).toBe(404);
      await expect(page.getByRole('heading', { name: 'Producto no disponible', exact: true })).toBeVisible();
      await expect(page.locator('[data-agregar]')).toHaveCount(0);
    }
  });

  test('el Administrador consulta y filtra un evento real de auditoría', async ({ page }) => {
    const marcador = `Solicitud ficticia auditoría ${randomUUID()}`;
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('admin@fge.org');
    await page.getByLabel('Contraseña').fill('fge2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL(/\/app(?:\?|$)/);
    // La creación por la Action existente genera el evento mediante el trigger real.
    // Ejecutar únicamente contra el stack local aislado preparado para E2E.
    await page.goto('/app/privacidad');
    await page.getByLabel('Persona solicitante *', { exact: true }).fill(marcador);
    await page.getByLabel('Datos afectados *', { exact: true }).fill('Datos ficticios de una prueba de acceso');
    await page.getByLabel('Detalle de la solicitud *', { exact: true }).fill('Validación local de trazabilidad, sin datos reales.');
    const responsable = await page.locator('select[name="responsableId"]').first().locator('option').nth(1).getAttribute('value');
    expect(responsable).toBeTruthy();
    await page.getByLabel('Persona responsable *', { exact: true }).selectOption(responsable!);
    await page.getByRole('button', { name: 'Registrar solicitud', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Solicitud registrada.');
    const solicitud = page.locator('article').filter({ hasText: marcador });
    const id = await solicitud.getAttribute('data-solicitud-id');
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    const filtros = new URLSearchParams({ tabla: 'solicitudes_datos_personales', registroId: id!, operacion: 'INSERT' });
    const respuesta = await page.goto(`/admin/auditoria?${filtros}`);
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Auditoría' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    const evento = page.getByRole('region', { name: 'Registros de auditoría' }).locator('details');
    await expect(evento).toHaveCount(1);
    await evento.locator('summary').click();
    await expect(evento.locator('pre').last()).toContainText(marcador);
    await expect(evento.locator('pre').last()).toContainText(responsable!);
    await expect(evento).toContainText(id!);
    await expect(page.getByRole('button', { name: /Editar|Eliminar|Guardar/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Solicitudes de datos personales', exact: true })).toHaveAttribute('href', '/app/privacidad');
    await page.getByLabel('Operación', { exact: true }).fill('DELETE');
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText('No hay registros para estos filtros.', { exact: true })).toBeVisible();
  });

  test('una cotización pública aparece en la bandeja y permite actualizar su estado', async ({ page }, testInfo) => {
    const mensaje = `Prueba E2E ${randomUUID()}`;
    await page.goto('/');
    await page.getByRole('link', { name: 'Ver catálogo y cotizar', exact: true }).click();
    const producto = await page.locator('[data-producto]:visible h2').first().innerText();
    expect(producto).toBeTruthy();
    await page.locator('[data-agregar]:visible').first().click();
    await page.goto('/cotizacion/carrito');
    await expect(page.getByRole('heading', { name: 'Mi cotización' })).toBeVisible();
    await page.getByRole('button', { name: 'Aumentar cantidad' }).click();
    await expect(page.locator('[data-total-unidades]')).toHaveText('2');
    await page.getByRole('link', { name: /Continuar con la solicitud/ }).click();
    await page.getByLabel('Nombre completo *').fill('Persona ficticia E2E');
    await page.getByLabel('Correo electrónico *').fill('e2e@example.org');
    await page.getByLabel('Mensaje adicional *').fill(mensaje);
    await page.getByRole('button', { name: /Enviar solicitud/ }).click();
    await expect(page.getByRole('heading', { name: 'Solicitud enviada con éxito' })).toBeVisible();
    await expect(page.getByText(/^Referencia:/)).toContainText(/[0-9a-f-]{36}/);
    await expect(page.locator('[data-cart-count]')).toHaveText('0');
    expect(await page.evaluate(() => localStorage.getItem('fge-cotizacion-cart-v1'))).toBeNull();
    expect(await page.context().cookies()).toEqual([]);

    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('admin@fge.org');
    await page.getByLabel('Contraseña').fill('fge2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL(/\/app(?:\?|$)/);
    await abrirMenuSiMovil(page, testInfo);
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Cotizaciones', exact: true }).click();
    const solicitud = page.locator('article').filter({ hasText: mensaje });
    await expect(solicitud.getByRole('heading')).toHaveText(`${producto} x2`);
    await solicitud.locator('summary').click();
    await expect(solicitud.getByRole('table', { name: 'Productos solicitados' })).toContainText(producto);
    await solicitud.getByRole('combobox', { name: 'Nuevo estado' }).selectOption('cerrada');
    await solicitud.getByRole('button', { name: 'Guardar estado', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Cotización actualizada.');
    await page.getByRole('combobox', { name: 'Estado', exact: true }).selectOption('cerrada');
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(solicitud.getByRole('combobox', { name: 'Nuevo estado' })).toHaveValue('cerrada');
  });

  test('el Coordinador encuentra la bandeja desde su menú', async ({ page }, testInfo) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
    await page.getByLabel('Contraseña', { exact: true }).fill('fge2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL(/\/app(?:\?|$)/);
    await abrirMenuSiMovil(page, testInfo);
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Cotizaciones', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Cotizaciones', exact: true })).toBeVisible();
    await expect(page.locator('[data-cotizaciones]').getByRole('combobox', { name: 'País', exact: true })).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('el visitante no puede consultar la bandeja por su URL directa', async ({ page }) => {
    await page.goto('/app/cotizaciones');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByRole('heading', { name: 'Cotizaciones', exact: true })).toHaveCount(0);
  });
});
