import { expect, test, type Page } from '@playwright/test';

// Sin cuentas ni BDD: el contrato público se simula en el límite HTTP del navegador.
const idPrograma = '11111111-1111-4111-8111-111111111111';
const idMedio = '22222222-2222-4222-8222-222222222222';
const urlFirmada = 'https://medios.fge.test/storage/v1/object/sign/recurso.png?token=firma-de-prueba';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j4ioAAAAASUVORK5CYII=', 'base64');
const programa = (nombre = 'Programa publicado') => ({
  id: idPrograma, nombre, descripcion: 'Descripción institucional vigente.',
  lineas: [{ id: idMedio, nombre: 'Acompañamiento', resultadoEsperado: 'Fortalecer a las organizaciones.' }],
});
type Respuesta = { status: number; body: unknown };
const ok = (datos: unknown): Respuesta => ({ status: 200, body: { datos } });

async function abrirMenuPublico(page: Page) {
  const resumen = page.locator('.fge-menu-movil > summary');
  if (await resumen.isVisible() && !await resumen.evaluate((nodo) => (nodo.parentElement as HTMLDetailsElement).open)) await resumen.click();
}

async function simularApi(page: Page) {
  const api: Record<string, Respuesta> = {
    institucional: ok([programa()]),
    cifras: ok([{ pais: { id: idPrograma, codigo: 'CL', nombre: 'Chile' }, organizaciones: 7, beneficiarios: 1250, accionesEjecutadas: 12 }]),
    multimedia: ok([{ id: idMedio, tipoArchivo: 'imagen' }]),
    firma: ok({ url: urlFirmada, venceEn: 300 }),
  };
  const consultas: { ruta: string; cookie?: string }[] = [];
  await page.route('**/api/publico/**', async (route) => {
    const ruta = new URL(route.request().url()).pathname;
    consultas.push({ ruta, cookie: route.request().headers().cookie });
    const clave = ruta.endsWith('/firma') ? 'firma' : ruta.split('/').at(-1)!;
    const respuesta = api[clave] ?? { status: 404, body: {} };
    await route.fulfill({ status: respuesta.status, json: respuesta.body, headers: { 'cache-control': 'no-store' } });
  });
  await page.route('https://medios.fge.test/**', (route) => route.fulfill({ contentType: 'image/png', body: png }));
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    const registro: { ruta: string; cache?: RequestCache; credentials?: RequestCredentials }[] = [];
    Object.defineProperty(window, '__consultasPublicas', { value: registro });
    window.fetch = (input, opciones) => {
      registro.push({ ruta: String(input), cache: opciones?.cache, credentials: opciones?.credentials });
      return original(input, opciones);
    };
  });
  return { api, consultas };
}

async function visibilidad(page: Page, valor: 'visible' | 'hidden') {
  // Simula el evento del navegador sin depender del foco del escritorio/runner.
  await page.evaluate((estado) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: estado });
    document.dispatchEvent(new Event('visibilitychange'));
  }, valor);
}

test.describe('S5-T11 · sitio institucional y publicaciones', () => {
  // Estos casos prueban el cliente. El worker real tiene su propio bloque abajo.
  test.use({ serviceWorkers: 'block' });

  test('rutas institucionales y accesos a catálogo, gestión e Invitados', async ({ page }) => {
    const { consultas } = await simularApi(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comunidades que crecen juntas.');
    await expect(page.locator('[data-publicacion]')).toHaveCount(0);
    expect(consultas.filter(c => /\/(cifras|multimedia)/.test(c.ruta))).toEqual([]);
    await expect(page.getByRole('link', { name: 'Acceder a la plataforma interna', exact: true })).toHaveAttribute('href', '/login');
    await expect(page.getByRole('link', { name: 'Ver catálogo y cotizar', exact: true })).toHaveAttribute('href', '/cotizacion');
    await abrirMenuPublico(page);
    await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Catálogo y cotizaciones', exact: true })).toHaveAttribute('href', '/cotizacion');
    await expect(page.getByRole('link', { name: 'Solicitar acceso como Invitado', exact: true }).first()).toHaveAttribute('href', '/solicitar-acceso');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await nav.getByRole('link', { name: 'Nosotros', exact: true }).click();
    await expect(page).toHaveURL(/\/nosotros\/?$/);
    await abrirMenuPublico(page);
    await expect(nav.getByRole('link', { name: 'Nosotros' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nosotros');
    await nav.getByRole('link', { name: 'Programas', exact: true }).click();
    await expect(page).toHaveURL(/\/programas\/?$/);
    await abrirMenuPublico(page);
    await expect(nav.getByRole('link', { name: 'Programas' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.programa-publico')).toHaveCount(6);
    await expect(page.getByRole('heading', { name: 'Espacios con Valor', exact: true })).toBeVisible();
    expect(consultas).toEqual([]);
    await abrirMenuPublico(page);
    await page.getByRole('link', { name: 'Plataforma interna', exact: true }).click();
    await expect(page).toHaveURL(/\/login\/?$/);
    await page.goto('/nosotros');
    await page.getByRole('link', { name: 'Solicitar acceso como Invitado', exact: true }).first().click();
    await expect(page).toHaveURL(/\/solicitar-acceso\/?$/);
  });

  test('explora seis programas con pestañas, teclado y un único panel activo', async ({ page }) => {
    await page.goto('/');
    const lista = page.getByRole('tablist', { name: 'Programas Institucionales' });
    await expect(lista.getByRole('tab')).toHaveCount(6);
    await expect(lista.locator('svg, img')).toHaveCount(0);
    await lista.getByRole('tab', { name: 'Una Vuelta +', exact: true }).click();
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await expect(page.getByRole('tabpanel')).toContainText('economía circular');
    await expect(page.getByRole('tabpanel').getByRole('listitem')).toHaveCount(3);
    await page.keyboard.press('End');
    await expect(lista.getByRole('tab', { name: 'Donación de Recursos' })).toBeFocused();
    await expect(page.getByRole('tabpanel')).toContainText('Campañas recurrentes');
    await page.keyboard.press('Home');
    await expect(lista.getByRole('tab', { name: 'Formalización', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await expect(lista.getByRole('tab', { name: 'Espacios con Valor' })).toBeFocused();
    await expect(page.getByRole('tabpanel')).toContainText('Condiciones dignas');
    await page.keyboard.press('ArrowLeft');
    await expect(lista.getByRole('tab', { name: 'Formalización', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tabpanel')).toBeFocused();
    await expect(page.locator('.landing-imagen figcaption')).toHaveCount(0);
  });

  test('login centrado, footer al final y una página inexistente conserva el estado 404', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/login');
    await expect(page.locator('.acceso-relato')).toHaveCount(0);
    const caja = await page.locator('.acceso-tarjeta').boundingBox();
    expect(Math.abs(caja!.x + caja!.width / 2 - 720)).toBeLessThan(2);
    expect((await page.locator('.fge-pie').boundingBox())!.y).toBeGreaterThanOrEqual(999);
    await page.setViewportSize({ width: 2560, height: 1800 });
    for (const ruta of ['/cotizacion', '/cotizacion/carrito']) {
      await page.goto(ruta);
      const pie = await page.locator('.fge-pie').boundingBox();
      expect(pie!.y + pie!.height).toBeGreaterThanOrEqual(1799);
    }
    const respuesta = await page.goto('/esta-pagina-no-existe-fge');
    expect(respuesta?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No encontramos esta página.');
    await expect(page.getByRole('link', { name: 'Volver al Inicio', exact: true })).toHaveAttribute('href', '/');
  });

  test('el cambio de programa responde a pulsaciones rápidas y respeta movimiento reducido', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Formalización', exact: true }).focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('tab', { name: 'Voluntariado Corporativo', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await expect(page.getByRole('tabpanel')).toContainText('Una hora para salvar al mundo');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('tab', { name: 'Formalización', exact: true }).click();
    await expect(page.getByRole('tabpanel')).toContainText('autonomía');
    expect(await page.getByRole('tabpanel').evaluate((panel) => panel.getAnimations().length)).toBe(0);
  });

  test('contenido estable disponible sin JavaScript ni publicaciones incrustadas', async ({ browser, baseURL, request }) => {
    const contexto = await browser.newContext({ baseURL, javaScriptEnabled: false, serviceWorkers: 'block' });
    try {
      const page = await contexto.newPage();
      const consultasPublicas: string[] = [];
      page.on('request', (peticion) => {
        if (new URL(peticion.url()).pathname.startsWith('/api/publico/')) consultasPublicas.push(peticion.url());
      });
      for (const [ruta, titulo, publicaciones] of [
        ['/', 'Comunidades que crecen juntas.', 0],
        ['/nosotros', 'Nosotros', 0],
        ['/programas', 'Programas Institucionales', 0],
      ] as const) {
        await page.goto(ruta);
        expect(new URL(page.url()).pathname.replace(/\/$/, '')).toBe(ruta.replace(/\/$/, ''));
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
        if (ruta === '/') {
          await expect(page.locator('[data-programa-panel]')).toHaveCount(6);
          for (const panel of await page.locator('[data-programa-panel]').all()) await expect(panel).toBeVisible();
        }
        await expect(page.getByRole('navigation', { name: 'Accesos' })).toBeVisible();
        await expect(page.getByRole('navigation', { name: 'Accesos' }).getByRole('link', { name: 'Acceso del equipo' })).toHaveAttribute('href', '/login');
        await expect(page.getByRole('navigation', { name: 'Accesos' }).getByRole('link', { name: 'Catálogo y cotizaciones' })).toHaveAttribute('href', '/cotizacion');
        await expect(page.getByRole('navigation', { name: 'Accesos' }).getByRole('link', { name: 'Solicitar acceso como Invitado' })).toHaveAttribute('href', '/solicitar-acceso');
        const html = await (await request.get(ruta)).text();
        expect(html).not.toContain('firma-de-prueba');
        expect(html).not.toContain('Programa publicado');
        await expect(page.locator('[data-publicacion]')).toHaveCount(publicaciones);
        if (ruta === '/programas') {
          const detalles = page.locator('noscript details');
          await expect(detalles).toHaveCount(6);
          await detalles.first().locator('summary').click();
          await expect(detalles.first().locator('p')).toBeVisible();
        }

      }
      expect(consultasPublicas).toEqual([]);
    } finally { await contexto.close(); }
  });

  test('solo publica seis resúmenes oficiales, sin datos de API ni líneas de gestión', async ({ page }) => {
    const { api, consultas } = await simularApi(page);
    api.institucional = ok([{ ...programa('<img src=x onerror="window.__xss=true">'), descripcion: 'MARCADOR_INTERNO_NO_PUBLICAR', lineas: [{ nombre: 'LINEA_INTERNA_NO_PUBLICAR' }] }]);
    await page.goto('/programas');
    await expect(page.locator('.programa-publico > h2')).toHaveText(['Formalización', 'Espacios con Valor', 'Referentes al Frente', 'Una Vuelta +', 'Voluntariado Corporativo', 'Donación de Recursos']);
    await expect(page.locator('[data-publicacion], [data-contenido], .lineas')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Volver a consultar' })).toHaveCount(0);
    await expect(page.getByText('MARCADOR_INTERNO_NO_PUBLICAR')).toHaveCount(0);
    await expect(page.getByText('LINEA_INTERNA_NO_PUBLICAR')).toHaveCount(0);
    expect(await page.evaluate(() => '__xss' in window)).toBe(false);
    expect(consultas).toEqual([]);
    api.institucional = { status: 503, body: {} };
    await page.reload();
    await expect(page.locator('.programa-publico')).toHaveCount(6);
    expect(consultas).toEqual([]);
  });

  test('el catálogo institucional permanece estable al cambiar de pestaña sin consultar APIs', async ({ page, context }) => {
    const { consultas } = await simularApi(page);
    await page.goto('/programas');
    await context.addCookies([{ name: 's5_t11_sesion_ficticia', value: 'no-enviar', url: page.url() }]);
    await visibilidad(page, 'hidden');
    await visibilidad(page, 'visible');
    await expect(page.locator('.programa-publico')).toHaveCount(6);
    expect(consultas).toEqual([]);
    await page.getByRole('button', { name: 'Conocer programa', exact: true }).first().click();
    const detalle = page.getByRole('dialog', { name: 'Formalización', exact: true });
    await expect(detalle).toBeVisible();
    await expect(detalle).toContainText('personalidad jurídica');
    await page.keyboard.press('Shift+Tab');
    await expect(detalle.getByRole('button', { name: 'Volver a los programas' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(detalle.getByRole('button', { name: 'Cerrar detalle' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(detalle).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Conocer programa', exact: true }).first()).toBeFocused();
    await page.getByRole('button', { name: 'Conocer programa', exact: true }).nth(1).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Volver a los programas' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Conocer programa', exact: true }).first().click();
    await page.mouse.click(4, 4);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/programas\/?$/);
  });

  test('Nosotros presenta tres pilares y accesos con destinos reales', async ({ page }) => {
    await page.goto('/nosotros');
    await expect(page.locator('.pilar h3')).toHaveText(['Acompañamiento territorial', 'Metodología y programas', 'Transparencia y resguardo']);
    const accesos = page.locator('.institucional-accesos');
    await expect(accesos.getByRole('link', { name: 'Solicitar acceso como Invitado', exact: true })).toHaveAttribute('href', '/solicitar-acceso');
    await expect(accesos.getByRole('link', { name: 'Acceso del equipo', exact: true })).toHaveAttribute('href', '/login');
    await expect(page.locator('.fge-pie-final')).toContainText('Fundación Gestionar Esperanzas');
  });

  test('390 px, objetivos de 48 px y recorrido con teclado', async ({ page }) => {
    await simularApi(page);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const ruta of ['/', '/nosotros', '/programas']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('[data-contenido][aria-busy="true"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const pequenos = await page.locator('.publico a, .publico button').evaluateAll((elementos) => elementos.filter((nodo) => {
        const caja = nodo.getBoundingClientRect();
        return caja.width > 0 && caja.height > 0 && (caja.width < 48 || caja.height < 48);
      }).map((nodo) => nodo.textContent));
      expect(pequenos).toEqual([]);
      // El enlace para saltar es el primer foco y lleva al main.
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('main')).toBeFocused();
    }
    await page.goto('/');
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Fundación Gestionar Esperanzas, inicio', exact: true })).toBeFocused();
    if (await page.locator('.fge-menu-movil > summary').isVisible()) {
      await page.locator('.fge-menu-movil > summary').focus();
      await page.keyboard.press('Enter');
    }
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Nosotros' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/nosotros\/?$/);
  });

  test('manifiesto, theme e iconos reales con las dimensiones declaradas', async ({ page, request }) => {
    await simularApi(page);
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.json');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#4c4688');
    const respuesta = await request.get('/manifest.json');
    expect(respuesta.ok()).toBe(true);
    const manifiesto = await respuesta.json();
    expect(manifiesto).toMatchObject({ start_url: '/', scope: '/', theme_color: '#4c4688', display: 'standalone' });
    expect(manifiesto.icons).toHaveLength(3);
    for (const icono of manifiesto.icons) {
      const respuestaIcono = await request.get(icono.src);
      const bytes = await respuestaIcono.body();
      expect(respuestaIcono.headers()['content-type']).toContain('image/png');
      expect(bytes.subarray(1, 4).toString()).toBe('PNG');
      expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icono.sizes);
      expect(bytes.length).toBeGreaterThan(1000);
    }
    expect(manifiesto.icons.some((icono: { purpose: string }) => icono.purpose === 'maskable')).toBe(true);
    const favicon = await request.get('/favicon.svg');
    expect(favicon.ok()).toBe(true);
    const svgFavicon = await favicon.text();
    expect(svgFavicon).toContain('<svg');
    expect(svgFavicon).toMatch(/<rect[^>]+rx="36"[^>]+fill="#ffffff"/);
    const logo = page.locator('.fge-identidad svg image');
    await expect(logo).toHaveAttribute('href', '/icons/logo-fge.png');
    await expect.poll(() => logo.evaluate(async (nodo) => {
      const imagen = new Image();
      imagen.src = nodo.getAttribute('href')!;
      await imagen.decode();
      return imagen.naturalWidth > 0;
    })).toBe(true);
  });
});

test.describe('S5-T11 · worker real y privacidad offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('cachea solo la lista estática, consulta datos frescos y nunca recupera privados offline', async ({ page, context }) => {
    await page.goto('/nosotros');
    await page.evaluate(async () => {
      // En dev la aplicación no lo registra: instalación explícita solo para esta prueba.
      await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
      });
    });
    let revision = 0;
    let peticionesWorker = 0;
    const privadas = ['/api/publico/cifras', '/api/publico/multimedia', `/api/publico/multimedia/${idMedio}/firma`, '/app/__s5_t11_privado', '/__s5_t11_documento.pdf'];
    const atender = async (route: import('@playwright/test').Route) => {
      if (route.request().serviceWorker()) peticionesWorker++;
      const ruta = new URL(route.request().url()).pathname;
      const body = ruta === '/api/publico/cifras' ? JSON.stringify({ revision: ++revision }) : 'MARCADOR_PRIVADO_SOLO_EN_RED';
      await route.fulfill({ body, contentType: ruta.endsWith('.pdf') ? 'application/pdf' : 'text/plain', headers: { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } });
    };
    for (const ruta of privadas) await context.route(`**${ruta}`, atender);
    await context.route('https://medios.fge.test/**', atender);
    const revisiones = await page.evaluate(async () => {
      const a = await (await fetch('/api/publico/cifras')).json();
      const b = await (await fetch('/api/publico/cifras')).json();
      return [a.revision, b.revision];
    });
    expect(revisiones).toEqual([1, 2]);
    await page.evaluate(async ({ rutas, firma }) => {
      for (const ruta of [...rutas, firma, '/icons/fge-192.png?token=no-cachear']) await fetch(ruta, { credentials: 'omit' });
    }, { rutas: privadas.slice(1), firma: urlFirmada });
    expect(peticionesWorker).toBeGreaterThanOrEqual(2);
    const cacheadas = await page.evaluate(async () => {
      const todas = await Promise.all((await caches.keys()).map(async (clave) => (await (await caches.open(clave)).keys()).map((peticion) => new URL(peticion.url).pathname + new URL(peticion.url).search)));
      return todas.flat().sort();
    });
    expect(cacheadas).toEqual(['/favicon.svg', '/icons/fge-192.png', '/icons/fge-512.png', '/icons/fge-maskable-512.png', '/icons/logo-fge.png', '/manifest.json', '/offline.html'].sort());
    await context.unrouteAll({ behavior: 'wait' });
    await context.setOffline(true);
    // Ningún dato dinámico/PDF/firma debe tener fallback ni respuesta almacenada.
    const resultados = await page.evaluate(async (rutas) => Promise.all(rutas.map(async (ruta) => {
      try { await fetch(ruta); return 'respuesta'; } catch { return 'sin-red'; }
    })), [...privadas, urlFirmada]);
    expect(resultados.every((resultado) => resultado === 'sin-red')).toBe(true);
    await page.goto('/app/__s5_t11_privado');
    await expect(page.getByRole('heading', { name: 'Necesitas conexión para continuar' })).toBeVisible();
    await expect(page.getByText('MARCADOR_PRIVADO_SOLO_EN_RED')).toHaveCount(0);
    await expect(page.locator('script, form, input')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Volver a intentar desde el inicio' })).toHaveAttribute('href', '/');
  });
});
