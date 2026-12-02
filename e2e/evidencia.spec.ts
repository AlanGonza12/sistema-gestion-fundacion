import { expect, test, type APIRequestContext } from '@playwright/test';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

async function sesion(request: APIRequestContext) {
  const respuesta = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: 'coord.cl@fge.org', password: CLAVE },
  });
  expect(respuesta.ok()).toBe(true);
  const datos = (await respuesta.json()) as { access_token: string };
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${datos.access_token}`,
    'Content-Type': 'application/json',
  };
}

async function prepararOrigen(request: APIRequestContext, headers: Record<string, string>) {
  const paises = await request.get(`${SUPABASE_URL}/rest/v1/paises?select=id&codigo=eq.CL`, { headers });
  expect(paises.ok()).toBe(true);
  const [{ id: paisId }] = (await paises.json()) as { id: string }[];

  const organizaciones = await request.get(
    `${SUPABASE_URL}/rest/v1/organizaciones?select=id&pais_id=eq.${paisId}&estado=eq.activa&eliminado_en=is.null&order=nombre&limit=1`,
    { headers },
  );
  expect(organizaciones.ok()).toBe(true);
  const [{ id: organizacionId }] = (await organizaciones.json()) as { id: string }[];

  const perfiles = await request.get(
    `${SUPABASE_URL}/rest/v1/perfiles?select=id&correo=eq.coord.cl@fge.org`,
    { headers },
  );
  expect(perfiles.ok()).toBe(true);
  const [{ id: responsableId }] = (await perfiles.json()) as { id: string }[];

  const programas = await request.get(
    `${SUPABASE_URL}/rest/v1/programas?select=id&nombre=eq.${encodeURIComponent('Programa de Formalización')}&estado=eq.activo&eliminado_en=is.null`,
    { headers },
  );
  expect(programas.ok()).toBe(true);
  const [{ id: programaId }] = (await programas.json()) as { id: string }[];

  const planId = crypto.randomUUID();
  const plan = await request.post(`${SUPABASE_URL}/rest/v1/planes`, {
    headers: { ...headers, Prefer: 'return=minimal' },
    data: {
      id: planId,
      organizacion_id: organizacionId,
      programa_id: programaId,
      pais_id: paisId,
      nombre: `Plan evidencia E2E ${Date.now()}`,
      situacion: 'Prueba de trazabilidad.',
      objetivo_general: 'Comprobar las reglas de Evidencias.',
      objetivos_especificos: 'Validar consentimiento y concurrencia.',
      resultado_esperado: 'Reglas aplicadas en servidor.',
      responsable_id: responsableId,
      fecha_inicio: '2026-10-01',
      fecha_termino: '2026-12-31',
    },
  });
  expect(plan.ok()).toBe(true);

  const accionId = crypto.randomUUID();
  const accion = await request.post(`${SUPABASE_URL}/rest/v1/acciones`, {
    headers: { ...headers, Prefer: 'return=minimal' },
    data: {
      id: accionId,
      plan_id: planId,
      pais_id: paisId,
      nombre: `Acción evidencia E2E ${Date.now()}`,
      responsable_id: responsableId,
      fecha_inicio: '2026-10-01',
      fecha_termino: '2026-12-31',
      linea_accion_id: null,
    },
  });
  expect(accion.ok()).toBe(true);

  return { paisId, organizacionId, planId, accionId, responsableId };
}

test.describe('Evidencias, consentimiento e Indicadores', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('exige consentimiento para publicar y conserva concurrencia e Indicadores', async ({ request }) => {
    const headers = await sesion(request);
    const origen = await prepararOrigen(request, headers);
    const evidenciaId = crypto.randomUUID();
    const ruta = `${origen.paisId}/${origen.organizacionId}/evidencias/${evidenciaId}.webp`;

    try {
      const alta = await request.post(`${SUPABASE_URL}/rest/v1/evidencias`, {
        headers: { ...headers, Prefer: 'return=representation' },
        data: {
          id: evidenciaId,
          pais_id: origen.paisId,
          origen_tipo: 'accion',
          origen_id: origen.accionId,
          descripcion: 'Evidencia privada de prueba.',
          nombre_archivo: 'prueba.webp',
          ruta_storage: ruta,
          mime_type: 'image/webp',
          tamano_bytes: 100,
          publicable: false,
          subida_por: origen.responsableId,
        },
      });
      expect(alta.ok()).toBe(true);

      const sinConsentimiento = await request.patch(
        `${SUPABASE_URL}/rest/v1/evidencias?id=eq.${evidenciaId}`,
        { headers: { ...headers, Prefer: 'return=representation' }, data: { publicable: true } },
      );
      expect(sinConsentimiento.ok()).toBe(false);

      const consentimiento = await request.post(`${SUPABASE_URL}/rest/v1/consentimientos`, {
        headers: { ...headers, Prefer: 'return=minimal' },
        data: {
          evidencia_id: evidenciaId,
          declaracion: 'Cuento con autorización de madre, padre o tutor legal.',
          incluye_menores: true,
          declarado_por: origen.responsableId,
        },
      });
      expect(consentimiento.ok()).toBe(true);

      const publicada = await request.patch(
        `${SUPABASE_URL}/rest/v1/evidencias?id=eq.${evidenciaId}&version=eq.1`,
        { headers: { ...headers, Prefer: 'return=representation' }, data: { publicable: true } },
      );
      expect(publicada.ok()).toBe(true);
      const [filaPublicada] = (await publicada.json()) as { publicable: boolean; version: number }[];
      expect(filaPublicada.publicable).toBe(true);
      expect(filaPublicada.version).toBe(2);

      const versionObsoleta = await request.patch(
        `${SUPABASE_URL}/rest/v1/evidencias?id=eq.${evidenciaId}&version=eq.1`,
        { headers: { ...headers, Prefer: 'return=representation' }, data: { descripcion: 'No debe pisar cambios.' } },
      );
      expect(versionObsoleta.ok()).toBe(true);
      expect(await versionObsoleta.json()).toEqual([]);

      const indicador = await request.post(`${SUPABASE_URL}/rest/v1/accion_indicador`, {
        headers: { ...headers, Prefer: 'return=minimal' },
        data: { accion_id: origen.accionId, indicador_id: 'numero_beneficiarios', meta: 10 },
      });
      expect(indicador.ok()).toBe(true);

      const duplicado = await request.post(`${SUPABASE_URL}/rest/v1/accion_indicador`, {
        headers: { ...headers, Prefer: 'return=minimal' },
        data: { accion_id: origen.accionId, indicador_id: 'numero_beneficiarios', meta: 20 },
      });
      expect(duplicado.ok()).toBe(false);

      const resultado = await request.patch(
        `${SUPABASE_URL}/rest/v1/accion_indicador?accion_id=eq.${origen.accionId}&indicador_id=eq.numero_beneficiarios`,
        { headers: { ...headers, Prefer: 'return=representation' }, data: { resultado: 8 } },
      );
      expect(resultado.ok()).toBe(true);
      const [filaIndicador] = (await resultado.json()) as { meta: number; resultado: number }[];
      expect(filaIndicador.meta).toBe(10);
      expect(filaIndicador.resultado).toBe(8);
    } finally {
      await request.patch(`${SUPABASE_URL}/rest/v1/evidencias?id=eq.${evidenciaId}`, {
        headers: { ...headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString(), publicable: false },
      });
      await request.patch(`${SUPABASE_URL}/rest/v1/acciones?id=eq.${origen.accionId}`, {
        headers: { ...headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString() },
      });
      await request.patch(`${SUPABASE_URL}/rest/v1/planes?id=eq.${origen.planId}`, {
        headers: { ...headers, Prefer: 'return=minimal' },
        data: { eliminado_en: new Date().toISOString() },
      });
    }
  });
});
