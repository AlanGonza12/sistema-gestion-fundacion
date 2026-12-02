import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * Login y permisos fuera del recorrido visual (S4-T09 · RF05, RF18, RNF3,
 * RNF4, RNF38).
 *
 * aislamiento-pais.spec.ts cubre organizaciones; esta prueba hace lo mismo
 * sobre Planes y Acciones, que son los datos del Dashboard y del seguimiento
 * de la Fase 4. Las peticiones van directo a PostgREST con el token de cada
 * cuenta, como lo haria alguien que copia su token del navegador y cambia
 * identificadores a mano. La frontera que se prueba es RLS, no la interfaz.
 *
 * Crea un Plan y una Accion en Chile y en Argentina con nombres «Zz E2E» y
 * los archiva al terminar (borrado logico), para no depender del volumen ni
 * dejar datos activos.
 */

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const REST = `${SUPABASE_URL}/rest/v1`;
const CLAVE = 'fge2026';

type Cabeceras = Record<string, string>;
type Sesion = { headers: Cabeceras; userId: string };

async function sesion(request: APIRequestContext, email: string): Promise<Sesion> {
  const login = await request.post(`${SUPABASE_URL}/functions/v1/auth-login`, {
    data: { email, password: CLAVE },
  });
  expect(login.ok(), `login de ${email}`).toBe(true);
  const { access_token } = (await login.json()) as { access_token: string };
  // auth-login devuelve solo los tokens: el id de la cuenta es el `sub` del JWT.
  const { sub } = JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url').toString()) as { sub: string };
  return { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${access_token}` }, userId: sub };
}

/** Dia calendario en la zona del pais (RNF30), sin depender de la maquina. */
function hoyEn(zona: string, sumarDias = 0): string {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(new Date());
  const fecha = new Date(`${hoy}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + sumarDias);
  return fecha.toISOString().slice(0, 10);
}

async function unaFila<T>(request: APIRequestContext, ruta: string, headers: Cabeceras): Promise<T> {
  const r = await request.get(`${REST}/${ruta}`, { headers });
  expect(r.ok(), ruta).toBe(true);
  const [fila] = (await r.json()) as T[];
  expect(fila, `sin datos para ${ruta}`).toBeDefined();
  return fila;
}

async function crearPlanYAccion(
  request: APIRequestContext,
  s: Sesion,
  pais: { id: string; zona: string },
  programaId: string,
  sufijo: string
) {
  const org = await unaFila<{ id: string }>(
    request,
    `organizaciones?select=id&pais_id=eq.${pais.id}&eliminado_en=is.null&limit=1`,
    s.headers
  );
  const plan = await request.post(`${REST}/planes`, {
    headers: { ...s.headers, Prefer: 'return=representation' },
    data: {
      organizacion_id: org.id, programa_id: programaId, pais_id: pais.id, responsable_id: s.userId,
      nombre: `Zz E2E permisos plan ${sufijo}`, situacion: 'S', objetivo_general: 'O',
      objetivos_especificos: 'O', resultado_esperado: 'R',
      fecha_inicio: hoyEn(pais.zona), fecha_termino: hoyEn(pais.zona, 60),
    },
  });
  expect(plan.status(), `alta de plan ${sufijo}: ${await plan.text()}`).toBe(201);
  const [{ id: planId }] = (await plan.json()) as { id: string }[];

  const accion = await request.post(`${REST}/acciones`, {
    headers: { ...s.headers, Prefer: 'return=representation' },
    data: {
      plan_id: planId, pais_id: pais.id, responsable_id: s.userId,
      nombre: `Zz E2E permisos accion ${sufijo}`,
      fecha_inicio: hoyEn(pais.zona), fecha_termino: hoyEn(pais.zona, 10),
    },
  });
  expect(accion.status(), `alta de accion ${sufijo}: ${await accion.text()}`).toBe(201);
  const [{ id: accionId }] = (await accion.json()) as { id: string }[];
  return { planId, accionId };
}

test.describe('login fallido (RNF4)', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');

  test('credenciales incorrectas: mensaje generico, contraseña limpia y sin sesion', async ({ page, context }) => {
    // Correo sin cuenta: con una real se dispararia su bloqueo y arrastraria
    // al resto de la suite (ver auth.spec.ts).
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill('sin.cuenta.permisos@fge.test');
    await page.getByLabel('Contraseña', { exact: true }).fill('clave-incorrecta');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText(/No pudimos iniciar sesi[oó]n con esos datos/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel('Contraseña', { exact: true })).toHaveValue('');

    const cookies = await context.cookies();
    expect(cookies.filter((c) => c.name.includes('auth-token'))).toHaveLength(0);

    // El Dashboard no se abre sin sesion.
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);
  });

  for (const destino of ['https://sitio-externo.invalid/app', '//sitio-externo.invalid/app']) {
    test(`el parametro redirect no saca del sitio tras entrar (${destino})`, async ({ page }) => {
      await page.goto(`/login?redirect=${encodeURIComponent(destino)}`);
      await page.getByLabel('Correo electrónico').fill('coord.uy@fge.org');
      await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
      await page.getByRole('button', { name: 'Entrar' }).click();
      await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/app/);
    });
  }
});

test.describe('peticiones directas sobre Planes y Acciones (RNF38)', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere Supabase local y datos semilla');
  // Comparten datos creados en beforeAll: se ejecutan en orden y en un worker.
  test.describe.configure({ mode: 'serial' });

  let coordCl: Sesion;
  let coordAr: Sesion;
  let cl: { planId: string; accionId: string };
  let ar: { planId: string; accionId: string };
  let chileId: string;

  test.beforeAll(async ({ request }, testInfo) => {
    coordCl = await sesion(request, 'coord.cl@fge.org');
    coordAr = await sesion(request, 'coord.ar@fge.org');
    const paises = await request.get(`${REST}/paises?select=id,codigo,zona_horaria`, { headers: coordCl.headers });
    const lista = (await paises.json()) as { id: string; codigo: string; zona_horaria: string }[];
    const chile = lista.find((p) => p.codigo === 'CL')!;
    const argentina = lista.find((p) => p.codigo === 'AR')!;
    chileId = chile.id;
    const programa = await unaFila<{ id: string }>(
      request, 'programas?select=id&estado=eq.activo&limit=1', coordCl.headers
    );
    const sufijo = testInfo.project.name;
    cl = await crearPlanYAccion(request, coordCl, { id: chile.id, zona: chile.zona_horaria }, programa.id, `CL ${sufijo}`);
    ar = await crearPlanYAccion(request, coordAr, { id: argentina.id, zona: argentina.zona_horaria }, programa.id, `AR ${sufijo}`);
  });

  test.afterAll(async ({ request }) => {
    const archivado = { eliminado_en: new Date().toISOString() };
    for (const [s, ids] of [[coordCl, cl], [coordAr, ar]] as const) {
      if (!ids) continue;
      await request.patch(`${REST}/acciones?id=eq.${ids.accionId}`, { headers: s.headers, data: archivado });
      await request.patch(`${REST}/planes?id=eq.${ids.planId}`, { headers: s.headers, data: archivado });
    }
  });

  test('el Coordinador de Chile lee la Accion argentina pero no la edita', async ({ request }) => {
    const lectura = await request.get(`${REST}/acciones?select=nombre&id=eq.${ar.accionId}`, { headers: coordCl.headers });
    const [antes] = (await lectura.json()) as { nombre: string }[];
    expect(antes, 'la lectura es multipais').toBeDefined();

    const edicion = await request.patch(`${REST}/acciones?id=eq.${ar.accionId}`, {
      headers: { ...coordCl.headers, Prefer: 'return=representation' },
      data: { nombre: 'Alterada por E2E' },
    });
    // RLS no da error: filtra la fila y el UPDATE afecta 0 filas.
    expect(await edicion.json()).toEqual([]);

    const despues = await request.get(`${REST}/acciones?select=nombre&id=eq.${ar.accionId}`, { headers: coordCl.headers });
    expect(((await despues.json()) as { nombre: string }[])[0].nombre).toBe(antes.nombre);
  });

  test('no puede colar una Accion en un Plan argentino declarando su propio pais', async ({ request }) => {
    const alta = await request.post(`${REST}/acciones`, {
      headers: { ...coordCl.headers, Prefer: 'return=minimal' },
      data: {
        plan_id: ar.planId, pais_id: chileId, responsable_id: coordCl.userId,
        nombre: 'Zz E2E colada', fecha_inicio: hoyEn('America/Santiago'), fecha_termino: hoyEn('America/Santiago', 5),
      },
    });
    expect(alta.status()).toBe(403);
  });

  test('no puede mover su Accion a un Plan argentino', async ({ request }) => {
    const mover = await request.patch(`${REST}/acciones?id=eq.${cl.accionId}`, {
      headers: { ...coordCl.headers, Prefer: 'return=minimal' },
      data: { plan_id: ar.planId },
    });
    expect(mover.status()).toBe(403);

    const fila = await unaFila<{ plan_id: string }>(request, `acciones?select=plan_id&id=eq.${cl.accionId}`, coordCl.headers);
    expect(fila.plan_id).toBe(cl.planId);
  });

  test('no puede borrar fisicamente, ni siquiera en su pais', async ({ request }) => {
    const borrado = await request.delete(`${REST}/acciones?id=eq.${cl.accionId}`, { headers: coordCl.headers });
    expect(borrado.status()).toBe(403);
    await unaFila(request, `acciones?select=id&id=eq.${cl.accionId}`, coordCl.headers);
  });

  test('sí edita su propia Accion (control positivo)', async ({ request }) => {
    const edicion = await request.patch(`${REST}/acciones?id=eq.${cl.accionId}`, {
      headers: { ...coordCl.headers, Prefer: 'return=representation' },
      data: { nombre: 'Zz E2E permisos accion editada' },
    });
    expect(((await edicion.json()) as unknown[]).length).toBe(1);
  });

  test('el Invitado no edita Acciones', async ({ request }) => {
    const invitado = await sesion(request, 'invitado@fge.org');
    const edicion = await request.patch(`${REST}/acciones?id=eq.${cl.accionId}`, {
      headers: { ...invitado.headers, Prefer: 'return=representation' },
      data: { nombre: 'Alterada por invitado' },
    });
    expect(await edicion.json()).toEqual([]);
  });

  test('sin sesion no se lee ni se edita nada', async ({ request }) => {
    const anonimo = { apikey: SUPABASE_KEY };
    const lectura = await request.get(`${REST}/acciones?select=id&id=eq.${cl.accionId}`, { headers: anonimo });
    expect(await lectura.json()).toEqual([]);

    const edicion = await request.patch(`${REST}/acciones?id=eq.${cl.accionId}`, {
      headers: { ...anonimo, Prefer: 'return=representation' },
      data: { nombre: 'Alterada sin sesion' },
    });
    expect(await edicion.json()).toEqual([]);
  });

  test('la funcion de permisos responde segun el pais, no segun lo que se le pida', async ({ request }) => {
    const rpc = (pais: string) =>
      request.post(`${REST}/rpc/puede_escribir_pais`, { headers: coordCl.headers, data: { p_pais_id: pais } });
    const argentina = await unaFila<{ pais_id: string }>(request, `planes?select=pais_id&id=eq.${ar.planId}`, coordCl.headers);
    expect(await (await rpc(chileId)).json()).toBe(true);
    expect(await (await rpc(argentina.pais_id)).json()).toBe(false);
  });
});
