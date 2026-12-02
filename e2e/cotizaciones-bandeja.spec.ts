import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test.describe('Bandeja de cotizaciones', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local con datos ficticios');

  test.beforeAll(async ({ browser }) => {
    if (process.env.E2E_AUTH !== '1') return;
    const contexto = await browser.newContext();
    try {
      const page = await contexto.newPage();
      await page.goto('/cotizacion');
      await page.locator('[data-agregar]:visible').first().click();
      await page.goto('/cotizacion/carrito');
      await page.getByRole('link', { name: /Continuar con la solicitud/ }).click();
      await page.getByLabel('Nombre completo *').fill('Persona ficticia bandeja E2E');
      await page.getByLabel('Correo electrónico *').fill('bandeja-e2e@example.org');
      await page.getByLabel('Mensaje adicional *').fill(`Fixture bandeja E2E ${randomUUID()}`);
      await page.getByRole('button', { name: /Enviar solicitud/ }).click();
      await expect(page.getByRole('heading', { name: 'Solicitud enviada con éxito' })).toBeVisible();
    } finally {
      await contexto.close();
    }
  });
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('admin@fge.org');
    await page.getByLabel('Contraseña', { exact: true }).fill('fge2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL(/\/app(?:\?|$)/);
    await page.goto('/app/cotizaciones');
  });

  test('busca una referencia y conserva filtros y detalle al guardar sin navegar', async ({ page }) => {
    const primera = page.locator('.cotizaciones-lista article').first();
    const referencia = (await primera.locator('.cotizaciones-referencia').innerText()).slice(1);
    const pais = (await primera.locator('.cotizaciones-meta').first().innerText()).split(' · ')[0];
    await page.getByRole('searchbox', { name: 'Buscar solicitud' }).fill(referencia);
    await page.locator('[data-cotizaciones]').getByRole('combobox', { name: 'País', exact: true }).selectOption({ label: pais });
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(page.locator('[data-cotizaciones]')).not.toHaveAttribute('aria-busy');
    await expect(page.locator('.cotizaciones-lista article')).toHaveCount(1);
    const solicitudes = page.locator('.cotizaciones-lista article');
    await solicitudes.locator('summary').click();
    const estado = await solicitudes.getByRole('combobox', { name: 'Nuevo estado' }).inputValue();
    // El marcador sobrevive solamente si no se reemplaza el documento completo.
    await page.evaluate(() => { document.documentElement.dataset.pruebaBandeja = 'presente'; });
    await solicitudes.getByRole('button', { name: 'Guardar estado' }).click();
    await expect(page.getByRole('status')).toHaveText('Cotización actualizada.');
    expect(new URL(page.url()).searchParams.get('busqueda')).toBe(referencia);
    expect(new URL(page.url()).searchParams.get('paisId')).toBeTruthy();
    await expect(solicitudes.locator('details')).toHaveAttribute('open');
    await expect(solicitudes.getByRole('combobox', { name: 'Nuevo estado' })).toHaveValue(estado);
    await expect(solicitudes).toContainText('Última gestión:');
    expect(await page.evaluate(() => document.documentElement.dataset.pruebaBandeja)).toBe('presente');
  });

  test('muestra vacío, recupera resultados y permite reintentar tras un fallo de red', async ({ page }) => {
    await page.evaluate(() => { document.documentElement.dataset.pruebaEnlacesBandeja = 'presente'; });
    await page.getByRole('searchbox', { name: 'Buscar solicitud' }).fill('referencia-que-no-existe-63');
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'No hay solicitudes para este filtro.' })).toBeVisible();
    await page.getByRole('link', { name: 'Ver todas las solicitudes' }).click();
    await expect(page.locator('.cotizaciones-lista article').first()).toBeVisible();
    await expect(page.locator('[data-cotizaciones]')).not.toHaveAttribute('aria-busy');
    expect(await page.evaluate(() => document.documentElement.dataset.pruebaEnlacesBandeja)).toBe('presente');
    const rutaBandeja = (url: URL) => url.pathname === '/app/cotizaciones';
    await page.route(rutaBandeja, route => route.abort('failed'));
    const falloRed = page.waitForEvent('requestfailed', { predicate: request => new URL(request.url()).pathname === '/app/cotizaciones' });
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await falloRed;
    await expect(page.getByRole('alert')).toContainText('Revisa tu conexión');
    await expect(page.getByRole('button', { name: 'Filtrar', exact: true })).toBeEnabled();
    await page.unroute(rutaBandeja);
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(page.locator('[data-cotizaciones]')).not.toHaveAttribute('aria-busy');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.cotizaciones-lista article').first()).toBeVisible();
  });

  test('adapta detalle y controles al móvil sin desbordamiento', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const solicitud = page.locator('.cotizaciones-lista article').first();
    await solicitud.locator('summary').click();
    await expect(solicitud.getByRole('button', { name: 'Guardar estado' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const selector of ['[name="busqueda"]', '[name="paisId"]', '.cotizaciones-boton.principal']) {
      expect((await page.locator('[data-cotizaciones]').locator(selector).first().boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await page.locator('.cotizaciones-carga div').first().evaluate(elemento => getComputedStyle(elemento, '::after').animationName)).toBe('none');
    await page.setViewportSize({ width: 768, height: 900 });
    const resumen = solicitud.locator('summary');
    for (const selector of ['.cotizaciones-pill', '.cotizaciones-chevron']) {
      const caja = (await resumen.locator(selector).boundingBox())!;
      const contenedor = (await resumen.boundingBox())!;
      expect(caja.x + caja.width).toBeLessThanOrEqual(contenedor.x + contenedor.width);
    }
  });

  test('los formularios conservan filtros y estado sin JavaScript', async ({ page, browser }) => {
    const referencia = (await page.locator('.cotizaciones-referencia').first().innerText()).slice(1);
    const contexto = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
    try {
      const html = await contexto.newPage();
      await html.goto(new URL('/app/cotizaciones', page.url()).href);
      await html.getByRole('searchbox', { name: 'Buscar solicitud' }).fill(referencia);
      await html.getByRole('button', { name: 'Filtrar', exact: true }).click();
      const solicitud = html.locator('.cotizaciones-lista article');
      await expect(solicitud).toHaveCount(1);
      await solicitud.locator('summary').click();
      await solicitud.getByRole('button', { name: 'Guardar estado' }).click();
      await expect(html.getByRole('status')).toHaveText('Cotización actualizada.');
      expect(new URL(html.url()).searchParams.get('busqueda')).toBe(referencia);
      await expect(solicitud.locator('details')).toHaveAttribute('open');
    } finally { await contexto.close(); }
  });
});
