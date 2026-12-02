import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al entorno.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55521';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

async function iniciarSesion(page: import('@playwright/test').Page, correo: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app/);
}

async function esperarHidratacionFiltros(page: Page) {
  const islaFiltros = page
    .locator('astro-island')
    .filter({
      has: page.getByRole('heading', { name: 'Parámetros del Reporte' }),
    });
  await expect(islaFiltros).toHaveAttribute('client-render-time', /.+/);
}

let headersApi: { apikey: string; Authorization: string; 'Content-Type': string } | null = null;

async function obtenerHeadersApi(request: APIRequestContext) {
  if (headersApi) return headersApi;
  if (!SUPABASE_KEY) return null;
  const login = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
    data: { email: 'admin@fge.org', password: CLAVE },
  });
  if (!login.ok()) return null;
  const { access_token } = (await login.json()) as { access_token: string };
  headersApi = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${access_token}`,
    'Content-Type': 'application/json',
  };
  return headersApi;
}

test.describe('Módulo de Reportes con previsualización y PDF auditado (HU22, RF61-RF63, RNF17)', () => {
  test('la ruta /app/reportes redirige a login si no hay sesión', async ({ page }) => {
    await page.goto('/app/reportes');
    await expect(page).toHaveURL(/\/login/);
  });

  test.describe('con sesión autenticada y fixtures aislados', () => {
    test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

    let orgId: string | null = null;
    let planId: string | null = null;
    let programaId: string | null = null;
    let paisId: string | null = null;
    let accionId: string | null = null;
    let indicadoresFixture: Array<{ id: string; nombre: string; unidad: string }> = [];
    let nombreOrganizacion = '';
    let nombrePlan = '';

    function urlReporteFixture(tipo = 'interno', indicadoresIds: string[] = []) {
      if (!paisId || !orgId || !planId) {
        throw new Error('Los fixtures de reportes no se prepararon correctamente.');
      }
      const params = new URLSearchParams({
        fechaInicio: '2026-01-01',
        fechaTermino: '2026-12-31',
        paisId,
        organizacionId: orgId,
        tipo,
      });
      indicadoresIds.forEach((id) => params.append('indicadoresIds', id));
      return `/app/reportes?${params.toString()}`;
    }

    test.beforeAll(async ({ playwright }) => {
      const request = await playwright.request.newContext();
      try {
        const headers = await obtenerHeadersApi(request);
        if (!headers) throw new Error('E2E_AUTH=1 requiere acceso a auth-login.');

        // 1. Obtener ID de Chile
        const resPais = await request.get(`${SUPABASE_URL}/rest/v1/paises?codigo=eq.CL&select=id`, { headers });
        if (!resPais.ok()) throw new Error(`No se pudo consultar el país fixture: ${resPais.status()}`);
        const [pais] = (await resPais.json()) as { id: string }[];
        if (!pais) throw new Error('No existe Chile en los catálogos de prueba.');
        paisId = pais.id;

        // 2. Obtener responsable
        const resPerfil = await request.get(
          `${SUPABASE_URL}/rest/v1/perfiles?pais_id=eq.${pais.id}&select=id&limit=1`,
          { headers }
        );
        if (!resPerfil.ok()) throw new Error(`No se pudo consultar el perfil fixture: ${resPerfil.status()}`);
        const [perfil] = (await resPerfil.json()) as { id: string }[];
        if (!perfil) throw new Error('No existe un perfil chileno para asignar al Plan fixture.');

        // 3. Crear Organización de prueba
        const sufijo = `${Date.now()}-${randomUUID().slice(0, 8)}`;
        nombreOrganizacion = `Org Fixture Reportes ${sufijo}`;
        nombrePlan = `Plan Fixture Reportes ${sufijo}`;
        const nombrePrograma = `Programa Fixture Reportes ${sufijo}`;
        const resPrograma = await request.post(`${SUPABASE_URL}/rest/v1/programas`, {
          headers: { ...headers, Prefer: 'return=representation' },
          data: {
            nombre: nombrePrograma,
            objetivo_general: 'Objetivo general fixture de reportes.',
            objetivos_especificos: 'Objetivo específico fixture de reportes.',
            descripcion: 'Programa temporal creado por Playwright.',
            resultados_esperados: 'El programa aparece en el reporte fixture.',
            estado: 'activo',
          },
        });
        if (!resPrograma.ok()) throw new Error(`No se pudo crear el programa fixture: ${resPrograma.status()} ${await resPrograma.text()}`);
        const [programa] = (await resPrograma.json()) as { id: string }[];
        programaId = programa?.id ?? null;
        if (!programaId) throw new Error('La API no devolvió el ID del programa fixture.');

        const resOrg = await request.post(`${SUPABASE_URL}/rest/v1/organizaciones`, {
          headers: { ...headers, Prefer: 'return=representation' },
          data: {
            nombre: nombreOrganizacion,
            representante: 'Representante E2E',
            telefono: { numero: '+56 9 1111 2222', tipo: 'movil', titular: 'organizacion' },
            correo: { posee: false },
            redes_sociales: { posee: false },
            pais_id: pais.id,
            region: 'Metropolitana',
            comuna: 'Santiago',
            direccion: 'Calle Ficticia 123',
            tipo: 'centro_comunitario',
            publico_objetivo: 'Comunidad de prueba.',
            beneficiarios_atendidos: 20,
            descripcion: 'Organización temporal creada por Playwright para Reportes.',
            estado: 'activa',
          },
        });
        if (!resOrg.ok()) throw new Error(`No se pudo crear la organización fixture: ${resOrg.status()} ${await resOrg.text()}`);
        const [org] = (await resOrg.json()) as { id: string }[];
        orgId = org?.id ?? null;
        if (!orgId) throw new Error('La API no devolvió el ID de la organización fixture.');

        // 4. Crear Plan dentro del período 2026
        const resPlan = await request.post(`${SUPABASE_URL}/rest/v1/planes`, {
          headers: { ...headers, Prefer: 'return=representation' },
          data: {
            organizacion_id: orgId,
            programa_id: programaId,
            pais_id: pais.id,
            responsable_id: perfil.id,
            nombre: nombrePlan,
            situacion: 'Situación de prueba para el reporte.',
            objetivo_general: 'Objetivo general del Plan fixture.',
            objetivos_especificos: 'Objetivo específico del Plan fixture.',
            resultado_esperado: 'El Plan aparece en el reporte de prueba.',
            fecha_inicio: '2026-02-01',
            fecha_termino: '2026-11-30',
          },
        });
        if (!resPlan.ok()) throw new Error(`No se pudo crear el Plan fixture: ${resPlan.status()} ${await resPlan.text()}`);
        const [plan] = (await resPlan.json()) as { id: string }[];
        planId = plan?.id ?? null;
        if (!planId) throw new Error('La API no devolvió el ID del Plan fixture.');

        const resCatalogo = await request.get(`${SUPABASE_URL}/rest/v1/indicadores?select=id,nombre,unidad&order=id`, { headers });
        if (!resCatalogo.ok()) throw new Error(`No se pudo consultar indicadores: ${resCatalogo.status()}`);
        const catalogo = (await resCatalogo.json()) as typeof indicadoresFixture;
        const primero = catalogo[0];
        const segundo = catalogo.find((indicador) => indicador.unidad !== primero?.unidad);
        const tercero = catalogo.find((indicador) => indicador.id !== primero?.id && indicador.id !== segundo?.id);
        if (!primero || !segundo || !tercero) throw new Error('Reportes requiere tres indicadores de catálogo y al menos dos unidades distintas.');
        indicadoresFixture = [primero, segundo, tercero];
        const resAccion = await request.post(`${SUPABASE_URL}/rest/v1/acciones`, {
          headers: { ...headers, Prefer: 'return=representation' },
          data: { plan_id: planId, pais_id: paisId, responsable_id: perfil.id,
            nombre: `Acción Fixture Reportes ${sufijo}`, fecha_inicio: '2026-02-01', fecha_termino: '2026-11-30' },
        });
        if (!resAccion.ok()) throw new Error(`No se pudo crear acción: ${resAccion.status()} ${await resAccion.text()}`);
        const [accion] = (await resAccion.json()) as { id: string }[];
        accionId = accion?.id ?? null;
        if (!accionId) throw new Error('La API no devolvió el ID de la acción fixture.');
        const resMediciones = await request.post(`${SUPABASE_URL}/rest/v1/accion_indicador`, {
          headers,
          data: indicadoresFixture.map((indicador, i) => ({ accion_id: accionId, indicador_id: indicador.id,
            meta: (i + 1) * 10, resultado: i === 0 ? 0 : i === 1 ? null : 7,
            resultado_en: i === 1 ? null : new Date().toISOString() })),
        });
        if (!resMediciones.ok()) throw new Error(`No se pudieron crear mediciones: ${resMediciones.status()} ${await resMediciones.text()}`);
      } finally {
        await request.dispose();
      }
    });

    test.afterAll(async ({ playwright }) => {
      const request = await playwright.request.newContext();
      const headers = await obtenerHeadersApi(request);
      if (!headers) {
        await request.dispose();
        throw new Error('No se pudo autenticar la limpieza de fixtures E2E.');
      }

      try {
        const ahora = new Date().toISOString();
        const erroresLimpieza: string[] = [];
        if (accionId) {
          const respuesta = await request.patch(`${SUPABASE_URL}/rest/v1/acciones?id=eq.${accionId}`, {
            headers, data: { eliminado_en: ahora },
          });
          if (!respuesta.ok()) erroresLimpieza.push(`Acción: ${respuesta.status()}`);
        }
        if (planId) {
          const respuesta = await request.patch(`${SUPABASE_URL}/rest/v1/planes?id=eq.${planId}`, {
            headers,
            data: { eliminado_en: ahora },
          });
          if (!respuesta.ok()) erroresLimpieza.push(`Plan: ${respuesta.status()}`);
        }
        if (orgId) {
          const respuesta = await request.patch(`${SUPABASE_URL}/rest/v1/organizaciones?id=eq.${orgId}`, {
            headers,
            data: { eliminado_en: ahora },
          });
          if (!respuesta.ok()) erroresLimpieza.push(`organización: ${respuesta.status()}`);
        }
        if (programaId) {
          const respuesta = await request.patch(`${SUPABASE_URL}/rest/v1/programas?id=eq.${programaId}`, {
            headers,
            data: { eliminado_en: ahora },
          });
          if (!respuesta.ok()) erroresLimpieza.push(`programa: ${respuesta.status()}`);
        }
        if (erroresLimpieza.length) {
          throw new Error(`No se pudieron retirar todos los fixtures (${erroresLimpieza.join(', ')}).`);
        }
      } finally {
        await request.dispose();
      }
    });

    test('formulario accesible y previsualización de datos coincidentes', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      await page.goto(urlReporteFixture());
      await esperarHidratacionFiltros(page);

      await expect(page.getByLabel(/fecha de inicio/i)).toHaveValue('2026-01-01');
      await expect(page.getByLabel(/fecha de término/i)).toHaveValue('2026-12-31');
      await expect(
        page.getByRole('heading', { name: /^reporte institucional - fundación gestionar esperanzas$/i, level: 2 })
      ).toBeVisible();
      const planes = page.locator('.reporte-detalle-concepto').filter({ hasText: /^Planes/ });
      await planes.locator('summary').click();
      await expect(planes).toContainText(nombrePlan);
      await expect(planes).toContainText(nombreOrganizacion);
      const acciones = page.locator('.reporte-detalle-concepto').filter({ hasText: /^Acciones/ });
      await acciones.locator('summary').click();
      await expect(acciones).toContainText(nombrePlan);
      await expect(page.getByRole('main')).not.toContainText(/\bGate\s*5\b|\bR(?:N)?F\d+\b/i);
    });

    test('período vacío muestra aviso institucional y no emite documento en blanco', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      await page.goto('/app/reportes');
      await esperarHidratacionFiltros(page);

      // Rango en el futuro lejano sin registros
      const fechaInicio = page.getByLabel(/fecha de inicio/i);
      const fechaTermino = page.getByLabel(/fecha de término/i);
      await fechaInicio.fill('2099-01-01');
      await fechaTermino.fill('2099-01-31');
      await expect(fechaInicio).toHaveValue('2099-01-01');
      await expect(fechaTermino).toHaveValue('2099-01-31');

      await Promise.all([
        page.waitForURL((url) =>
          url.pathname === '/app/reportes' &&
          url.searchParams.get('fechaInicio') === '2099-01-01' &&
          url.searchParams.get('fechaTermino') === '2099-01-31'
        ),
      ]);

      // Debe mostrar el aviso de período sin registros
      await expect(
        page.getByRole('heading', { name: /período sin registros/i })
      ).toBeVisible();
      await expect(page.getByText(/no emite un documento pdf en blanco/i)).toBeVisible();
      await expect(page.getByRole('main')).not.toContainText(/\bGate\s*5\b|\bR(?:N)?F\d+\b/i);

      // El botón de exportación debe estar deshabilitado
      const botonExportar = page.getByRole('button', { name: /exportar pdf auditado/i });
      await expect(botonExportar).toBeDisabled();
    });

    test('exportación descarga un PDF real y no duplica eventos por previsualizar', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      const seleccion = indicadoresFixture.slice(0, 2).map((indicador) => indicador.id);
      await page.goto(urlReporteFixture('interno', seleccion));
      await esperarHidratacionFiltros(page);
      await expect(page.locator('.reporte-detalle-concepto').filter({ hasText: /^Planes/ })).toContainText(nombrePlan);
      for (const indicador of indicadoresFixture) {
        await expect(page.getByRole('checkbox', { name: new RegExp(indicador.nombre) })).toBeChecked({ checked: seleccion.includes(indicador.id) });
      }

      const headers = await obtenerHeadersApi(page.request);
      expect(headers).not.toBeNull();
      const filtrosAuditoria = new URLSearchParams({
        select: 'operacion,tabla,datos_nuevos',
        operacion: 'eq.exportacion',
        tabla: 'eq.reportes',
        'datos_nuevos->filtros->>organizacionId': `eq.${orgId}`,
      });
      const consultaAuditoria = `${SUPABASE_URL}/rest/v1/auditoria?${filtrosAuditoria}`;
      const antesExportar = await page.request.get(consultaAuditoria, { headers: headers! });
      expect(antesExportar.ok()).toBe(true);
      expect(await antesExportar.json()).toHaveLength(0);
      // Cambiar el destinatario actualiza sin una exportación ni navegación completa.
      await page.getByLabel(/tipo de destinatario/i).selectOption('externo');
      await page.waitForURL(url => url.searchParams.get('tipo') === 'externo');
      await page.getByLabel(/tipo de destinatario/i).selectOption('interno');
      await page.waitForURL(url => url.searchParams.get('tipo') === 'interno');
      const trasPrevisualizar = await page.request.get(consultaAuditoria, { headers: headers! });
      expect(trasPrevisualizar.ok()).toBe(true);
      expect(await trasPrevisualizar.json()).toHaveLength(0);
      const urlDescarga = new URL('/app/reportes/exportar', page.url());
      urlDescarga.search = new URL(page.url()).search;
      expect(urlDescarga.searchParams.getAll('indicadoresIds')).toEqual(seleccion);

      // Comprobar primero que el endpoint devuelve un adjunto PDF válido.
      const descargaPromise = page
        .waitForEvent('download', { timeout: 8000 })
        .then((download) => ({ download }))
        .catch((error: unknown) => ({ error }));
      const respuestaPromise = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === '/app/reportes/exportar';
      });
      const clicPromise = page
        .getByRole('button', { name: /exportar pdf auditado/i })
        .click();
      const [respuestaExportacion] = await Promise.all([
        respuestaPromise,
        clicPromise,
      ]);
      const cuerpoRespuesta = respuestaExportacion.ok()
        ? ''
        : (await respuestaExportacion.text()).slice(0, 1000);
      expect(
        respuestaExportacion.status(),
        `Respuesta de exportación: ${cuerpoRespuesta}`
      ).toBe(200);
      expect(respuestaExportacion.headers()['content-type']).toMatch(
        /application\/pdf/i
      );
      expect(respuestaExportacion.headers()['content-disposition']).toMatch(
        /attachment/i
      );
      expect(new URL(respuestaExportacion.url()).searchParams.getAll('indicadoresIds')).toEqual(seleccion);

      const resultadoDescarga = await descargaPromise;
      expect(
        'download' in resultadoDescarga,
        'El endpoint respondió correctamente pero el navegador no inició la descarga.'
      ).toBe(true);
      if (!('download' in resultadoDescarga)) return;
      const descarga = resultadoDescarga.download;

      const nombre = descarga.suggestedFilename();
      expect(nombre).toMatch(/^reporte-interno-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.pdf$/);

      // Comprobar contenido e integridad del PDF descargado
      const rutaDescarga = await descarga.path();
      expect(rutaDescarga).not.toBeNull();
      if (rutaDescarga) {
        const buffer = await readFile(rutaDescarga);
        expect(buffer.length).toBeGreaterThan(500);
        expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
        const pdf = await PDFDocument.load(buffer);
        expect(pdf.getTitle()).toContain('Reporte institucional');
        expect(pdf.getPageCount()).toBeGreaterThan(0);

        const tareaDocumentoTexto = getDocument({
          data: new Uint8Array(buffer),
          useSystemFonts: true,
        });
        const documentoTexto = await tareaDocumentoTexto.promise;
        try {
          const textoPdf: string[] = [];
          for (let numeroPagina = 1; numeroPagina <= documentoTexto.numPages; numeroPagina++) {
            const pagina = await documentoTexto.getPage(numeroPagina);
            const contenido = await pagina.getTextContent();
            textoPdf.push(
              ...contenido.items.flatMap((item) =>
                'str' in item ? [item.str] : []
              )
            );
          }
          expect(textoPdf.join(' ')).toContain(nombrePlan);
        } finally {
          await tareaDocumentoTexto.destroy();
        }
      }

      // El exportador solo responde PDF después de registrar auditoría; comprobar
      // que el evento conserva exactamente los filtros del fixture.
      const resAuditoria = await page.request.get(consultaAuditoria, { headers: headers! });
      expect(resAuditoria.ok()).toBe(true);
      const registros = (await resAuditoria.json()) as {
        operacion: string;
        tabla: string;
        datos_nuevos: { tipo_reporte: string; filtros: { fechaInicio: string; fechaTermino: string; paisId: string; organizacionId: string; indicadoresIds: string[] } };
      }[];
      expect(registros).toHaveLength(1);
      expect(registros[0].operacion).toBe('exportacion');
      expect(registros[0].tabla).toBe('reportes');
      expect(registros[0].datos_nuevos.tipo_reporte).toBe('interno');
      expect(registros[0].datos_nuevos.filtros).toMatchObject({
        fechaInicio: '2026-01-01',
        fechaTermino: '2026-12-31',
        paisId,
        organizacionId: orgId,
        indicadoresIds: seleccion,
      });
    });

    test('selección múltiple filtra la previsualización y el botón de descarga', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      await page.goto(urlReporteFixture());
      await esperarHidratacionFiltros(page);
      const seleccion = indicadoresFixture.slice(0, 2).map((indicador) => indicador.id);
      for (const casilla of await page.getByRole('group', { name: 'Indicadores' }).getByRole('checkbox').all()) {
        await casilla.setChecked(seleccion.includes(await casilla.inputValue()));
      }
      await expect(page.getByRole('button', { name: /exportar pdf auditado/i })).toBeDisabled();
      await Promise.all([
        page.waitForURL((url) => url.searchParams.getAll('indicadoresIds').join() === seleccion.join()),
      ]);
      await esperarHidratacionFiltros(page);
      for (const indicador of indicadoresFixture) {
        await expect(page.getByRole('checkbox', { name: new RegExp(indicador.nombre) })).toBeChecked({ checked: seleccion.includes(indicador.id) });
      }
      const detalle = page.locator('.reporte-detalle-concepto').filter({ hasText: /^Indicadores/ });
      await detalle.locator('summary').click();
      await expect(detalle.getByRole('listitem')).toHaveCount(2);
      await expect(detalle).toContainText(indicadoresFixture[0].nombre);
      await expect(detalle).toContainText(indicadoresFixture[1].nombre);
      await expect(detalle).not.toContainText(indicadoresFixture[2].nombre);
      const descarga = page.waitForEvent('download', { timeout: 8000 })
        .then((download) => ({ download }))
        .catch((error: unknown) => ({ error }));
      const respuesta = page.waitForResponse((res) => new URL(res.url()).pathname === '/app/reportes/exportar');
      await page.getByRole('button', { name: /exportar pdf auditado/i }).click();
      const res = await respuesta;
      expect(res.status(), res.ok() ? '' : await res.text()).toBe(200);
      expect(new URL(res.url()).searchParams.getAll('indicadoresIds')).toEqual(seleccion);
      const resultado = await descarga;
      expect('download' in resultado, 'La respuesta PDF debe iniciar una descarga real.').toBe(true);
      if ('download' in resultado) expect(resultado.download.suggestedFilename()).toMatch(/^reporte-interno-/);
    });

    test('servidor rechaza IDs inválidos, desconocidos y más de 100 en página y GET/POST', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      const desconocido = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
      for (const ids of [['id-arbitrario'], [desconocido], Array.from({ length: 101 }, () => indicadoresFixture[0].id)]) {
        const ruta = urlReporteFixture('interno', ids);
        await page.goto(ruta);
        await expect(page.getByText('No se pudo previsualizar el reporte', { exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: /exportar pdf auditado/i })).toBeDisabled();
        const get = await page.request.get(ruta.replace('/app/reportes?', '/app/reportes/exportar?'));
        expect(get.status()).toBe(400);
        const post = await page.request.post('/app/reportes/exportar', {
          data: { fechaInicio: '2026-01-01', fechaTermino: '2026-12-31', paisId, organizacionId: orgId, indicadoresIds: ids },
        });
        expect(post.status()).toBe(400);
      }
    });

    test('POST JSON y formulario conservan varios IDs en auditoría', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      const seleccion = indicadoresFixture.slice(0, 2).map((indicador) => indicador.id);
      const headers = await obtenerHeadersApi(page.request);
      expect(headers).not.toBeNull();
      const consulta = new URLSearchParams({ select: 'datos_nuevos', operacion: 'eq.exportacion', tabla: 'eq.reportes',
        'datos_nuevos->filtros->>organizacionId': `eq.${orgId}` });
      const urlAuditoria = `${SUPABASE_URL}/rest/v1/auditoria?${consulta}`;
      const antes = await page.request.get(urlAuditoria, { headers: headers! });
      expect(antes.ok()).toBe(true);
      const cantidadAntes = ((await antes.json()) as unknown[]).length;
      const filtros = { fechaInicio: '2026-01-01', fechaTermino: '2026-12-31', paisId, organizacionId: orgId, indicadoresIds: seleccion };
      const json = await page.request.post('/app/reportes/exportar', { data: filtros });
      expect(json.status(), json.ok() ? '' : await json.text()).toBe(200);
      expect(json.headers()['content-type']).toMatch(/application\/pdf/);
      const form = new URLSearchParams({ fechaInicio: filtros.fechaInicio, fechaTermino: filtros.fechaTermino,
        paisId: paisId!, organizacionId: orgId! });
      seleccion.forEach((id) => form.append('indicadoresIds', id));
      const urlencoded = await page.request.post('/app/reportes/exportar', {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: new URL(page.url()).origin }, data: form.toString(),
      });
      expect(urlencoded.status(), urlencoded.ok() ? '' : await urlencoded.text()).toBe(200);
      expect(urlencoded.headers()['content-type']).toMatch(/application\/pdf/);
      const despues = await page.request.get(urlAuditoria, { headers: headers! });
      expect(despues.ok()).toBe(true);
      const registros = (await despues.json()) as { datos_nuevos: { filtros: { indicadoresIds: string[] } } }[];
      expect(registros).toHaveLength(cantidadAntes + 2);
      for (const registro of registros) expect(registro.datos_nuevos.filtros.indicadoresIds).toEqual(seleccion);
    });

    test('reporte externo excluye datos personales en la interfaz (RF91)', async ({ page }) => {
      await iniciarSesion(page, 'coord.cl@fge.org');
      await page.goto(urlReporteFixture('externo', indicadoresFixture.slice(0, 2).map((indicador) => indicador.id)));
      await esperarHidratacionFiltros(page);

      // Seleccionar tipo externo
      await expect(page.getByLabel(/tipo de destinatario/i)).toHaveValue('externo');

      // Verificar que muestra la leyenda y el contenedor de RF91
      await expect(page.getByText(/versión agregada/i)).toBeVisible();
      await expect(page.getByText(/excluye datos de contacto, documentos legales/i)).toBeVisible();
      const vista = page.getByRole('region', { name: 'Previsualización institucional', exact: true });
      const tabla = vista.getByRole('table', { name: 'Indicadores por unidad' });
      await expect(tabla.getByRole('row')).toHaveCount(3);
      const cero = tabla.getByRole('row').filter({ has: page.getByRole('rowheader', { name: indicadoresFixture[0].unidad, exact: true }) });
      await expect(cero.getByRole('cell')).toHaveText(['10', '0']);
      const pendiente = tabla.getByRole('row').filter({ has: page.getByRole('rowheader', { name: indicadoresFixture[1].unidad, exact: true }) });
      await expect(pendiente.getByRole('cell')).toHaveText(['20', 'Sin resultado']);
      for (const indicador of indicadoresFixture) {
        await expect(vista).not.toContainText(indicador.nombre);
        await expect(vista).not.toContainText(indicador.id);
      }
      await expect(vista).not.toContainText(nombreOrganizacion);
      await expect(vista).not.toContainText(nombrePlan);
      await expect(page.getByRole('main')).not.toContainText(/\bGate\s*5\b|\bR(?:N)?F\d+\b/i);
    });

    test('formulario adaptable en pantalla móvil con touch targets adecuados', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await iniciarSesion(page, 'coord.cl@fge.org');
      await page.goto('/app/reportes');
      await esperarHidratacionFiltros(page);

      const botonPrevisualizar = page.getByRole('button', { name: /exportar pdf auditado/i });
      await expect(botonPrevisualizar).toBeVisible();

      // Verificar que la altura del botón cumple con la pauta de accesibilidad (>= 40px)
      const box = await botonPrevisualizar.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(40);
      }
      const selector = await page.getByRole('checkbox').first().locator('..').boundingBox();
      expect(selector).not.toBeNull();
      expect(selector!.height).toBeGreaterThanOrEqual(48);
    });
  });
});
