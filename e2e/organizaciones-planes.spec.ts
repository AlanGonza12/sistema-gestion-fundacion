import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI las variables llegan directamente al proceso.
}

const SUPABASE_URL =
  process.env.PUBLIC_SUPABASE_URL ??
  'http://127.0.0.1:55321';

const SUPABASE_KEY =
  process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';

const CLAVE = 'fge2026';

type Headers = Record<string, string>;

type DatosPrueba = {
  headers: Headers;

  paisId: string;
  responsableId: string;

  programaId: string;
  programaNombre: string;

  organizacionId: string;
  organizacionNombre: string;

  organizacionSinPlanesId: string;
  organizacionSinPlanesNombre: string;

  planAId: string;
  planANombre: string;

  planBId: string;
  planBNombre: string;
};

/* ------------------------------------------------------------------ */
/* Sesión de interfaz                                                 */
/* ------------------------------------------------------------------ */

async function iniciarSesion(
  page: Page
) {
  await page.goto('/login');

  /*
   * La interfaz se prueba con el Coordinador de Chile.
   * De esta forma el país activo coincide con el país
   * donde creamos los fixtures del E2E.
   */
  await page
    .getByLabel('Correo electrónico')
    .fill('coord.cl@fge.org');

  await page
    .getByLabel('Contraseña', {
      exact: true,
    })
    .fill(CLAVE);

  await page
    .getByRole('button', {
      name: 'Entrar',
    })
    .click();

  await expect(page).toHaveURL(/\/app/);
}

/* ------------------------------------------------------------------ */
/* Sesión API                                                         */
/* ------------------------------------------------------------------ */

async function obtenerHeaders(
  request: APIRequestContext
): Promise<Headers> {
  if (!SUPABASE_KEY) {
    throw new Error(
      'PUBLIC_SUPABASE_ANON_KEY no está configurada para las pruebas E2E.'
    );
  }

  /*
   * Para preparar fixtures utilizamos al Administrador.
   * La navegación de la interfaz, en cambio, se realiza
   * con el Coordinador de Chile.
   */
  const login = await request.post(
    `${SUPABASE_URL}/functions/v1/auth-login`,
    {
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
      },

      data: {
        email: 'admin@fge.org',
        password: CLAVE,
      },
    }
  );

  if (!login.ok()) {
    const detalle = await login.text();

    throw new Error(
      `Falló auth-login (${login.status()}): ${detalle}`
    );
  }

  const sesion = (await login.json()) as {
    access_token: string;
  };

  return {
    apikey: SUPABASE_KEY,
    Authorization:
      `Bearer ${sesion.access_token}`,
  };
}

/* ------------------------------------------------------------------ */
/* Fixtures                                                           */
/* ------------------------------------------------------------------ */

async function prepararDatos(
  request: APIRequestContext,
  proyecto: string
): Promise<DatosPrueba> {
  const headers =
    await obtenerHeaders(request);

  const sufijo =
    `${proyecto}-${Date.now()}`;

  /* -------------------------------------------------------------- */
  /* País                                                           */
  /* -------------------------------------------------------------- */

  const paisRespuesta =
    await request.get(
      `${SUPABASE_URL}/rest/v1/paises?select=id&codigo=eq.CL`,
      {
        headers,
      }
    );

  expect(
    paisRespuesta.ok()
  ).toBe(true);

  const [pais] =
    (await paisRespuesta.json()) as {
      id: string;
    }[];

  expect(pais).toBeTruthy();

  /* -------------------------------------------------------------- */
  /* Responsable                                                    */
  /* -------------------------------------------------------------- */

  const responsableRespuesta =
    await request.get(
      [
        `${SUPABASE_URL}/rest/v1/perfiles`,
        '?select=id',
        '&rol=eq.coordinador',
        `&pais_id=eq.${pais.id}`,
        '&activo=eq.true',
        '&order=nombre.asc',
        '&limit=1',
      ].join(''),
      {
        headers,
      }
    );

  expect(
    responsableRespuesta.ok()
  ).toBe(true);

  const [responsable] =
    (await responsableRespuesta.json()) as {
      id: string;
    }[];

  expect(
    responsable
  ).toBeTruthy();

  /* -------------------------------------------------------------- */
  /* Programa exclusivo del E2E                                    */
  /* -------------------------------------------------------------- */

  const programaNombre =
    `Programa E2E Planes ${sufijo}`;

  const programaRespuesta =
    await request.post(
      `${SUPABASE_URL}/rest/v1/programas`,
      {
        headers: {
          ...headers,
          Prefer: 'return=representation',
        },

        data: {
          nombre:
            programaNombre,

          objetivo_general:
            'Objetivo generado por Playwright.',

          objetivos_especificos:
            'Objetivo específico generado por Playwright.',

          descripcion:
            'Programa temporal para S3-T07.',

          resultados_esperados:
            'Validar navegación mediante Planes.',

          estado: 'activo',
        },
      }
    );

  expect(
    programaRespuesta.ok()
  ).toBe(true);

  const [programa] =
    (await programaRespuesta.json()) as {
      id: string;
    }[];

  expect(
    programa
  ).toBeTruthy();

  /* -------------------------------------------------------------- */
  /* Organización con dos Planes                                    */
  /* -------------------------------------------------------------- */

  const organizacionNombre =
    `Zz Organización Planes ${sufijo}`;

  const organizacionRespuesta =
    await request.post(
      `${SUPABASE_URL}/rest/v1/organizaciones`,
      {
        headers: {
          ...headers,
          Prefer: 'return=representation',
        },

        data: {
          nombre:
            organizacionNombre,

          representante:
            'Representante E2E',

          telefono: {
            numero:
              '+56 9 1111 2222',
            tipo:
              'movil',
            titular:
              'organizacion',
          },

          correo: {
            posee: false,
          },

          redes_sociales: {
            posee: false,
          },

          pais_id:
            pais.id,

          region:
            'Metropolitana',

          comuna:
            'Santiago',

          direccion:
            'Calle E2E 100',

          tipo:
            'centro_comunitario',

          publico_objetivo:
            'Comunidad E2E',

          beneficiarios_atendidos:
            20,

          descripcion:
            'Organización temporal con dos Planes.',
        },
      }
    );

  expect(
    organizacionRespuesta.ok()
  ).toBe(true);

  const [organizacion] =
    (await organizacionRespuesta.json()) as {
      id: string;
    }[];

  expect(
    organizacion
  ).toBeTruthy();

  /* -------------------------------------------------------------- */
  /* Organización sin Planes                                        */
  /* -------------------------------------------------------------- */

  const organizacionSinPlanesNombre =
    `Zz Organización Sin Planes ${sufijo}`;

  const organizacionSinPlanesRespuesta =
    await request.post(
      `${SUPABASE_URL}/rest/v1/organizaciones`,
      {
        headers: {
          ...headers,
          Prefer: 'return=representation',
        },

        data: {
          nombre:
            organizacionSinPlanesNombre,

          representante:
            'Representante Sin Planes',

          telefono: {
            numero:
              '+56 9 3333 4444',
            tipo:
              'movil',
            titular:
              'organizacion',
          },

          correo: {
            posee: false,
          },

          redes_sociales: {
            posee: false,
          },

          pais_id:
            pais.id,

          region:
            'Metropolitana',

          comuna:
            'Santiago',

          direccion:
            'Calle E2E 200',

          tipo:
            'centro_comunitario',

          publico_objetivo:
            'Comunidad E2E',

          beneficiarios_atendidos:
            10,

          descripcion:
            'Organización temporal sin Planes.',
        },
      }
    );

  expect(
    organizacionSinPlanesRespuesta.ok()
  ).toBe(true);

  const [organizacionSinPlanes] =
    (await organizacionSinPlanesRespuesta.json()) as {
      id: string;
    }[];

  expect(
    organizacionSinPlanes
  ).toBeTruthy();

  /* -------------------------------------------------------------- */
  /* Dos Planes del mismo Programa                                  */
  /* -------------------------------------------------------------- */

  const planANombre =
    `Plan Alfa ${sufijo}`;

  const planBNombre =
    `Plan Beta ${sufijo}`;

  const crearPlan = async (
    nombre: string,
    fechaInicio: string,
    fechaTermino: string
  ) => {
    const respuesta =
      await request.post(
        `${SUPABASE_URL}/rest/v1/planes`,
        {
          headers: {
            ...headers,
            Prefer:
              'return=representation',
          },

          data: {
            organizacion_id:
              organizacion.id,

            programa_id:
              programa.id,

            pais_id:
              pais.id,

            nombre,

            situacion:
              'Situación generada por E2E.',

            objetivo_general:
              'Objetivo general E2E.',

            objetivos_especificos:
              'Objetivo específico E2E.',

            resultado_esperado:
              'Resultado esperado E2E.',

            responsable_id:
              responsable.id,

            fecha_inicio:
              fechaInicio,

            fecha_termino:
              fechaTermino,
          },
        }
      );

    expect(
      respuesta.ok()
    ).toBe(true);

    const [plan] =
      (await respuesta.json()) as {
        id: string;
      }[];

    expect(
      plan
    ).toBeTruthy();

    return plan.id;
  };

  const planAId =
    await crearPlan(
      planANombre,
      '2026-10-01',
      '2026-11-15'
    );

  const planBId =
    await crearPlan(
      planBNombre,
      '2026-10-05',
      '2026-12-20'
    );

  return {
    headers,

    paisId:
      pais.id,

    responsableId:
      responsable.id,

    programaId:
      programa.id,

    programaNombre,

    organizacionId:
      organizacion.id,

    organizacionNombre,

    organizacionSinPlanesId:
      organizacionSinPlanes.id,

    organizacionSinPlanesNombre,

    planAId,
    planANombre,

    planBId,
    planBNombre,
  };
}

/* ------------------------------------------------------------------ */
/* Limpieza                                                           */
/* ------------------------------------------------------------------ */

async function limpiarDatos(
  request: APIRequestContext,
  datos: DatosPrueba
) {
  const ahora =
    new Date().toISOString();

  const headers = {
    ...datos.headers,
    Prefer: 'return=minimal',
  };

  /*
   * RNF26:
   * no utilizamos DELETE físico sobre tablas de gestión.
   */

  const [
    planA,
    planB,
  ] = await Promise.all([
    request.patch(
      `${SUPABASE_URL}/rest/v1/planes?id=eq.${datos.planAId}`,
      {
        headers,

        data: {
          eliminado_en:
            ahora,
        },
      }
    ),

    request.patch(
      `${SUPABASE_URL}/rest/v1/planes?id=eq.${datos.planBId}`,
      {
        headers,

        data: {
          eliminado_en:
            ahora,
        },
      }
    ),
  ]);

  expect(
    planA.ok()
  ).toBe(true);

  expect(
    planB.ok()
  ).toBe(true);

  const [
    organizacion,
    organizacionSinPlanes,
  ] = await Promise.all([
    request.patch(
      `${SUPABASE_URL}/rest/v1/organizaciones?id=eq.${datos.organizacionId}`,
      {
        headers,

        data: {
          eliminado_en:
            ahora,
        },
      }
    ),

    request.patch(
      `${SUPABASE_URL}/rest/v1/organizaciones?id=eq.${datos.organizacionSinPlanesId}`,
      {
        headers,

        data: {
          eliminado_en:
            ahora,
        },
      }
    ),
  ]);

  expect(
    organizacion.ok()
  ).toBe(true);

  expect(
    organizacionSinPlanes.ok()
  ).toBe(true);

  const programa =
    await request.patch(
      `${SUPABASE_URL}/rest/v1/programas?id=eq.${datos.programaId}`,
      {
        headers,

        data: {
          eliminado_en:
            ahora,
        },
      }
    );

  expect(
    programa.ok()
  ).toBe(true);
}

/* ------------------------------------------------------------------ */
/* Tests                                                              */
/* ------------------------------------------------------------------ */

test.describe(
  'Organizaciones mediante Planes',
  () => {
    test.skip(
      process.env.E2E_AUTH !== '1',
      'Requiere Supabase local y datos semilla'
    );

    /* -------------------------------------------------------------- */
    /* Programa único + Planes individuales                           */
    /* -------------------------------------------------------------- */

    test(
      'muestra un Programa único aunque existan varios Planes y conserva cada Plan',
      async (
        {
          page,
          request,
        },
        testInfo
      ) => {
        const datos =
          await prepararDatos(
            request,
            testInfo.project.name
          );

        try {
          await iniciarSesion(page);

          /* ------------------------------------------------------ */
          /* Ficha principal                                       */
          /* ------------------------------------------------------ */

          await page.goto(
            `/app/organizaciones/${datos.organizacionId}`
          );

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  'Programas relacionados',
              }
            )
          ).toBeVisible();

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  datos.programaNombre,
              }
            )
          ).toHaveCount(1);

          await expect(
            page.getByRole(
              'link',
              {
                name:
                  new RegExp(
                    datos.planANombre
                  ),
              }
            )
          ).toHaveAttribute(
            'href',
            `/app/planes/${datos.planAId}`
          );

          await expect(
            page.getByRole(
              'link',
              {
                name:
                  new RegExp(
                    datos.planBNombre
                  ),
              }
            )
          ).toHaveAttribute(
            'href',
            `/app/planes/${datos.planBId}`
          );

          /* ------------------------------------------------------ */
          /* Página Programas                                      */
          /* ------------------------------------------------------ */

          await page.goto(
            `/app/organizaciones/${datos.organizacionId}/programas`
          );

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  datos.programaNombre,
              }
            )
          ).toHaveCount(1);

          await expect(
            page.getByText(
              '2 planes de intervención',
              {
                exact: true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByRole(
              'button',
              {
                name:
                  /Guardar vinculaciones/i,
              }
            )
          ).toHaveCount(0);

          await expect(
            page.getByText(
              'Líneas vinculadas',
              {
                exact: true,
              }
            )
          ).toHaveCount(0);

          /* ------------------------------------------------------ */
          /* Cada Plan conserva identidad y contexto                */
          /* ------------------------------------------------------ */

          await page
            .getByRole(
              'link',
              {
                name:
                  new RegExp(
                    datos.planANombre
                  ),
              }
            )
            .click();

          await expect(
            page
          ).toHaveURL(
            new RegExp(
              `/app/planes/${datos.planAId}$`
            )
          );

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  datos.planANombre,
              }
            )
          ).toBeVisible();

          await expect(
            page
              .getByRole('main')
              .getByRole('link', {
                name:
                  datos.organizacionNombre,
                exact: true,
              })
          ).toBeVisible();

          await expect(
            page
              .getByRole('main')
              .getByRole('definition')
              .filter({ hasText: datos.programaNombre })
          ).toBeVisible();

          /* ------------------------------------------------------ */
          /* Móvil                                                  */
          /* ------------------------------------------------------ */

          if (
            testInfo.project.name ===
            'mobile'
          ) {
            const enlaces =
              page.locator(
                'a.touch-target'
              );

            const alturas =
              await enlaces.evaluateAll(
                (elementos) =>
                  elementos
                    .filter(
                      (elemento) =>
                        (
                          elemento as HTMLElement
                        ).offsetParent !==
                        null
                    )
                    .map(
                      (elemento) =>
                        elemento
                          .getBoundingClientRect()
                          .height
                    )
              );

            expect(
              alturas.length
            ).toBeGreaterThan(0);

            expect(
              Math.min(
                ...alturas
              )
            ).toBeGreaterThanOrEqual(
              48
            );

            expect(
              await page.evaluate(
                () =>
                  document
                    .documentElement
                    .scrollWidth <=
                  window.innerWidth
              )
            ).toBe(true);
          }
        } finally {
          await limpiarDatos(
            request,
            datos
          );
        }
      }
    );

    /* -------------------------------------------------------------- */
    /* Organización sin Planes                                        */
    /* -------------------------------------------------------------- */

    test(
      'una Organización sin Planes no inventa Programas relacionados',
      async (
        {
          page,
          request,
        },
        testInfo
      ) => {
        const datos =
          await prepararDatos(
            request,
            testInfo.project.name
          );

        try {
          await iniciarSesion(page);

          await page.goto(
            `/app/organizaciones/${datos.organizacionSinPlanesId}`
          );

          await expect(
            page.getByText(
              'Esta Organización todavía no tiene Programas relacionados mediante Planes de Intervención.',
              {
                exact: true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              datos.programaNombre,
              {
                exact: true,
              }
            )
          ).toHaveCount(0);

          await page.goto(
            `/app/organizaciones/${datos.organizacionSinPlanesId}/programas`
          );

          await expect(
            page.getByText(
              'Esta Organización todavía no tiene Programas relacionados mediante Planes de Intervención.',
              {
                exact: true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              datos.programaNombre,
              {
                exact: true,
              }
            )
          ).toHaveCount(0);
        } finally {
          await limpiarDatos(
            request,
            datos
          );
        }
      }
    );

    /* -------------------------------------------------------------- */
    /* Filtro por Programa mediante Planes                            */
    /* -------------------------------------------------------------- */

    test(
      'filtra Organizaciones por Programa utilizando sus Planes',
      async (
        {
          page,
          request,
        },
        testInfo
      ) => {
        const datos =
          await prepararDatos(
            request,
            testInfo.project.name
          );

        try {
          await iniciarSesion(page);

          await page.goto(
            '/app/organizaciones'
          );

          const selector =
            page.getByLabel(
              'Programa'
            );

          await expect(
            selector
          ).toBeVisible();

          await selector.selectOption(
            datos.programaId
          );

          await page.getByRole('button', { name: 'Buscar', exact: true }).click();

          await expect(
            page
          ).toHaveURL(
            new RegExp(
              `programa=${datos.programaId}`
            )
          );

          /*
           * La página mantiene simultáneamente en el DOM
           * la vista escritorio y la vista móvil.
           *
           * Seleccionamos explícitamente el contenedor
           * correspondiente al proyecto Playwright.
           */
          const contenedorOrganizaciones =
            testInfo.project.name === 'mobile'
              ? page.locator(
                  '#lista-organizaciones-movil'
                )
              : page.locator(
                  '#tabla-organizaciones'
                );

          await expect(
            contenedorOrganizaciones
              .locator(
                `a[href="/app/organizaciones/${datos.organizacionId}"]`
              )
              .filter({
                hasText:
                  datos.organizacionNombre,
              })
              .first()
          ).toBeVisible();

          /*
           * La Organización sin Planes no debe aparecer
           * solamente porque comparta país.
           *
           * Se comprueba por href para evitar falsos
           * positivos por diferencias en el nombre
           * accesible entre escritorio y móvil.
           */
          await expect(
            contenedorOrganizaciones.locator(
              `a[href="/app/organizaciones/${datos.organizacionSinPlanesId}"]`
            )
          ).toHaveCount(0);
        } finally {
          await limpiarDatos(
            request,
            datos
          );
        }
      }
    );

    /* -------------------------------------------------------------- */
    /* Programa histórico                                             */
    /* -------------------------------------------------------------- */

    test(
      'conserva visibles un Programa cerrado y sus Planes históricos',
      async (
        {
          page,
          request,
        },
        testInfo
      ) => {
        const datos =
          await prepararDatos(
            request,
            testInfo.project.name
          );

        try {
          const cierrePrograma =
            await request.patch(
              `${SUPABASE_URL}/rest/v1/programas?id=eq.${datos.programaId}`,
              {
                headers: {
                  ...datos.headers,
                  Prefer:
                    'return=minimal',
                },

                data: {
                  estado:
                    'cerrado',
                },
              }
            );

          expect(
            cierrePrograma.ok()
          ).toBe(true);

          await iniciarSesion(page);

          await page.goto(
            `/app/organizaciones/${datos.organizacionId}/programas`
          );

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  datos.programaNombre,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              'Cerrado',
              {
                exact: true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              'Programa histórico. Sus Planes permanecen disponibles para consulta.',
              {
                exact: true,
              }
            )
          ).toBeVisible();

          await page
            .getByRole(
              'link',
              {
                name:
                  new RegExp(
                    datos.planANombre
                  ),
              }
            )
            .click();

          await expect(
            page.getByText(
              'Programa histórico. Este Plan permanece disponible para consulta.',
              {
                exact: true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  datos.planANombre,
              }
            )
          ).toBeVisible();
        } finally {
          await limpiarDatos(
            request,
            datos
          );
        }
      }
    );
  }
);
