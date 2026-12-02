import { expect, test, type APIRequestContext, type Page, type Request } from '@playwright/test';

// Gate 3 desde la interfaz: la carga sube el archivo directo a Storage sin
// pasar por el servidor de la aplicacion, la evidencia aparece en la
// galeria y abrir su archivo queda en la auditoria (RF46, RF47, RF97 ·
// RNF18). S3-T10 y S3-T12; la regla de negocio la cubre evidencia.spec.ts.

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';

async function sesion(request: APIRequestContext, correo: string) {
  const respuesta = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email: correo, password: CLAVE },
  });
  expect(respuesta.ok()).toBe(true);
  const { access_token } = (await respuesta.json()) as { access_token: string };
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' };
}

/** Plan y Accion propios de la prueba, en la primera Organizacion activa de Chile. */
async function prepararAccion(request: APIRequestContext, headers: Record<string, string>, proyecto: string) {
  const unico = async (ruta: string) => {
    const respuesta = await request.get(`${SUPABASE_URL}/rest/v1/${ruta}`, { headers });
    expect(respuesta.ok()).toBe(true);
    return ((await respuesta.json()) as { id: string }[])[0].id;
  };
  const paisId = await unico('paises?select=id&codigo=eq.CL');
  const organizacionId = await unico(
    `organizaciones?select=id&pais_id=eq.${paisId}&estado=eq.activa&eliminado_en=is.null&order=nombre&limit=1`,
  );
  const responsableId = await unico('perfiles?select=id&correo=eq.coord.cl@fge.org');
  const programaId = await unico(
    `programas?select=id&nombre=eq.${encodeURIComponent('Programa de Formalización')}&eliminado_en=is.null`,
  );

  const planId = crypto.randomUUID();
  const accionId = crypto.randomUUID();
  const alta = (tabla: string, data: Record<string, unknown>) =>
    request.post(`${SUPABASE_URL}/rest/v1/${tabla}`, { headers: { ...headers, Prefer: 'return=minimal' }, data });

  expect((await alta('planes', {
    id: planId, organizacion_id: organizacionId, programa_id: programaId, pais_id: paisId,
    nombre: `Zz E2E carga ${proyecto} ${Date.now()}`, situacion: 'Prueba de carga.', objetivo_general: 'Probar la carga.',
    objetivos_especificos: 'Subir un archivo.', resultado_esperado: 'Archivo registrado.', responsable_id: responsableId,
    fecha_inicio: '2026-10-01', fecha_termino: '2026-12-31',
  })).ok()).toBe(true);
  expect((await alta('acciones', {
    id: accionId, plan_id: planId, pais_id: paisId, nombre: `Zz E2E carga ${proyecto}`,
    responsable_id: responsableId, fecha_inicio: '2026-10-01', fecha_termino: '2026-12-31',
  })).ok()).toBe(true);

  return { planId, accionId };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña').fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Un PDF valido de unos 300 KB: lo bastante grande para distinguirlo en la red. */
function pdfDePrueba(): Buffer {
  return Buffer.concat([
    Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n'),
    Buffer.from(`%${'x'.repeat(300_000)}\n`),
    Buffer.from('trailer<</Root 1 0 R>>\n%%EOF\n'),
  ]);
}

test.describe('Carga de evidencias desde la interfaz', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('sube directo a Storage, aparece en la galería y la apertura queda auditada', async ({ page, request, baseURL }, testInfo) => {
    // La compresion y la subida en el dispositivo toman mas que el limite por defecto.
    test.setTimeout(90_000);
    const headers = await sesion(request, 'coord.cl@fge.org');
    const { planId, accionId } = await prepararAccion(request, headers, testInfo.project.name);
    const descripcion = `Zz E2E respaldo ${testInfo.project.name} ${Date.now()}`;
    let evidenciaId: string | null = null;

    // Peticiones con cuerpo: el archivo no debe viajar por el servidor de la aplicacion.
    const conCuerpo: { url: string; bytes: number }[] = [];
    // Se mide por `content-length`: Playwright no expone el cuerpo de un XHR
    // que envia un archivo (ni postData ni sizes()).
    const mediciones: Promise<void>[] = [];
    const medirPeticion = (peticion: Request) => {
      mediciones.push(peticion.allHeaders().then((cabeceras) => {
        const bytes = Number(cabeceras['content-length'] ?? 0);
        if (bytes > 0) conCuerpo.push({ url: peticion.url(), bytes });
      }));
    };
    page.on('requestfinished', medirPeticion);

    try {
      await iniciarSesion(page);
      await page.goto(`/app/evidencias/crear?origen=accion&id=${accionId}`);
      await expect(page.getByRole('button', { name: 'Subir evidencia' })).toBeEnabled();

      await page.getByLabel(/Archivo/).setInputFiles({ name: 'respaldo.pdf', mimeType: 'application/pdf', buffer: pdfDePrueba() });
      await page.getByLabel(/Descripción/).fill(descripcion);
      await page.getByRole('button', { name: 'Subir evidencia' }).click();

      // Vuelve al listado con la evidencia registrada.
      await expect(page).toHaveURL(/\/app\/evidencias\?origen=accion/, { timeout: 30_000 });
      await expect(page.getByRole('list', { name: 'Evidencias' }).getByRole('listitem').filter({ hasText: descripcion })).toBeVisible();

      // RNF18: el binario fue a Storage y no al servidor de la aplicacion.
      page.off('requestfinished', medirPeticion);
      await Promise.all(mediciones);
      const alServidor = conCuerpo.filter((p) => p.url.startsWith(baseURL ?? 'http://localhost'));
      const aStorage = conCuerpo.filter((p) => p.url.startsWith(`${SUPABASE_URL}/storage/`));
      expect(Math.max(0, ...aStorage.map((p) => p.bytes))).toBeGreaterThan(300_000);
      expect(Math.max(0, ...alServidor.map((p) => p.bytes))).toBeLessThan(20_000);

      // Detalle y vista previa: la apertura queda en la auditoria (RF97).
      const enlace = page.getByRole('link', { name: `Ver detalle de ${descripcion}` });
      evidenciaId = (await enlace.getAttribute('href'))?.split('/').pop() ?? null;
      await enlace.click();
      const firma = page.waitForResponse((r) => r.url().endsWith('/api/storage/sign') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Ver archivo' }).click();
      await expect(page.getByText('El enlace vence en cinco minutos.')).toBeVisible();

      // RNF39: la URL emitida vale exactamente cinco minutos, segun su propio token,
      // y sirve el archivo aunque se pida sin la sesion de la aplicacion.
      const { signedUrl } = (await (await firma).json()) as { signedUrl: string };
      const token = new URL(signedUrl).searchParams.get('token') ?? '';
      const carga = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as { iat: number; exp: number };
      expect(carga.exp - carga.iat).toBe(300);
      expect((await request.get(signedUrl)).status()).toBe(200);

      // Sin sesion no se emite ninguna URL privada.
      const sinSesion = await request.post(`${baseURL}/api/storage/sign`, {
        data: { operacion: 'descarga', evidenciaId },
      });
      expect(sinSesion.status()).toBe(401);

      const admin = await sesion(request, 'admin@fge.org');
      const auditoria = await request.get(
        `${SUPABASE_URL}/rest/v1/auditoria?select=id&tabla=eq.evidencias&operacion=eq.acceso&registro_id=eq.${evidenciaId}`,
        { headers: admin },
      );
      expect(auditoria.ok()).toBe(true);
      expect(((await auditoria.json()) as unknown[]).length).toBe(1);
    } finally {
      page.off('requestfinished', medirPeticion);
      await Promise.all(mediciones);
      const baja = { headers: { ...headers, Prefer: 'return=minimal' }, data: { eliminado_en: new Date().toISOString() } };
      if (evidenciaId) await request.patch(`${SUPABASE_URL}/rest/v1/evidencias?id=eq.${evidenciaId}`, baja);
      await request.patch(`${SUPABASE_URL}/rest/v1/acciones?id=eq.${accionId}`, baja);
      await request.patch(`${SUPABASE_URL}/rest/v1/planes?id=eq.${planId}`, baja);
    }
  });

  test('un corte durante la subida no confirma nada y el reintento no duplica (RNF21)', async ({ page, request }, testInfo) => {
    test.setTimeout(90_000);
    const headers = await sesion(request, 'coord.cl@fge.org');
    const { planId, accionId } = await prepararAccion(request, headers, `${testInfo.project.name}-corte`);
    const descripcion = `Zz E2E corte ${testInfo.project.name} ${Date.now()}`;
    const evidenciasDeLaAccion = async () => {
      const respuesta = await request.get(
        `${SUPABASE_URL}/rest/v1/evidencias?select=id,ruta_storage&origen_id=eq.${accionId}`,
        { headers },
      );
      return (await respuesta.json()) as { id: string; ruta_storage: string }[];
    };

    try {
      await iniciarSesion(page);
      await page.goto(`/app/evidencias/crear?origen=accion&id=${accionId}`);
      await expect(page.getByRole('button', { name: 'Subir evidencia' })).toBeEnabled();

      // Ruta que el servidor firma para el primer intento.
      const primeraFirma = page.waitForResponse((r) => r.url().endsWith('/api/storage/sign') && r.request().method() === 'POST');

      // Se corta la conexion con Storage justo en la subida del archivo.
      const subida = `${SUPABASE_URL}/storage/v1/object/upload/sign/**`;
      await page.route(subida, (ruta) => ruta.abort('internetdisconnected'));

      await page.getByLabel(/Archivo/).setInputFiles({ name: 'corte.pdf', mimeType: 'application/pdf', buffer: pdfDePrueba() });
      await page.getByLabel(/Descripción/).fill(descripcion);
      await page.getByRole('button', { name: 'Subir evidencia' }).click();
      await expect(page.getByRole('button', { name: 'Reintentar carga' })).toBeVisible({ timeout: 30_000 });

      const { ruta: rutaCortada } = (await (await primeraFirma).json()) as { ruta: string };

      // Nada quedo confirmado.
      expect(await evidenciasDeLaAccion()).toHaveLength(0);

      // Vuelve la conexion: el reintento usa la misma sesion de carga.
      await page.unroute(subida);
      await page.getByRole('button', { name: 'Reintentar carga' }).click();
      await expect(page).toHaveURL(/\/app\/evidencias\?origen=accion/, { timeout: 30_000 });

      const registradas = await evidenciasDeLaAccion();
      expect(registradas).toHaveLength(1);

      // Si el intento cortado uso otra ruta, no dejo un objeto huerfano en Storage.
      if (registradas[0].ruta_storage !== rutaCortada) {
        const huerfano = await request.get(`${SUPABASE_URL}/storage/v1/object/info/evidencias/${rutaCortada}`, { headers });
        expect(huerfano.ok()).toBe(false);
      }
    } finally {
      const baja = { headers: { ...headers, Prefer: 'return=minimal' }, data: { eliminado_en: new Date().toISOString() } };
      await request.patch(`${SUPABASE_URL}/rest/v1/evidencias?origen_id=eq.${accionId}`, baja);
      await request.patch(`${SUPABASE_URL}/rest/v1/acciones?id=eq.${accionId}`, baja);
      await request.patch(`${SUPABASE_URL}/rest/v1/planes?id=eq.${planId}`, baja);
    }
  });
});
