import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { expect, test, type APIRequestContext } from '@playwright/test';

try { process.loadEnvFile('.env'); } catch { /* CI proporciona el entorno. */ }
const api = process.env.PUBLIC_SUPABASE_URL ?? '';
const apikey = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const ciDescartable = process.env.CI === 'true' && process.env.GITHUB_ACTIONS === 'true';
const contenedor = ciDescartable ? 'supabase_db_Proyecto_Fundacion_01' : 'supabase_db_FGE_GATE5_20261026';
type Cabeceras = Record<string, string>;

function exigirDestinoAislado() {
  const destino = new URL(api);
  // Windows puede reservar 55522–55621 para Hyper-V. Permite otro puerto
  // explícito del mismo stack local aislado; CI conserva su destino fijo.
  const puerto = ciDescartable ? '55321' : (process.env.E2E_S6_API_PORT ?? '55521');
  if (!/^\d{1,5}$/.test(puerto) || Number(puerto) < 1024 || Number(puerto) > 65535) {
    throw new Error('Puerto del ensayo local inválido.');
  }
  if (!['127.0.0.1', 'localhost'].includes(destino.hostname) || destino.port !== puerto) {
    throw new Error(`Este ensayo exige el stack aislado local o el runner descartable de GitHub en ${puerto}.`);
  }
}

async function entrar(request: APIRequestContext, email: string, password: string) {
  const respuesta = await request.post(`${api}/functions/v1/auth-login`, {
    headers: { apikey }, data: { email, password },
  });
  expect(respuesta.status()).toBe(200);
  const { access_token } = await respuesta.json();
  return { apikey, Authorization: `Bearer ${access_token}`, Prefer: 'return=representation' };
}

async function filas(request: APIRequestContext, ruta: string, headers: Cabeceras) {
  const respuesta = await request.get(`${api}/rest/v1/${ruta}`, { headers });
  expect(respuesta.ok()).toBe(true);
  return await respuesta.json();
}

// RF06/RF66/RF97 y RNF38: se conserva la misma identidad al conceder/revocar,
// para probar autorización vigente y no una renovación accidental de sesión.
test.use({ trace: 'off', screenshot: 'off', video: 'off' });
test('RPC, cobertura revocada y archivos privados respetan permisos vigentes', async ({ page, request }, testInfo) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere el stack aislado y cuentas ficticias.');
  test.skip(!ciDescartable && process.env.E2E_S6_SEGURIDAD !== '1', 'Ensayo local explícito: E2E_S6_SEGURIDAD=1.');
  test.setTimeout(120_000);
  exigirDestinoAislado();
  const admin = await entrar(request, 'admin@fge.org', 'fge2026');
  const [perfilAdmin] = await filas(request, 'perfiles?select=id&correo=eq.admin@fge.org', admin);
  const paises = await filas(request, 'paises?select=id,codigo', admin);
  const cl = paises.find((p: { codigo: string }) => p.codigo === 'CL').id;
  const ar = paises.find((p: { codigo: string }) => p.codigo === 'AR').id;
  const [programa] = await filas(request, 'programas?select=id&estado=eq.activo&eliminado_en=is.null&limit=1', admin);
  const correo = `rpc-storage-${randomUUID()}@example.test`;
  const clave = `Zz-E2E-${randomUUID()}`;
  const alta = await request.post(`${api}/rest/v1/rpc/crear_coordinador`, {
    headers: admin, data: { p_correo: correo, p_nombre: 'Zz E2E RPC Storage', p_pais_id: cl, p_password: clave },
  });
  expect(alta.ok()).toBe(true);
  const usuarioId: string = await alta.json();
  const planes: string[] = [];
  let coberturaId: string | undefined;
  let evidenciaId: string | undefined;
  let rutaSubida: string | undefined;
  let evidenciaRegistrada = false;
  try {
    const sesion = await entrar(request, correo, clave);
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
    const organizaciones: Record<string, string> = {};
    for (const pais of [cl, ar]) {
      const [organizacion] = await filas(request, `organizaciones?select=id&pais_id=eq.${pais}&estado=eq.activa&eliminado_en=is.null&limit=1`, admin);
      organizaciones[pais] = organizacion.id;
      const creado = await request.post(`${api}/rest/v1/planes`, {
        headers: admin, data: {
          organizacion_id: organizacion.id, programa_id: programa.id, pais_id: pais,
          responsable_id: usuarioId, nombre: `Zz E2E RPC Storage ${testInfo.project.name} ${randomUUID()}`,
          situacion: 'Ensayo aislado', objetivo_general: 'Permisos', objetivos_especificos: 'Revocación',
          resultado_esperado: 'Sin escritura ajena', fecha_inicio: hoy, fecha_termino: hoy,
        },
      });
      expect(creado.status()).toBe(201);
      planes.push((await creado.json())[0].id);
    }
    const planAr = planes[1];
    const nombreOriginal = (await filas(request, `planes?select=nombre&id=eq.${planAr}`, sesion))[0].nombre;
    const permiso = async () => {
      const respuesta = await request.post(`${api}/rest/v1/rpc/puede_escribir_pais`, { headers: sesion, data: { p_pais_id: ar } });
      expect(respuesta.ok()).toBe(true);
      return await respuesta.json();
    };
    const editar = (nombre: string) => request.patch(`${api}/rest/v1/planes?id=eq.${planAr}`, { headers: sesion, data: { nombre } });
    const conservado = async (nombre: string) => expect(await filas(request, `planes?select=nombre&id=eq.${planAr}`, admin)).toEqual([{ nombre }]);
    expect(await permiso()).toBe(false);
    const denegada = await editar('Alteración sin cobertura');
    expect(denegada.ok()).toBe(true);
    expect(await denegada.json()).toEqual([]);
    await conservado(nombreOriginal);

    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(clave);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app\/?$/);
    const firmar = (origenId: string) => page.request.post('/api/storage/sign', {
      data: { operacion: 'subida', origenTipo: 'plan', origenId, uuid: randomUUID(), extension: 'pdf' },
    });
    expect((await firmar(planAr)).status()).toBe(403);
    const cobertura = await request.post(`${api}/rest/v1/cobertura_temporal`, {
      headers: admin, data: { coordinador_id: usuarioId, pais_id: ar, motivo: 'Zz E2E cobertura', desde: hoy, hasta: hoy, otorgada_por: perfilAdmin.id },
    });
    expect(cobertura.status()).toBe(201);
    coberturaId = (await cobertura.json())[0].id;
    expect(await permiso()).toBe(true);
    const nombreAutorizado = `Zz E2E cobertura vigente ${randomUUID()}`;
    const autorizada = await editar(nombreAutorizado);
    expect(autorizada.ok()).toBe(true);
    expect(await autorizada.json()).toHaveLength(1);
    await conservado(nombreAutorizado);
    expect((await firmar(planAr)).status()).toBe(200);
    const revocar = await request.patch(`${api}/rest/v1/cobertura_temporal?id=eq.${coberturaId}`, {
      headers: admin, data: { revocada_en: new Date().toISOString() },
    });
    expect(revocar.ok()).toBe(true);
    expect(await revocar.json()).toHaveLength(1);
    expect(await permiso()).toBe(false);
    const revocada = await editar('Alteración tras revocar');
    expect(revocada.ok()).toBe(true);
    expect(await revocada.json()).toEqual([]);
    await conservado(nombreAutorizado);
    expect((await firmar(planAr)).status()).toBe(403);
    expect((await firmar(randomUUID())).status()).toBe(403);

    const firma = await firmar(planes[0]);
    expect(firma.status()).toBe(200);
    const { ruta, signedUrl: subida } = await firma.json();
    rutaSubida = ruta;
    const contenido = Buffer.from('%PDF-1.4\n% Zz E2E RPC Storage\n%%EOF\n');
    const archivo = await request.put(subida, { headers: { 'Content-Type': 'application/pdf' }, data: contenido });
    expect(archivo.ok()).toBe(true);
    evidenciaId = randomUUID();
    const registro = await request.post(`${api}/rest/v1/evidencias`, {
      headers: sesion, data: { id: evidenciaId, pais_id: cl, origen_tipo: 'plan', origen_id: planes[0],
        descripcion: 'Zz E2E RPC Storage privado', nombre_archivo: 'ensayo.pdf', ruta_storage: ruta,
        mime_type: 'application/pdf', tamano_bytes: contenido.length, publicable: false, subida_por: usuarioId },
    });
    expect(registro.status()).toBe(201);
    evidenciaRegistrada = true;
    const accesos = () => filas(request, `auditoria?select=id,usuario_id&registro_id=eq.${evidenciaId}&operacion=eq.acceso`, admin);
    expect(await accesos()).toEqual([]);
    expect(await filas(request, `evidencias?select=id&id=eq.${evidenciaId}`, sesion)).toHaveLength(1);
    expect(await accesos()).toEqual([]);
    const descarga = await page.request.post('/api/storage/sign', { data: { operacion: 'descarga', evidenciaId } });
    expect(descarga.status()).toBe(200);
    const { signedUrl } = await descarga.json();
    const descargado = await request.get(signedUrl);
    expect(descargado.status()).toBe(200);
    expect(await descargado.body()).toEqual(contenido);
    const token = new URL(signedUrl).searchParams.get('token')!;
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    expect(claims.exp - claims.iat).toBe(300);
    expect(await accesos()).toEqual([{ id: expect.any(String), usuario_id: usuarioId }]);
    const anonimo = await request.post(new URL('/api/storage/sign', page.url()).href, { data: { operacion: 'descarga', evidenciaId } });
    expect(anonimo.status()).toBe(401);
    const directo = await request.get(`${api}/storage/v1/object/authenticated/evidencias/${ruta}`, { headers: { apikey } });
    expect(directo.ok()).toBe(false);
    const invitado = await entrar(request, 'invitado@fge.org', 'fge2026');
    const rpcPrivado = await request.post(`${api}/rest/v1/rpc/preparar_acceso_evidencia`, { headers: invitado, data: { p_evidencia_id: evidenciaId } });
    expect(rpcPrivado.status()).toBe(403);
    expect((await request.post(`${api}/storage/v1/object/sign/evidencias/${ruta}`, { headers: invitado, data: { expiresIn: 300 } })).ok()).toBe(false);
    expect(await accesos()).toHaveLength(1);
    // RF97: una petición directa a Storage tampoco debe omitir la auditoría.
    const firmaDirecta = await request.post(`${api}/storage/v1/object/sign/evidencias/${ruta}`, {
      headers: sesion, data: { expiresIn: 300 },
    });
    expect(firmaDirecta.ok()).toBe(false);
    expect(await accesos()).toHaveLength(1);
    const rutaAjena = `${ar}/${organizaciones[ar]}/evidencias/${randomUUID()}.pdf`;
    const subidaAjena = await request.post(`${api}/storage/v1/object/evidencias/${rutaAjena}`, {
      headers: { ...sesion, 'Content-Type': 'application/pdf' }, data: contenido,
    });
    expect(subidaAjena.ok()).toBe(false);
    const falsificar = await request.post(`${api}/rest/v1/auditoria`, {
      headers: sesion, data: { usuario_id: usuarioId, rol: 'coordinador', pais_id: cl,
        tabla: 'evidencias', operacion: 'acceso', registro_id: evidenciaId },
    });
    expect(falsificar.ok()).toBe(false);
    expect(await accesos()).toHaveLength(1);
  } finally {
    // RNF26/RF03: se archivan solo las filas propias; los objetos confirmados
    // se conservan como antecedentes y los no registrados se retiran por API.
    if (rutaSubida && !evidenciaRegistrada) {
      const retiro = await request.delete(`${api}/storage/v1/object/evidencias`, { headers: admin, data: { prefixes: [rutaSubida] } });
      expect(retiro.ok()).toBe(true);
    }
    for (const [tabla, id] of [...(evidenciaRegistrada ? [['evidencias', evidenciaId!]] : []), ...planes.map(id => ['planes', id])]) {
      const retiro = await request.patch(`${api}/rest/v1/${tabla}?id=eq.${id}`, { headers: admin, data: { eliminado_en: new Date().toISOString() } });
      expect(retiro.ok()).toBe(true);
      expect(await retiro.json()).toHaveLength(1);
    }
    if (coberturaId) {
      const retiro = await request.patch(`${api}/rest/v1/cobertura_temporal?id=eq.${coberturaId}`, { headers: admin, data: { revocada_en: new Date().toISOString() } });
      expect(retiro.ok()).toBe(true);
      expect(await retiro.json()).toHaveLength(1);
    }
    const retiro = await request.patch(`${api}/rest/v1/perfiles?id=eq.${usuarioId}`, { headers: admin, data: { activo: false } });
    expect(retiro.ok()).toBe(true);
    expect(await retiro.json()).toHaveLength(1);
  }
});

test('el expediente legal descarga por la Action auditada y rechaza Storage directo', async ({ page, request }) => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere el stack aislado y cuentas ficticias.');
  test.skip(!ciDescartable && process.env.E2E_S6_SEGURIDAD !== '1', 'Ensayo local explícito: E2E_S6_SEGURIDAD=1.');
  test.setTimeout(90_000);
  exigirDestinoAislado();
  const sesion = await entrar(request, 'coord.cl@fge.org', 'fge2026');
  const admin = await entrar(request, 'admin@fge.org', 'fge2026');
  const [pais] = await filas(request, 'paises?select=id&codigo=eq.CL', sesion);
  const [perfil] = await filas(request, 'perfiles?select=id&correo=eq.coord.cl@fge.org', sesion);
  const organizacionId = randomUUID();
  const expedienteId = randomUUID();
  const documentoId = randomUUID();
  const ruta = `${pais.id}/${organizacionId}/${expedienteId}/identidad_representante/${randomUUID()}.pdf`;
  const creadas: [string, string][] = [];
  let objetoSubido = false;
  let registrado = false;
  const contenido = Buffer.from('%PDF-1.4\n% Zz E2E Legal\n%%EOF\n');
  try {
    const alta = async (tabla: string, id: string, data: Record<string, unknown>) => {
      const r = await request.post(`${api}/rest/v1/${tabla}`, { headers: sesion, data: { id, ...data } });
      expect(r.status()).toBe(201);
      creadas.push([tabla, id]);
    };
    await alta('organizaciones', organizacionId, {
      pais_id: pais.id, nombre: `Zz E2E Legal ${randomUUID()}`, representante: 'Representante ficticio',
      telefono: { numero: '12345678', tipo: 'movil', titular: 'organizacion' }, correo: { posee: false }, redes_sociales: { posee: false },
      region: 'Metropolitana', comuna: 'Santiago', direccion: 'Dirección ficticia', tipo: 'centro_comunitario',
      publico_objetivo: 'Ensayo', beneficiarios_atendidos: 1, descripcion: 'Zz E2E sin datos personales reales',
    });
    await alta('expedientes_legales', expedienteId, { organizacion_id: organizacionId, pais_id: pais.id, personalidad_juridica: 'no' });
    const subida = await request.post(`${api}/storage/v1/object/legal/${ruta}`, {
      headers: { ...sesion, 'Content-Type': 'application/pdf' }, data: contenido,
    });
    expect(subida.ok()).toBe(true);
    objetoSubido = true;
    await alta('documentos_legales', documentoId, { expediente_id: expedienteId, tipo: 'identidad_representante',
      estado: 'cargado', ruta_storage: ruta, subido_por: perfil.id });
    registrado = true;
    const accesos = () => filas(request, `auditoria?select=id,usuario_id&tabla=eq.documentos_legales&operacion=eq.descarga&registro_id=eq.${documentoId}`, admin);
    expect(await accesos()).toEqual([]);
    for (const operacion of ['sign', 'authenticated']) {
      const r = operacion === 'sign'
        ? await request.post(`${api}/storage/v1/object/sign/legal/${ruta}`, { headers: sesion, data: { expiresIn: 9999 } })
        : await request.get(`${api}/storage/v1/object/authenticated/legal/${ruta}`, { headers: sesion });
      expect(r.ok()).toBe(false);
    }
    expect(await accesos()).toEqual([]);
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
    await page.getByLabel('Contraseña', { exact: true }).fill('fge2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app\/?$/);
    await page.goto(`/app/organizaciones/${organizacionId}/legal`);
    // RF77: el botón existe en SSR antes de que React registre su manejador.
    const isla = page.locator('astro-island').filter({ has: page.getByRole('button', { name: 'Descargar', exact: true }) });
    await expect(isla).not.toHaveAttribute('ssr', '', { timeout: 15_000 });
    const descargaPendiente = page.waitForEvent('download', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Descargar', exact: true }).click();
    const descarga = await descargaPendiente;
    const token = new URL(descarga.url()).searchParams.get('token')!;
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    expect(claims.exp - claims.iat).toBe(60);
    const archivo = await request.get(descarga.url());
    expect(archivo.status()).toBe(200);
    expect(await archivo.body()).toEqual(contenido);
    expect(await accesos()).toEqual([{ id: expect.any(String), usuario_id: perfil.id }]);
  } finally {
    if (objetoSubido && !registrado) {
      const retiro = await request.delete(`${api}/storage/v1/object/legal`, { headers: sesion, data: { prefixes: [ruta] } });
      expect(retiro.ok()).toBe(true);
    }
    // RNF26: la política legal no permite retirar el documento por API. El
    // runner local archiva exclusivamente sus UUID propios y comprueba filas;
    // este privilegio de limpieza no interviene en las pruebas de acceso.
    if (creadas.length) {
      const permitidas = ['documentos_legales', 'expedientes_legales', 'organizaciones'];
      const sentencias = creadas.reverse().map(([tabla, id]) => {
        if (!permitidas.includes(tabla) || !/^[0-9a-f-]{36}$/.test(id)) throw new Error('Fixture de limpieza inválido.');
        return `with retiradas as (update public.${tabla} set eliminado_en=now() where id='${id}' returning id) select count(*) from retiradas;`;
      });
      const salida = execFileSync('docker', ['exec', contenedor, 'psql', '-U', 'postgres', '-d', 'postgres',
        '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', `begin;${sentencias.join('')}commit;`], { encoding: 'utf8' });
      expect(salida.split(/\r?\n/).filter(linea => /^\d+$/.test(linea))).toEqual(creadas.map(() => '1'));
    }
  }
});
