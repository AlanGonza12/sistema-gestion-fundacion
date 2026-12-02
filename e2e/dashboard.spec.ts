import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import { selectorPais } from './fixtures/menu';

/**
 * S4-T04 · Dashboard, avance y seguimiento de extremo a extremo.
 *
 * La prueba usa Supabase local y crea únicamente Planes/Acciones con nombres
 * "Zz E2E Dashboard". No depende de cifras simuladas del frontend: el conjunto
 * de Uruguay es deliberadamente conocido (3 Planes, avance agregado 50 %) y se
 * elimina lógicamente al terminar.
 *
 * Requiere:
 *   Stack local de pruebas limpio y separado de los datos de demostración.
 *   $env:E2E_AUTH="1"
 *   npx playwright test e2e/dashboard.spec.ts
 */

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL =
  process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
const SUPABASE_KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const REST = `${SUPABASE_URL}/rest/v1`;
const CLAVE = 'fge2026';

type Cabeceras = Record<string, string>;
type Sesion = {
  headers: Cabeceras;
  userId: string;
};

type Pais = {
  id: string;
  codigo: string;
  nombre: string;
  zona_horaria: string;
};

type Organizacion = {
  id: string;
  nombre: string;
};

type DatosPlan = {
  id: string;
  nombre: string;
  organizacion: Organizacion;
};

type DatosAccion = {
  id: string;
  nombre: string;
  fechaTermino: string;
};

type DatosChile = {
  plan: DatosPlan;
  verde: DatosAccion;
  amarilla: DatosAccion;
  roja: DatosAccion;
  vencida: DatosAccion;
  cancelada: DatosAccion;
};

type DatosUruguay = {
  planSinAcciones: DatosPlan;
  planCumplido: DatosPlan;
  planMixto: DatosPlan;
  vencida: DatosAccion;
  proxima: DatosAccion;
  organizaciones: [Organizacion, Organizacion];
};

async function sesion(
  request: APIRequestContext,
  email: string
): Promise<Sesion> {
  const login = await request.post(
    `${SUPABASE_URL}/functions/v1/auth-login`,
    {
      data: {
        email,
        password: CLAVE,
      },
    }
  );

  expect(login.ok(), `login de ${email}: ${await login.text()}`).toBe(true);

  const { access_token } = (await login.json()) as {
    access_token: string;
  };

  const { sub } = JSON.parse(
    Buffer.from(access_token.split('.')[1], 'base64url').toString()
  ) as { sub: string };

  return {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${access_token}`,
    },
    userId: sub,
  };
}

async function iniciarSesion(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('coord.cl@fge.org');
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Fecha de calendario en la zona del país, sin depender de la máquina. */
function fechaEn(zona: string, desplazamientoDias = 0): string {
  const hoy = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
  }).format(new Date());

  const fecha = new Date(`${hoy}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + desplazamientoDias);
  return fecha.toISOString().slice(0, 10);
}

async function obtenerUno<T>(
  request: APIRequestContext,
  ruta: string,
  headers: Cabeceras
): Promise<T> {
  const respuesta = await request.get(`${REST}/${ruta}`, { headers });
  expect(respuesta.ok(), `GET ${ruta}: ${await respuesta.text()}`).toBe(true);

  const [fila] = (await respuesta.json()) as T[];
  expect(fila, `No se encontró fila para ${ruta}`).toBeDefined();
  return fila;
}

async function obtenerPaises(
  request: APIRequestContext,
  headers: Cabeceras
): Promise<Record<'CL' | 'UY', Pais>> {
  const respuesta = await request.get(
    `${REST}/paises?select=id,codigo,nombre,zona_horaria&codigo=in.(CL,UY)`,
    { headers }
  );

  expect(respuesta.ok()).toBe(true);

  const filas = (await respuesta.json()) as Pais[];
  const chile = filas.find((pais) => pais.codigo === 'CL');
  const uruguay = filas.find((pais) => pais.codigo === 'UY');

  expect(chile).toBeDefined();
  expect(uruguay).toBeDefined();

  return {
    CL: chile!,
    UY: uruguay!,
  };
}

async function obtenerOrganizaciones(
  request: APIRequestContext,
  headers: Cabeceras,
  paisId: string,
  cantidad: number
): Promise<Organizacion[]> {
  const respuesta = await request.get(
    `${REST}/organizaciones?select=id,nombre&pais_id=eq.${paisId}&estado=eq.activa&eliminado_en=is.null&order=nombre.asc&limit=${cantidad}`,
    { headers }
  );

  expect(respuesta.ok()).toBe(true);

  const filas = (await respuesta.json()) as Organizacion[];
  expect(filas.length).toBeGreaterThanOrEqual(cantidad);
  return filas.slice(0, cantidad);
}

async function crearPlan(
  request: APIRequestContext,
  sesionPais: Sesion,
  pais: Pais,
  organizacion: Organizacion,
  programaId: string,
  nombre: string
): Promise<DatosPlan> {
  const respuesta = await request.post(`${REST}/planes`, {
    headers: {
      ...sesionPais.headers,
      Prefer: 'return=representation',
    },
    data: {
      organizacion_id: organizacion.id,
      programa_id: programaId,
      pais_id: pais.id,
      responsable_id: sesionPais.userId,
      nombre,
      situacion: 'Situación conocida para S4-T04',
      objetivo_general: 'Validar métricas integradas del Dashboard',
      objetivos_especificos: 'Comprobar avance, urgencia, enlaces y contexto territorial',
      resultado_esperado: 'Dashboard reproducible y consistente',
      fecha_inicio: fechaEn(pais.zona_horaria, -60),
      fecha_termino: fechaEn(pais.zona_horaria, 120),
    },
  });

  expect(
    respuesta.status(),
    `crear Plan ${nombre}: ${await respuesta.text()}`
  ).toBe(201);

  const [fila] = (await respuesta.json()) as { id: string; nombre: string }[];

  return {
    id: fila.id,
    nombre: fila.nombre,
    organizacion,
  };
}

async function crearAccion(
  request: APIRequestContext,
  sesionPais: Sesion,
  pais: Pais,
  planId: string,
  nombre: string,
  diasTermino: number,
  estado: 'no_iniciada' | 'en_desarrollo' | 'cumplida' | 'cancelada'
): Promise<DatosAccion> {
  const fechaTermino = fechaEn(pais.zona_horaria, diasTermino);

  const respuesta = await request.post(`${REST}/acciones`, {
    headers: {
      ...sesionPais.headers,
      Prefer: 'return=representation',
    },
    data: {
      plan_id: planId,
      pais_id: pais.id,
      responsable_id: sesionPais.userId,
      nombre,
      fecha_inicio: fechaEn(pais.zona_horaria, -30),
      fecha_termino: fechaTermino,
      estado,
      motivo_cancelacion:
        estado === 'cancelada'
          ? 'Cancelada deliberadamente para probar estado terminal'
          : null,
    },
  });

  expect(
    respuesta.status(),
    `crear Acción ${nombre}: ${await respuesta.text()}`
  ).toBe(201);

  const [fila] = (await respuesta.json()) as { id: string; nombre: string }[];

  return {
    id: fila.id,
    nombre: fila.nombre,
    fechaTermino,
  };
}

async function archivar(
  request: APIRequestContext,
  sesionPais: Sesion,
  tabla: 'acciones' | 'planes',
  ids: readonly string[]
) {
  const eliminado_en = new Date().toISOString();

  for (const id of ids) {
    await request.patch(`${REST}/${tabla}?id=eq.${id}`, {
      headers: sesionPais.headers,
      data: { eliminado_en },
    });
  }
}

function filaAccion(page: Page, nombre: string) {
  const acciones = page.locator('#acciones');
  return acciones.getByRole('row').or(acciones.getByRole('listitem')).filter({ hasText: nombre });
}

function itemSeguimiento(page: Page, nombre: string) {
  return page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: nombre, exact: true }),
  });
}

test.describe('S4-T04 · Dashboard integrado', () => {
  test.skip(
    process.env.E2E_AUTH !== '1',
    'Requiere Supabase local y datos semilla'
  );

  test.describe.configure({ mode: 'serial' });

  let coordCl: Sesion;
  let coordUy: Sesion;
  let chile: Pais;
  let uruguay: Pais;
  let programaId = '';
  let cl!: DatosChile;
  let uy: DatosUruguay | null = null;

  test.beforeAll(async ({ request }, testInfo) => {
    coordCl = await sesion(request, 'coord.cl@fge.org');
    coordUy = await sesion(request, 'coord.uy@fge.org');

    const paises = await obtenerPaises(request, coordCl.headers);
    chile = paises.CL;
    uruguay = paises.UY;

    const programa = await obtenerUno<{ id: string }>(
      request,
      'programas?select=id&estado=eq.activo&eliminado_en=is.null&order=nombre.asc&limit=1',
      coordCl.headers
    );
    programaId = programa.id;

    const [organizacionCl] = await obtenerOrganizaciones(
      request,
      coordCl.headers,
      chile.id,
      1
    );

    const sufijo = `${testInfo.project.name}-${Date.now()}`;

    const planCl = await crearPlan(
      request,
      coordCl,
      chile,
      organizacionCl,
      programaId,
      `Zz E2E Dashboard CL ${sufijo}`
    );

    const [verde, amarilla, roja, vencida, cancelada] = await Promise.all([
      crearAccion(
        request,
        coordCl,
        chile,
        planCl.id,
        `Zz E2E Dashboard verde ${sufijo}`,
        20,
        'en_desarrollo'
      ),
      crearAccion(
        request,
        coordCl,
        chile,
        planCl.id,
        `Zz E2E Dashboard amarilla ${sufijo}`,
        10,
        'en_desarrollo'
      ),
      crearAccion(
        request,
        coordCl,
        chile,
        planCl.id,
        `Zz E2E Dashboard roja ${sufijo}`,
        3,
        'en_desarrollo'
      ),
      crearAccion(
        request,
        coordCl,
        chile,
        planCl.id,
        `Zz E2E Dashboard vencida ${sufijo}`,
        -1,
        'en_desarrollo'
      ),
      crearAccion(
        request,
        coordCl,
        chile,
        planCl.id,
        `Zz E2E Dashboard cancelada ${sufijo}`,
        -2,
        'cancelada'
      ),
    ]);

    cl = {
      plan: planCl,
      verde,
      amarilla,
      roja,
      vencida,
      cancelada,
    };

    // El conjunto exacto de métricas se crea solo en Chromium. Así el proyecto
    // mobile no duplica las cifras del mismo país cuando ambos proyectos corren
    // en paralelo.
    if (testInfo.project.name === 'chromium') {
      const organizacionesUy = await obtenerOrganizaciones(
        request,
        coordUy.headers,
        uruguay.id,
        2
      );

      const planSinAcciones = await crearPlan(
        request,
        coordUy,
        uruguay,
        organizacionesUy[0],
        programaId,
        `Zz E2E Dashboard UY sin acciones ${sufijo}`
      );

      const planCumplido = await crearPlan(
        request,
        coordUy,
        uruguay,
        organizacionesUy[0],
        programaId,
        `Zz E2E Dashboard UY cumplido ${sufijo}`
      );

      const planMixto = await crearPlan(
        request,
        coordUy,
        uruguay,
        organizacionesUy[1],
        programaId,
        `Zz E2E Dashboard UY mixto ${sufijo}`
      );

      // Plan cumplido: 1 cumplida + 1 cancelada => 100 %.
      await crearAccion(
        request,
        coordUy,
        uruguay,
        planCumplido.id,
        `Zz E2E Dashboard UY cumplida ${sufijo}`,
        -4,
        'cumplida'
      );
      await crearAccion(
        request,
        coordUy,
        uruguay,
        planCumplido.id,
        `Zz E2E Dashboard UY cancelada ${sufijo}`,
        -3,
        'cancelada'
      );

      // Plan mixto: 1 cumplida + 2 en desarrollo + 1 cancelada => 33 %.
      await crearAccion(
        request,
        coordUy,
        uruguay,
        planMixto.id,
        `Zz E2E Dashboard UY cumplida mixta ${sufijo}`,
        -5,
        'cumplida'
      );
      const vencidaUy = await crearAccion(
        request,
        coordUy,
        uruguay,
        planMixto.id,
        `Zz E2E Dashboard UY vencida ${sufijo}`,
        -1,
        'en_desarrollo'
      );
      const proximaUy = await crearAccion(
        request,
        coordUy,
        uruguay,
        planMixto.id,
        `Zz E2E Dashboard UY próxima ${sufijo}`,
        10,
        'en_desarrollo'
      );
      await crearAccion(
        request,
        coordUy,
        uruguay,
        planMixto.id,
        `Zz E2E Dashboard UY cancelada mixta ${sufijo}`,
        -2,
        'cancelada'
      );

      uy = {
        planSinAcciones,
        planCumplido,
        planMixto,
        vencida: vencidaUy,
        proxima: proximaUy,
        organizaciones: [organizacionesUy[0], organizacionesUy[1]],
      };
    }
  });

  test.afterAll(async ({ request }) => {
    if (cl) {
      await archivar(
        request,
        coordCl,
        'acciones',
        [
          cl.verde.id,
          cl.amarilla.id,
          cl.roja.id,
          cl.vencida.id,
          cl.cancelada.id,
        ]
      );
      await archivar(request, coordCl, 'planes', [cl.plan.id]);
    }

    if (uy) {
      const acciones = await request.get(
        `${REST}/acciones?select=id&plan_id=in.(${uy.planCumplido.id},${uy.planMixto.id})&eliminado_en=is.null`,
        { headers: coordUy.headers }
      );

      if (acciones.ok()) {
        const ids = ((await acciones.json()) as { id: string }[]).map(
          (fila) => fila.id
        );
        await archivar(request, coordUy, 'acciones', ids);
      }

      await archivar(
        request,
        coordUy,
        'planes',
        [uy.planSinAcciones.id, uy.planCumplido.id, uy.planMixto.id]
      );
    }
  });

  test('abre en el país principal y conserva estado y urgencia como ejes independientes', async ({
    page,
  }, testInfo) => {
    await iniciarSesion(page);

    await expect(selectorPais(page, testInfo).locator('option:checked')).toHaveText(
      'Chile — tu país'
    );

    // En el Dashboard: amarillo y rojo mantienen el estado En desarrollo.
    await page.goto(`/app?seguimiento=todas&buscar=${encodeURIComponent(cl.plan.nombre)}`);
    const itemAmarillo = itemSeguimiento(page, cl.amarilla.nombre);
    await expect(itemAmarillo.getByLabel('Estado: En desarrollo')).toBeVisible();
    await expect(itemAmarillo.locator('[data-urgencia="amarillo"]')).toContainText(
      'Próxima a vencer'
    );

    const itemRojo = itemSeguimiento(page, cl.roja.nombre);
    await expect(itemRojo.getByLabel('Estado: En desarrollo')).toBeVisible();
    await expect(itemRojo.locator('[data-urgencia="rojo"]')).toContainText(
      'Vence pronto'
    );

    const itemVencido = itemSeguimiento(page, cl.vencida.nombre);
    await expect(itemVencido.getByLabel('Estado: En desarrollo')).toBeVisible();
    await expect(itemVencido.locator('[data-urgencia="rojo"]')).toContainText(
      'Vencida'
    );
    await expect(itemVencido).toContainText(`Venció el: ${cl.vencida.fechaTermino}`);

    // Más de 15 días es verde y no pertenece al listado priorizado del Dashboard.
    await expect(page.getByText(cl.verde.nombre, { exact: true })).toHaveCount(0);

    // Una Cancelada con fecha pasada tampoco reaparece como vencida.
    await expect(page.getByText(cl.cancelada.nombre, { exact: true })).toHaveCount(0);

    // En la vista del Plan sí se ven los tres niveles conservando el estado.
    await page.goto(`/app/planes/${cl.plan.id}`);

    const verde = filaAccion(page, cl.verde.nombre);
    await expect(verde).toContainText('En desarrollo');
    await expect(verde).toContainText('A tiempo');

    const amarilla = filaAccion(page, cl.amarilla.nombre);
    await expect(amarilla).toContainText('En desarrollo');
    await expect(amarilla).toContainText(/Próxima a vencer|Por vencer/);

    const roja = filaAccion(page, cl.roja.nombre);
    await expect(roja).toContainText('En desarrollo');
    await expect(roja).toContainText('Vence pronto');

    const cancelada = filaAccion(page, cl.cancelada.nombre);
    await expect(cancelada).toContainText('Cancelada');
    await expect(cancelada.getByText(/^(A tiempo|Vencida|Vence pronto|Por vencer|Próxima a vencer)$/i)).toHaveCount(0);
  });

  test('las métricas conocidas no duplican Organizaciones o Planes y el contexto de solo lectura se conserva', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'Las cifras exactas se crean una sola vez en Chromium');
    expect(uy).not.toBeNull();

    await iniciarSesion(page);

    await selectorPais(page, testInfo).selectOption({
      label: 'Uruguay — solo consulta',
    });

    await expect(page).toHaveURL(url => url.pathname === '/app');
    await expect(selectorPais(page, testInfo).locator('option:checked')).toHaveText(
      'Uruguay — solo consulta'
    );
    await expect(
      page.getByRole('status').filter({ hasText: 'Estás consultando Uruguay' })
    ).toBeVisible();

    // Seed reproducible: Uruguay tiene 2 Organizaciones activas y este E2E
    // agrega exactamente 3 Planes activos. El avance consolidado es:
    // 2 Cumplidas / 4 Acciones computables = 50 %. Las Canceladas no cuentan.
    await expect(page.getByTestId('metric-orgs')).toHaveText('2');
    await expect(page.getByTestId('metric-pendientes')).toHaveText('2');
    await expect(page.getByTestId('metric-planes')).toHaveText('3');
    await expect(page.getByTestId('metric-avance')).toHaveText('50%');

    // Inicio conserva el acceso al directorio, sin duplicar su listado.
    await expect(page.getByRole('region', { name: 'Detalle de organizaciones', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ver organizaciones', exact: true })).toHaveAttribute('href', '/app/organizaciones');

    await expect(page.getByRole('region', { name: 'Avance general de acciones', exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: '50% de avance: 2 acciones cumplidas de 4 no canceladas' })).toBeVisible();

    // El listado conserva Organización, Programa y Plan y enlaza la Acción real.
    const vencida = itemSeguimiento(page, uy!.vencida.nombre);
    await expect(vencida).toContainText(uy!.organizaciones[1].nombre);
    await expect(vencida).toContainText(uy!.planMixto.nombre);
    await expect(vencida.getByLabel('Estado: En desarrollo')).toBeVisible();
    await expect(vencida.locator('[data-urgencia="rojo"]')).toBeVisible();

    const enlaceDetalle = vencida.getByRole('link', {
      name: new RegExp(`Ver detalle de la acción ${uy!.vencida.nombre}`),
    });
    await expect(enlaceDetalle).toHaveAttribute(
      'href',
      `/app/planes/${uy!.planMixto.id}/acciones/${uy!.vencida.id}`
    );

    await enlaceDetalle.click();
    await expect(page).toHaveURL(
      new RegExp(`/app/planes/${uy!.planMixto.id}/acciones/${uy!.vencida.id}$`)
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      uy!.vencida.nombre
    );
    await expect(
      page.getByRole('navigation', { name: 'Ruta de navegación' })
    ).toContainText('Uruguay');
    await expect(
      page.getByRole('navigation', { name: 'Ruta de navegación' })
    ).toContainText(uy!.planMixto.nombre);

    // País ajeno: lectura permitida, edición no ofrecida.
    await expect(page.getByRole('link', { name: 'Editar Acción' })).toHaveCount(0);

    // La cookie territorial se conserva al volver al Dashboard.
    await page.goto('/app');
    await expect(selectorPais(page, testInfo).locator('option:checked')).toHaveText(
      'Uruguay — solo consulta'
    );

    // Tarjeta → listado de Planes y mantiene la restricción del rol.
    await page
      .getByRole('link', { name: 'Ver planes activos de Uruguay', exact: true })
      .click();
    await expect(page).toHaveURL(/\/app\/planes/);
    await expect(selectorPais(page, testInfo).locator('option:checked')).toHaveText(
      'Uruguay — solo consulta'
    );
    await expect(page.getByRole('link', { name: 'Nuevo Plan' })).toHaveCount(0);

    // La organización con dos Planes no se duplica en el directorio actual.
    await page.goto('/app/organizaciones');
    const directorio = page.getByRole('table', { name: 'Organizaciones activas' });
    for (const organizacion of uy!.organizaciones) {
      await expect(directorio.getByRole('row').filter({hasText:organizacion.nombre})).toHaveCount(1);
    }
  });

  test('una vencida deja el seguimiento al pasar a Cumplida y conserva la regla terminal', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'El cambio de estado se ejecuta una vez; mobile valida presentación');

    await iniciarSesion(page);
    const seguimiento = `/app?seguimiento=vencidas&buscar=${encodeURIComponent(cl.plan.nombre)}`;
    await page.goto(seguimiento);

    const vencida = itemSeguimiento(page, cl.vencida.nombre);
    await expect(vencida).toBeVisible();

    await vencida
      .getByRole('link', {
        name: new RegExp(`Ver detalle de la acción ${cl.vencida.nombre}`),
      })
      .click();

    await Promise.all([
      page.waitForURL(
        new RegExp(
          `/app/planes/${cl.plan.id}/acciones/${cl.vencida.id}/editar$`
        )
      ),

      page
        .getByRole('link', {
          name: 'Editar Acción',
        })
        .click(),
    ]);

    /**
     * Confirmamos que llegamos realmente al formulario de edición
     * antes de cambiar el estado.
     */
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Editar Acción',
      })
    ).toBeVisible();

    /**
     * Selector.tsx renderiza un <select>, por lo que usar su rol
     * semántico es más estable que depender del texto exacto del label.
     */
    const selectorEstado =
      page.getByRole('combobox', {
        name: /Estado/,
      });

    await expect(
      selectorEstado
    ).toBeVisible();

    await selectorEstado.selectOption(
      'cumplida'
    );

    await expect(
      selectorEstado
    ).toHaveValue(
      'cumplida'
    );

    await page
      .getByRole('button', {
        name: 'Guardar cambios',
      })
      .click();

    await expect(page).toHaveURL(new RegExp(`/app/planes/${cl.plan.id}#acciones$`));

    const fila = filaAccion(page, cl.vencida.nombre);
    await expect(fila).toContainText('Cumplida');
    await expect(fila.getByLabel('Sin seguimiento', { exact: true })).toBeVisible();

    await page.goto(seguimiento);
    await expect(page.getByText(cl.vencida.nombre, { exact: true })).toHaveCount(0);
  });

  test('en móvil mantiene métricas, nombres, fechas y controles sin desbordamiento', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Validación específica del viewport móvil');

    await iniciarSesion(page);

    await expect(page.getByRole('heading', { name: 'Organizaciones activas', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Planes activos', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Avance general de acciones', exact: true })).toBeVisible();
    await page.goto(`/app?buscar=${encodeURIComponent(cl.plan.nombre)}`);
    await page.getByRole('navigation', {name:'Estado del seguimiento de acciones'}).getByRole('link').filter({hasText:'Próximas'}).click();

    const item = itemSeguimiento(page, cl.amarilla.nombre);
    await expect(item).toBeVisible();
    await expect(item).toContainText('En desarrollo');
    await expect(item).toContainText('Próxima a vencer');
    await expect(item).toContainText(`Vence el: ${cl.amarilla.fechaTermino}`);

    const nombre = item.getByRole('heading', {
      name: cl.amarilla.nombre,
      exact: true,
    });
    expect(
      await nombre.evaluate((elemento) => elemento.scrollWidth <= elemento.clientWidth)
    ).toBe(true);

    const enlace = item.getByRole('link', {
      name: new RegExp(`Ver detalle de la acción ${cl.amarilla.nombre}`),
    });
    const caja = await enlace.boundingBox();
    expect(caja).not.toBeNull();
    expect(caja!.width).toBeGreaterThanOrEqual(48);
    expect(caja!.height).toBeGreaterThanOrEqual(48);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  });
});
