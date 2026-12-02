/** S4-T01/T02: navegación real con cookies de sesión, sin mocks ni service_role.
 * node scripts/medir-rendimiento.mjs --base-url http://127.0.0.1:4325 --iterations 30
 * Credenciales solo en FGE_BENCH_EMAIL/FGE_BENCH_PASSWORD. No se exportan cookies.
 * --scenarios archivo.json permite agregar rutas y selectores cuando se integren.
 * PDF: escenario {id,tipo:"pdf",ruta,rnf:"RNF17",minBytes,expectedText:[],validator}.
 * La ruta PDF debe compilar/generar realmente; HTTP 200 por sí solo no lo acredita.
 */
import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { cpus, totalmem, platform, release } from 'node:os';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { ACCIONES_POR_PAGINA } from '../src/modules/seguimiento/dashboard.ts';

export function resumir(muestras) {
  if (!muestras.length || muestras.some(n => !Number.isFinite(n) || n < 0)) throw new Error('Muestras inválidas');
  const ordenadas = [...muestras].sort((a, b) => a - b);
  // Nearest rank: con 30 muestras, p95 es el valor 29, contando desde 1.
  return {
    n: muestras.length, minimoMs: ordenadas[0],
    promedioMs: muestras.reduce((a, b) => a + b, 0) / muestras.length,
    p95Ms: ordenadas[Math.ceil(0.95 * muestras.length) - 1], maximoMs: ordenadas.at(-1),
  };
}
export function cumple(p95, rnf) {
  return rnf === 'RNF14' ? p95 <= 1500 : p95 < 3000;
}
function argumentos(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--') || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Argumento inválido: ${argv[i]}`);
    result[argv[i].slice(2)] = argv[++i];
  }
  return result;
}
function volumenLocal() {
  const consulta = `select json_build_object(
    'paises',(select count(*) from public.paises),
    'organizaciones',(select count(*) from public.organizaciones),
    'planes',(select count(*) from public.planes),
    'acciones',(select count(*) from public.acciones),
    'organizacionesVolumen',(select count(*) from public.organizaciones where nombre like 'Volumen %'),
    'planesVolumen',(select count(*) from public.planes p join public.organizaciones o on o.id=p.organizacion_id where o.nombre like 'Volumen %'),
    'accionesVolumen',(select count(*) from public.acciones a join public.planes p on p.id=a.plan_id join public.organizaciones o on o.id=p.organizacion_id where o.nombre like 'Volumen %'),
    'huellaAccionesVolumen',(select md5(string_agg(to_jsonb(a)::text,'|' order by a.id)) from public.acciones a join public.planes p on p.id=a.plan_id join public.organizaciones o on o.id=p.organizacion_id where o.nombre like 'Volumen %'),
    'ultimaMigracion',(select max(version) from supabase_migrations.schema_migrations));`;
  const data = JSON.parse(execFileSync('docker', ['exec', 'supabase_db_Proyecto_Fundacion_01', 'psql', '-U', 'postgres', '-d', 'postgres', '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', consulta], { encoding: 'utf8' }));
  if (data.paises !== 3 || data.organizacionesVolumen !== 50 || data.planesVolumen !== 300 || data.accionesVolumen !== 2100) {
    throw new Error('Falta el volumen 3/50/300/2100. Aplica scripts/seed-volumen.sql antes de medir.');
  }
  return data;
}
const defecto = [
  { id: 'inicio', ruta: '/app', rnf: 'RNF14', readySelector: '#accesos-principales' },
  { id: 'organizaciones', ruta: '/app/organizaciones', rnf: 'RNF14', expectedText: ['Volumen'] },
  { id: 'donaciones', ruta: '/app/donaciones', rnf: 'RNF14', expectedText: ['Red de Alimentos del Barrio'] },
  { id: 'indicadores', ruta: '/app/indicadores', rnf: 'RNF14', expectedText: ['Meta', 'Resultado'] },
];

function dashboardLocal() {
  // SQL independiente para contrastar lo que realmente terminó mostrando React.
  const consulta = `select json_agg(fila) from (select p.id,p.nombre,
    (select count(distinct o.id) from planes pl join organizaciones o on o.id=pl.organizacion_id where pl.pais_id=p.id and pl.eliminado_en is null and o.estado='activa' and pl.fecha_inicio <= '2026-12-31' and pl.fecha_termino >= '2026-01-01') as organizaciones,
    (select count(*) from planes pl join organizaciones o on o.id=pl.organizacion_id where pl.pais_id=p.id and pl.eliminado_en is null and o.estado='activa') as planes,
    (select coalesce(round(100.0*count(*) filter(where a.estado='cumplida')/nullif(count(*) filter(where a.estado<>'cancelada'),0)),0) from acciones a join planes pl on pl.id=a.plan_id join organizaciones o on o.id=pl.organizacion_id where pl.pais_id=p.id and pl.eliminado_en is null and a.eliminado_en is null and o.estado='activa') as avance,
    (select coalesce(json_agg(a.id order by a.id),'[]'::json) from acciones a join planes pl on pl.id=a.plan_id join organizaciones o on o.id=pl.organizacion_id join programas g on g.id=pl.programa_id where a.pais_id=p.id and a.eliminado_en is null and pl.eliminado_en is null and o.eliminado_en is null and g.eliminado_en is null and a.estado not in ('cumplida','cancelada') and a.fecha_termino <= (current_timestamp at time zone p.zona_horaria)::date + 15 and a.fecha_termino >= '2026-01-01' and a.fecha_termino <= '2026-12-31') as acciones,
    (select coalesce(json_agg(a.id order by a.id),'[]'::json) from acciones a join planes pl on pl.id=a.plan_id join organizaciones o on o.id=pl.organizacion_id join programas g on g.id=pl.programa_id where a.pais_id=p.id and a.eliminado_en is null and pl.eliminado_en is null and o.eliminado_en is null and g.eliminado_en is null and a.estado not in ('cumplida','cancelada') and a.fecha_termino < (current_timestamp at time zone p.zona_horaria)::date and a.fecha_termino >= '2026-01-01' and a.fecha_termino <= '2026-12-31') as acciones_vencidas
    from paises p where p.activo) fila;`;
  return JSON.parse(execFileSync('docker', ['exec', 'supabase_db_Proyecto_Fundacion_01', 'psql', '-U', 'postgres', '-d', 'postgres', '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', consulta], { encoding: 'utf8' }));
}

async function main() {
  if (process.argv.includes('--self-test')) {
    assert.equal(resumir(Array.from({ length: 30 }, (_, i) => 30 - i)).p95Ms, 29);
    assert.equal(resumir(Array.from({ length: 15 }, (_, i) => i + 1)).p95Ms, 15);
    assert.equal(resumir([100, 100, 100]).promedioMs, 100);
    assert.throws(() => resumir([])); assert.throws(() => resumir([NaN]));
    assert.throws(() => resumir([-1]));
    assert.equal(cumple(1500, 'RNF14'), true); assert.equal(cumple(1500.001, 'RNF14'), false);
    assert.equal(cumple(3000, 'RNF16'), false); assert.equal(cumple(2999, 'RNF17'), true);
    console.log('OK estadística: nearest rank, muestras inválidas y límites inclusivo/estrictos.');
    return;
  }
  const opts = argumentos(process.argv.slice(2));
  const baseURL = opts['base-url'] ?? 'http://127.0.0.1:4325';
  const origin = new URL(baseURL);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)) throw new Error('Este benchmark y su volumen están limitados al entorno local.');
  const iterations = Number(opts.iterations ?? 30), warmup = Number(opts.warmup ?? 1);
  if (!Number.isInteger(iterations) || iterations < 15 || iterations > 1000 || !Number.isInteger(warmup) || warmup < 1 || warmup > 10) throw new Error('Usa 15–1000 muestras y 1–10 calentamientos por escenario.');
  const email = process.env.FGE_BENCH_EMAIL, password = process.env.FGE_BENCH_PASSWORD;
  if (!email || !password) throw new Error('Define FGE_BENCH_EMAIL y FGE_BENCH_PASSWORD con una cuenta semilla local.');
  const escenarios = opts.scenarios ? JSON.parse(await readFile(opts.scenarios, 'utf8')) : defecto;
  if (!Array.isArray(escenarios) || !escenarios.length) throw new Error('No hay escenarios.');
  for (const e of escenarios) {
    if (!e.id || !['RNF14', 'RNF16', 'RNF17'].includes(e.rnf) || typeof e.ruta !== 'string' || new URL(e.ruta, baseURL).origin !== origin.origin) throw new Error('Escenario/ruta inválidos.');
    if (e.tipo === 'pdf' && (!Number.isInteger(e.minBytes) || e.minBytes < 100 || !e.expectedText?.length || !e.validator)) throw new Error('PDF necesita minBytes, expectedText y un módulo validator del contrato real.');
    if (e.tipo === 'pdf' && opts['network-mbps']) throw new Error('La emulación CDP solo afecta la navegación del navegador, no las peticiones API de PDF.');
  }
  const volumen = volumenLocal();
  const dashboardEsperado = escenarios.some(e => e.dashboard) ? dashboardLocal() : [];
  const browser = await chromium.launch({ channel: opts.channel ?? 'msedge', headless: true });
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, locale: 'es-CL', timezoneId: 'America/Santiago' });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  // El selector recarga la misma URL: esperar una nueva respuesta/documento,
  // no solo una URL que ya coincidía antes de enviar el formulario.
  const cambiarPais = async paisId => {
    const path = new URL(page.url()).pathname;
    const [, response] = await Promise.all([
      page.waitForEvent('framenavigated', { predicate: frame => frame === page.mainFrame() }),
      page.waitForResponse(r => r.request().isNavigationRequest() && r.request().method() === 'GET' && new URL(r.url()).pathname === path),
      page.locator('select[name="paisId"]').first().selectOption(paisId),
    ]);
    await page.waitForLoadState('domcontentloaded');
    return response;
  };
  const resultado = {
    fechaUTC: new Date().toISOString(), baseURL, modoServidor: opts['server-mode'] ?? 'dev',
    version: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    perfilPrueba: opts['profile-label'] ?? 'Sesión autenticada',
    cambiosLocales: execFileSync('git', ['status', '--short'], { encoding: 'utf8' }).trim(),
    node: process.version, navegador: browser.version(), channel: opts.channel ?? 'msedge',
    entorno: { sistema: platform(), version: release(), cpu: cpus()[0]?.model, procesadoresLogicos: cpus().length, ramBytes: totalmem() },
    red: { tipo: 'loopback', mbpsEmulados: opts['network-mbps'] ? Number(opts['network-mbps']) : null, latenciaEmuladaMs: Number(opts['latency-ms'] ?? 0) },
    volumen, warmupPorEscenario: warmup, iteraciones: iterations, metodoP95: 'nearest-rank', instrumentacionVersion: 2,
    metrica: 'goto hasta contenido esperado visible, fuentes listas y dos animation frames; incluye SSR, red y navegador',
    dashboardEsperado, escenarios: [],
  };
  let huboErrores = false;
  let pasoPreparacion = 'abrir login';
  try {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    pasoPreparacion = 'enviar formulario';
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    pasoPreparacion = 'esperar redirección autenticada';
    await page.waitForURL(/\/app(?:\?|$)/);
    pasoPreparacion = 'leer contexto territorial';
    const pais = await page.locator('select[name="paisId"]').first().inputValue();
    resultado.paisInicial = pais;
    resultado.paisEtiqueta = await page.locator('select[name="paisId"]').first().locator('option:checked').innerText();
    pasoPreparacion = 'ejecutar escenarios';
    if (opts['network-mbps']) {
      const mbps = Number(opts['network-mbps']), latency = resultado.red.latenciaEmuladaMs;
      if (!Number.isFinite(mbps) || mbps <= 0 || !Number.isFinite(latency) || latency < 0) throw new Error('Condiciones de red inválidas');
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: mbps * 1e6 / 8, uploadThroughput: mbps * 1e6 / 8 });
    }
    for (const e of escenarios) {
      if (e.cambioPais) await page.goto(e.ruta, { waitUntil: 'domcontentloaded' });
      const datos = { ...e, muestras: [], errores: [], calentamientosMs: [] };
      for (let i = -warmup; i < iterations; i++) {
        // Preparar un país distinto fuera del cronómetro. El cambio de vuelta
        // usa el selector y POST reales, incluyendo su redirección en la muestra.
        let paisDestino;
        if (e.cambioPais) {
          const selector = page.locator('select[name="paisId"]').first();
          paisDestino = await selector.locator('option').filter({ hasText: e.cambioPais }).getAttribute('value');
          if (!paisDestino) throw new Error('País de escenario no disponible');
          if (await selector.inputValue() === paisDestino) {
            const otro = await selector.locator('option').evaluateAll((options, destino) => options.find(o => o.value !== destino)?.value, paisDestino);
            if (!otro) throw new Error('Falta otro país para medir el cambio');
            await cambiarPais(otro);
          }
        }
        const inicio = performance.now();
        try {
          let ttfbMs = null;
          if (e.tipo === 'pdf') {
            // La cookie httpOnly de la sesión se comparte con context.request.
            const response = await context.request.get(e.ruta);
            const body = await response.body();
            // Excluye la inspección posterior: RNF17 mide hasta recibir el PDF.
            datos.ultimoTiempoPdfMs = performance.now() - inicio;
            if (!response.ok() || !response.headers()['content-type']?.includes('application/pdf') || body.subarray(0, 5).toString() !== '%PDF-' || body.length < e.minBytes) throw new Error('Exportación PDF inválida');
            // Se conecta al verificador de contenido del generador real cuando
            // Alan/Pablo entreguen el contrato. No inventa parser ni datos.
            const { validarPdf } = await import(pathToFileURL(resolve(e.validator)).href);
            if (typeof validarPdf !== 'function' || await validarPdf(body, e.expectedText) !== true) throw new Error('PDF sin contenido esperado');
          } else {
            const response = e.cambioPais
              ? await cambiarPais(paisDestino)
              : await page.goto(e.ruta, { waitUntil: 'domcontentloaded' });
            if (!response?.ok() || new URL(page.url()).pathname !== new URL(e.ruta, baseURL).pathname) throw new Error('Respuesta HTTP o sesión inválida');
            await page.locator(e.readySelector ?? 'main h1').first().waitFor({ state: 'visible' });
            const contenido = await page.locator('main').innerText();
            if (/No se pudieron cargar|No se pudo cargar|Internal Server Error/i.test(contenido)) throw new Error('Vista con error de consulta');
            for (const esperado of e.expectedText ?? []) if (!contenido.includes(esperado)) throw new Error('Vista sin los datos esperados');
            await page.evaluate(async () => {
              let timer;
              try {
                await Promise.race([
                  (async () => {
                    await document.fonts.ready;
                    await Promise.all([...document.querySelectorAll('astro-island[ssr][client="load"]')].map(island => new Promise(resolve => island.addEventListener('astro:hydrate', resolve, { once: true }))));
                    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                  })(),
                  new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Vista sin completar render/hidratación')), 30000); }),
                ]);
              } finally { clearTimeout(timer); }
            });
            // El instante observado termina antes de las comprobaciones de contenido.
            datos.ultimoTiempoNavegacionMs = performance.now() - inicio;
            if (e.dashboard) {
              const paisId = await page.locator('select[name="paisId"]').first().inputValue();
              const esperado = dashboardEsperado.find(p => p.id === paisId);
              if (!esperado) throw new Error('Contexto territorial inesperado');
              for (const [selector, valor] of [['metric-orgs', esperado.organizaciones], ['metric-planes', esperado.planes], ['metric-avance', `${esperado.avance}%`]]) {
                if ((await page.getByTestId(selector).innerText()).trim() !== String(valor)) throw new Error(`Métrica incorrecta: ${selector}`);
              }
              const seccion = page.locator('section[aria-labelledby="seguimiento-acciones"]');
              const ids = await seccion.locator('a[aria-label^="Ver detalle de la acción"]').evaluateAll(links => links.map(a => new URL(a.href).pathname.split('/').at(-1)));
              if (await seccion.getAttribute('data-pais') !== paisId || (Number(await seccion.getAttribute('data-total')) !== esperado.acciones.length && Number(await seccion.getAttribute('data-total')) !== (esperado.acciones_vencidas?.length ?? -1)) || ids.length !== Math.min(e.registrosPorPagina ?? ACCIONES_POR_PAGINA, esperado.acciones.length) || new Set(ids).size !== ids.length || ids.some(id => !esperado.acciones.includes(id))) throw new Error('Seguimiento incompleto, duplicado o de otro país');
              datos.contenidoVerificado = { pais: esperado.nombre, organizaciones: esperado.organizaciones, planes: esperado.planes, avance: esperado.avance, totalSeguimiento: esperado.acciones.length, visibles: ids.length };
            }
            ttfbMs = await page.evaluate(() => performance.getEntriesByType('navigation')[0].responseStart);
          }
          const ms = e.tipo === 'pdf' ? datos.ultimoTiempoPdfMs : datos.ultimoTiempoNavegacionMs;
          if (i < 0) datos.calentamientosMs.push(ms); else datos.muestras.push({ ms, ttfbMs });
        } catch (error) {
          console.error(`Escenario ${e.id}: ${error instanceof Error ? error.message : 'Error'}`);
          datos.errores.push({ muestra: i < 0 ? 'warmup' : i + 1, mensaje: 'Escenario fallido: revisar servidor, sesión, selectores y datos.' });
          huboErrores = true;
          break; // No repetir fallos ni falsear p95 con éxitos parciales.
        }
      }
      if (!datos.errores.length && datos.muestras.length === iterations) {
        datos.resumen = resumir(datos.muestras.map(m => m.ms));
        datos.estado = cumple(datos.resumen.p95Ms, e.rnf) ? 'Cumple (local)' : 'Requiere optimización';
      } else datos.estado = 'Medición inválida';
      delete datos.ultimoTiempoPdfMs;
      delete datos.ultimoTiempoNavegacionMs;
      resultado.escenarios.push(datos);
      console.log(`${e.id}: ${datos.estado}; n=${datos.muestras.length}; p95=${datos.resumen?.p95Ms.toFixed(1) ?? 'N/D'} ms`);
    }
  } catch (error) {
    huboErrores = true;
    resultado.pasoPreparacionFallido = pasoPreparacion;
    resultado.tipoError = error instanceof Error ? error.name : 'Error';
    resultado.errorInicializacion = 'No se completó la sesión/preparación. Esta ejecución no constituye una línea base válida.';
    console.error(`${resultado.errorInicializacion} Paso: ${pasoPreparacion}; tipo: ${resultado.tipoError}`);
  } finally {
    await browser.close();
    const salida = opts.output ?? 'test-results/rendimiento/baseline.json';
    await mkdir(dirname(salida), { recursive: true });
    await writeFile(salida, JSON.stringify(resultado, null, 2) + '\n');
    console.log(`Registro: ${salida}`);
  }
  if (huboErrores) process.exitCode = 1;
}
await main();
