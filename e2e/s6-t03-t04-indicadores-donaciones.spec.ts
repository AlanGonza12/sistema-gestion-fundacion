import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

/**
 * S6-T03/T04: edición real de Indicadores y Donaciones.
 *
 * Los fixtures se crean por API con nombres Zz y se archivan al terminar.
 * La interfaz es la que ejecuta las mutaciones, por lo que estos casos
 * complementan las pruebas unitarias y las comprobaciones directas de RLS.
 */

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

function fechasFixture() {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago' }).format(new Date());
  const termino = new Date(`${hoy}T12:00:00Z`);
  termino.setUTCDate(termino.getUTCDate() + 2);
  return { fecha_inicio: hoy, fecha_termino: termino.toISOString().slice(0, 10) };
}

async function esperarHidratacion(control: Locator) {
  const isla = control.locator('xpath=ancestor::astro-island[1]');
  await expect(isla).toHaveCount(1);
  await expect(isla).not.toHaveAttribute('ssr', /.*/);
}

type Headers = Record<string, string>;
type Contexto = {
  headers: Headers;
  userId: string;
  paisId: string;
  organizacionId: string;
  programaId: string;
};

async function sesion(request: APIRequestContext): Promise<{ headers: Headers; userId: string }> {
  const respuesta = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: 'coord.cl@fge.org', password: CLAVE },
  });
  expect(respuesta.ok(), await respuesta.text()).toBe(true);
  const { access_token } = (await respuesta.json()) as { access_token: string };
  const payload = JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url').toString()) as { sub: string };
  return {
    userId: payload.sub,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
  };
}

async function primero<T>(request: APIRequestContext, ruta: string, headers: Headers): Promise<T> {
  const respuesta = await request.get(`${SUPABASE_URL}/rest/v1/${ruta}`, { headers });
  expect(respuesta.ok(), `${ruta}: ${await respuesta.text()}`).toBe(true);
  const filas = (await respuesta.json()) as T[];
  expect(filas.length, `No hay fixture para ${ruta}`).toBeGreaterThan(0);
  return filas[0];
}

async function contexto(request: APIRequestContext): Promise<Contexto> {
  const { headers, userId } = await sesion(request);
  const pais = await primero<{ id: string }>(request, 'paises?select=id&codigo=eq.CL', headers);
  const organizacion = await primero<{ id: string }>(
    request,
    `organizaciones?select=id&pais_id=eq.${pais.id}&estado=eq.activa&eliminado_en=is.null&order=nombre&limit=1`,
    headers,
  );
  const programa = await primero<{ id: string }>(
    request,
    `programas?select=id&nombre=eq.${encodeURIComponent('Programa de Formalización')}&estado=eq.activo&eliminado_en=is.null`,
    headers,
  );
  return { headers, userId, paisId: pais.id, organizacionId: organizacion.id, programaId: programa.id };
}

async function crearPlanAccion(request: APIRequestContext, c: Contexto, nombre: string) {
  const planId = crypto.randomUUID();
  const accionId = crypto.randomUUID();
  const nombrePlan = `Zz S6 T03 ${nombre} ${planId}`;
  const fechas = fechasFixture();
  const alta = async (tabla: string, data: Record<string, unknown>) => {
    const respuesta = await request.post(`${SUPABASE_URL}/rest/v1/${tabla}`, {
      headers: { ...c.headers, Prefer: 'return=minimal' },
      data,
    });
    expect(respuesta.ok(), `${tabla}: ${await respuesta.text()}`).toBe(true);
  };
  await alta('planes', {
    id: planId,
    organizacion_id: c.organizacionId,
    programa_id: c.programaId,
    pais_id: c.paisId,
    nombre: nombrePlan,
    situacion: 'Fixture independiente de S6-T03.',
    objetivo_general: 'Comprobar edición de gestión.',
    objetivos_especificos: 'Validar Indicadores y avance.',
    resultado_esperado: 'Valor persistido en la candidata.',
    responsable_id: c.userId,
    ...fechas,
  });
  await alta('acciones', {
    id: accionId,
    plan_id: planId,
    pais_id: c.paisId,
    nombre: `Zz S6 acción ${nombre} ${Date.now()}`,
    responsable_id: c.userId,
    ...fechas,
    estado: 'en_desarrollo',
    linea_accion_id: null,
  });
  return { planId, accionId, nombrePlan, fechas };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña').fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test.describe('S6-T03/T04: edición de Indicadores y Donaciones', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('edita meta cero y resultado de un Indicador desde la Acción', async ({ page, request }, info) => {
    test.setTimeout(90_000);
    const c = await contexto(request);
    const fixture = await crearPlanAccion(request, c, info.project.name);
    let indicadorId = '';
    try {
      const indicador = await primero<{ id: string; unidad: string }>(request, 'indicadores?select=id,unidad&order=id&limit=1', c.headers);
      indicadorId = indicador.id;
      const asociacion = await request.post(`${SUPABASE_URL}/rest/v1/accion_indicador`, {
        headers: { ...c.headers, Prefer: 'return=minimal' },
        data: { accion_id: fixture.accionId, indicador_id: indicador.id, meta: 0 },
      });
      expect(asociacion.ok(), await asociacion.text()).toBe(true);
      await iniciarSesion(page);
      await page.goto(`/app/planes/${fixture.planId}/acciones/${fixture.accionId}`);

      const indicadores = page.locator('section[aria-labelledby="titulo-indicadores-accion"]');
      await expect(page.getByText(`Meta: 0 ${indicador.unidad}`)).toBeVisible({ timeout: 15_000 });

      const resultado = indicadores.getByLabel('Resultado');
      await esperarHidratacion(resultado);
      await resultado.fill('0');
      const [guardado] = await Promise.all([
        page.waitForResponse((respuesta) =>
          respuesta.url().includes('/_actions/indicadores.resultado') && respuesta.request().method() === 'POST',
        { timeout: 15_000 }),
        resultado.blur(),
      ]);
      expect(guardado.ok()).toBe(true);

      const fila = await primero<{ meta: number; resultado: number | null }>(
        request,
        `accion_indicador?select=meta,resultado&accion_id=eq.${fixture.accionId}&indicador_id=eq.${indicadorId}`,
        c.headers,
      );
      expect(fila).toEqual({ meta: 0, resultado: 0 });
    } finally {
      if (indicadorId) {
        await request.delete(`${SUPABASE_URL}/rest/v1/accion_indicador?accion_id=eq.${fixture.accionId}&indicador_id=eq.${indicadorId}`, {
          headers: { ...c.headers, Prefer: 'return=minimal' },
        });
      }
      await request.patch(`${SUPABASE_URL}/rest/v1/acciones?id=eq.${fixture.accionId}`, {
        headers: { ...c.headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString() },
      });
      await request.patch(`${SUPABASE_URL}/rest/v1/planes?id=eq.${fixture.planId}`, {
        headers: { ...c.headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString() },
      });
    }
  });

  test('edita una Donación y conserva importe, moneda y estado', async ({ page, request }, info) => {
    test.setTimeout(90_000);
    const c = await contexto(request);
    const donacionId = crypto.randomUUID();
    const alta = await request.post(`${SUPABASE_URL}/rest/v1/donaciones`, {
      headers: { ...c.headers, Prefer: 'return=minimal' },
      data: {
        id: donacionId,
        organizacion_id: c.organizacionId,
        programa_id: c.programaId,
        pais_id: c.paisId,
        fecha: fechasFixture().fecha_inicio,
        donante: `Zz S6 Donación ${info.project.name}`,
        tipo_donante: 'Empresa ficticia',
        origen: 'Fixture S6-T03',
        tipo: 'producto',
        descripcion: 'Donación de prueba.',
        cantidad: 2,
        unidad: 'cajas',
        valor_estimado: 10,
        moneda: 'CLP',
        metodo_valorizacion: 'Precio de referencia',
        estado: 'comprometida',
        registrada_por: c.userId,
      },
    });
    expect(alta.ok(), await alta.text()).toBe(true);
    try {
      await iniciarSesion(page);
      await page.goto(`/app/donaciones/${donacionId}/editar`);
      const importe = page.getByLabel('Valor monetario estimado');
      await esperarHidratacion(importe);
      await importe.fill('123.45');
      await page.getByLabel('Moneda').fill('USD');
      await page.locator('select[name="estado"]').selectOption('recibida');
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(page).toHaveURL(new RegExp(`/app/donaciones/${donacionId}$`));

      const fila = await primero<{ valor_estimado: number; moneda: string; estado: string }>(
        request,
        `donaciones?select=valor_estimado,moneda,estado&id=eq.${donacionId}`,
        c.headers,
      );
      expect(fila).toEqual({ valor_estimado: 123.45, moneda: 'USD', estado: 'recibida' });
    } finally {
      await request.patch(`${SUPABASE_URL}/rest/v1/donaciones?id=eq.${donacionId}`, {
        headers: { ...c.headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString() },
      });
    }
  });

  test('muestra total, páginas y visibles al paginar el Inicio', async ({ page, request }, info) => {
    test.setTimeout(90_000);
    const c = await contexto(request);
    const fixture = await crearPlanAccion(request, c, `${info.project.name}-paginacion`);
    const acciones = [fixture.accionId];
    try {
      for (let i = 1; i < 9; i += 1) {
        const id = crypto.randomUUID();
        const respuesta = await request.post(`${SUPABASE_URL}/rest/v1/acciones`, {
          headers: { ...c.headers, Prefer: 'return=minimal' },
          data: {
            id,
            plan_id: fixture.planId,
            pais_id: c.paisId,
            nombre: `Zz S6 paginación ${i} ${Date.now()}`,
            responsable_id: c.userId,
            ...fixture.fechas,
            estado: 'en_desarrollo',
            linea_accion_id: null,
          },
        });
        expect(respuesta.ok(), await respuesta.text()).toBe(true);
        acciones.push(id);
      }

      await iniciarSesion(page);
      const filtros = new URLSearchParams({
        seguimiento: 'todas', porPagina: '8', buscar: fixture.nombrePlan,
        desde: fixture.fechas.fecha_inicio, hasta: fixture.fechas.fecha_termino,
      });
      await page.goto(`/app?${filtros}`);
      const panel = page.locator(`[data-pais="${c.paisId}"][data-total][data-visibles]`);
      await expect(panel).toHaveAttribute('data-total', '9');
      await expect(panel).toHaveAttribute('data-visibles', '8');
      await expect(page.getByRole('navigation', { name: 'Páginas de acciones' })).toContainText('Página 1 de 2');
      await page.getByRole('link', { name: /Página 2/ }).click();
      await expect(page).toHaveURL(/pagina=2/);
      await expect(panel).toHaveAttribute('data-total', '9');
      await expect(panel).toHaveAttribute('data-visibles', '1');
      await expect(page.getByRole('navigation', { name: 'Páginas de acciones' })).toContainText('Página 2 de 2');
    } finally {
      for (const id of acciones) {
        await request.patch(`${SUPABASE_URL}/rest/v1/acciones?id=eq.${id}`, {
          headers: { ...c.headers, Prefer: 'return=minimal' },
          data: { eliminado_en: new Date().toISOString() },
        });
      }
      await request.patch(`${SUPABASE_URL}/rest/v1/planes?id=eq.${fixture.planId}`, {
        headers: { ...c.headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString() },
      });
    }
  });
});
