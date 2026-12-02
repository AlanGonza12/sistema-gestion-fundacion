import { expect, test, type Page } from '@playwright/test';

/**
 * S4-T10 · RNF11/RNF13/RNF34, RF60/RF90.
 * Navegador real, CSS y componentes reales; fixture sin Auth ni Supabase.
 * No acredita la integracion del dashboard SSR con consultas territoriales.
 */
async function abrir(page: Page, modo = 'normal') {
  await page.route('**/__e2e/dashboard?*', (route) => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><html lang="es"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Dashboard · prueba</title>
      <script type="module">import RefreshRuntime from '/@react-refresh';
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;</script>
      <script type="module" src="/@vite/client"></script></head>
      <body><div id="root"></div>
      <script type="module" src="/e2e/fixtures/dashboard-accesibilidad.tsx"></script></body></html>`,
  }));
  await page.goto(`/__e2e/dashboard?modo=${modo}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // Espera tambien el CSS: de otro modo las medidas podrian tomarse sin Tailwind.
  await expect(page.locator('main')).toHaveCSS('padding-top', '16px');
}

test('estado En desarrollo independiente de los tres niveles, legibles sin color', async ({ page }) => {
  await abrir(page);
  for (const [nivel, texto] of [['verde', 'A tiempo'], ['amarillo', 'Próxima a vencer'], ['rojo', 'Vence pronto']]) {
    const fila = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: `Zz E2E ${nivel}`, exact: false }) });
    await expect(fila.getByLabel('Estado: En desarrollo')).toBeVisible();
    const indicador = fila.locator(`[data-urgencia="${nivel}"]`);
    await expect(indicador).toHaveText(texto);
    await expect(indicador.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    await expect(indicador.locator('svg')).toHaveAttribute('data-icono', nivel);
    // Quita toda informacion cromatica: el significado permanece escrito.
    await indicador.evaluate((el) => { el.style.color = 'black'; el.style.backgroundColor = 'white'; });
    await expect(indicador.getByText(texto, { exact: true })).toBeVisible();
  }
});

test('todos los enlaces reciben foco visible con Tab y abren el origen con Enter', async ({ page }) => {
  await abrir(page);
  const enlaces = page.getByRole('link');
  const cantidad = await enlaces.count();
  expect(cantidad).toBe(11);
  for (let i = 0; i < cantidad; i++) {
    await page.keyboard.press('Tab');
    await expect(enlaces.nth(i)).toBeFocused();
    const foco = await enlaces.nth(i).evaluate((el) => {
      const c = getComputedStyle(el);
      return { visible: el.matches(':focus-visible'), outline: parseFloat(c.outlineWidth), shadow: c.boxShadow };
    });
    expect(foco.visible).toBe(true);
    expect(foco.outline > 0 || foco.shadow !== 'none').toBe(true);
  }
  const destino = '/app/planes/plan-prueba/acciones/vencida';
  await expect(enlaces.last()).toHaveAttribute('href', '/app/planes/plan-prueba/acciones/rojo');
  const vencida = page.getByRole('link', { name: /Ver detalle de la acción Zz E2E vencida/ });
  await expect(vencida).toHaveAttribute('href', destino);
  // Recorre de nuevo por teclado hasta la vencida; la respuesta no simula su ficha.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(vencida).toBeFocused();
  await page.route(`**${destino}`, (route) => route.fulfill({ body: 'Origen solicitado', contentType: 'text/plain' }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${destino}$`));
});

test('controles de 48 px sin solaparse, nombres y fechas completos sin scroll horizontal', async ({ page }) => {
  for (const ancho of [320, 393, 768, 1280]) {
    await page.setViewportSize({ width: ancho, height: 568 });
    await abrir(page);
    const medidas = await page.getByRole('link').evaluateAll((enlaces) => enlaces.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }));
    for (const m of medidas) {
      expect(m.width, `ancho del control a ${ancho}`).toBeGreaterThanOrEqual(48);
      expect(m.height, `alto del control a ${ancho}`).toBeGreaterThanOrEqual(48);
    }
    for (let i = 0; i < medidas.length; i++) for (let j = i + 1; j < medidas.length; j++) {
      const a = medidas[i], b = medidas[j];
      expect(a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y).toBe(false);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const nombre of await page.locator('h4').all()) {
      await expect(nombre).not.toHaveCSS('text-overflow', 'ellipsis');
      expect(await nombre.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await expect(page.getByText('Venció el: 2026-10-15')).toBeVisible();
    await expect(page.getByText('Vence el: 2026-10-25')).toBeVisible();
  }
});

test('estados vacios comprensibles sin enlaces a registros inexistentes', async ({ page }) => {
  await abrir(page, 'vacio');
  await expect(page.getByTestId('dashboard-empty')).toContainText('No hay organizaciones ni planes activos');
  await expect(page.getByTestId('listado-seguimiento-empty')).toContainText('No hay acciones próximas a vencer');
  await expect(page.getByRole('link')).toHaveCount(0);
  await expect(page.locator('[data-urgencia]')).toHaveCount(0);
});

test('etiquetas y enlaces conservan contraste de texto de 4,5:1 en el CSS real', async ({ page }) => {
  await abrir(page);
  const razones = await page.locator('[data-urgencia], [aria-label^="Estado:"], a').evaluateAll((elementos) => {
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = 1;
    const ctx = lienzo.getContext('2d')!;
    function luminancia(color: string) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((c) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    }
    return elementos.map((el) => {
      let fondo = el;
      while (getComputedStyle(fondo).backgroundColor === 'rgba(0, 0, 0, 0)' && fondo.parentElement) fondo = fondo.parentElement;
      const a = luminancia(getComputedStyle(el).color);
      const b = luminancia(getComputedStyle(fondo).backgroundColor);
      return { texto: el.textContent, razon: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    });
  });
  expect(razones.length).toBeGreaterThan(7);
  for (const { texto, razon } of razones) expect(razon, texto ?? '').toBeGreaterThanOrEqual(4.5);
});

test('errores anunciables y recuperacion por teclado con controles tactiles', async ({ page }) => {
  await abrir(page, 'error');
  await expect(page.getByRole('alert')).toHaveCount(2);
  for (const boton of await page.getByRole('button', { name: 'Reintentar' }).all()) {
    const r = await boton.boundingBox();
    expect(r!.width).toBeGreaterThanOrEqual(48);
    expect(r!.height).toBeGreaterThanOrEqual(48);
  }
  // Cada componente recupera su propio error, sin ocultar el error del otro.
  for (let i = 0; i < 2; i++) {
    await abrir(page, 'error');
    for (let tab = 0; tab <= i; tab++) await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Reintentar' }).nth(i)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toHaveCount(1);
    if (i === 0) await expect(page.getByTestId('metric-orgs')).toHaveText('2');
    else await expect(page.getByTestId('listado-seguimiento')).toBeVisible();
  }
});
