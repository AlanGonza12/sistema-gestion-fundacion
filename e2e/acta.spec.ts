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
  process.env.PUBLIC_SUPABASE_ANON_KEY ??
  '';

const CLAVE = 'fge2026';

type Headers = {
  apikey: string;
  Authorization: string;
};

function fechaISO(
  desplazamientoDias = 0
): string {
  const fecha =
    new Date();

  fecha.setDate(
    fecha.getDate() +
      desplazamientoDias
  );

  const anio =
    fecha.getFullYear();

  const mes = String(
    fecha.getMonth() + 1
  ).padStart(2, '0');

  const dia = String(
    fecha.getDate()
  ).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

/**
 * Obtiene un JWT real del Coordinador para preparar
 * y limpiar los datos del E2E mediante REST.
 */
async function sesion(
  request: APIRequestContext
): Promise<Headers> {
  const respuesta =
    await request.post(
      `${SUPABASE_URL}/functions/v1/auth-login`,
      {
        data: {
          email:
            'coord.cl@fge.org',

          password:
            CLAVE,
        },
      }
    );

  expect(
    respuesta.ok()
  ).toBe(true);

  const datos =
    (await respuesta.json()) as {
      access_token: string;
    };

  return {
    apikey:
      SUPABASE_KEY,

    Authorization:
      `Bearer ${datos.access_token}`,
  };
}

async function iniciarSesion(
  page: Page
) {
  await page.goto(
    '/login'
  );

  await page
    .getByLabel(
      'Correo electrónico'
    )
    .fill(
      'coord.cl@fge.org'
    );

  await page
    .getByLabel(
      'Contraseña'
    )
    .fill(
      CLAVE
    );

  await page
    .getByRole(
      'button',
      {
        name:
          'Entrar',
      }
    )
    .click();

  await expect(
    page
  ).toHaveURL(
    /\/app$/
  );
  // La redirección puede resolver antes de cargar el router del dashboard.
  await page.waitForLoadState('load');
}

/**
 * Busca una Organización chilena del seed.
 *
 * El E2E crea su propio Plan para no depender
 * de datos generados por otros tests.
 */
async function obtenerOrganizacionChile(
  request: APIRequestContext,
  headers: Headers
): Promise<{
  id: string;
  nombre: string;
}> {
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

  const [
    pais,
  ] =
    (await paisRespuesta.json()) as {
      id: string;
    }[];

  expect(
    pais
  ).toBeTruthy();

  const organizacionRespuesta =
    await request.get(
      `${SUPABASE_URL}/rest/v1/organizaciones?select=id,nombre&pais_id=eq.${pais.id}&eliminado_en=is.null&order=nombre.asc&limit=1`,
      {
        headers,
      }
    );

  expect(
    organizacionRespuesta.ok()
  ).toBe(true);

  const [
    organizacion,
  ] =
    (await organizacionRespuesta.json()) as {
      id: string;
      nombre: string;
    }[];

  expect(
    organizacion
  ).toBeTruthy();

  return organizacion;
}

async function eliminarLogicamente(
  request: APIRequestContext,
  headers: Headers,
  tabla: string,
  filtro: string
) {
  const respuesta =
    await request.patch(
      `${SUPABASE_URL}/rest/v1/${tabla}?${filtro}`,
      {
        headers: {
          ...headers,

          Prefer:
            'return=minimal',
        },

        data: {
          eliminado_en:
            new Date()
              .toISOString(),
        },
      }
    );

  expect(
    respuesta.ok()
  ).toBe(true);
}

test.describe(
  'Actas y Compromisos — Fase 2',
  () => {
    test.skip(
      process.env
        .E2E_AUTH !==
        '1',

      'Requiere Supabase local y datos semilla'
    );

    test(
      'crea un Acta con Compromiso y comprueba su persistencia',
      async ({
        page,
        request,
      }, testInfo) => {
        // Este recorrido crea Plan, Acta y Compromiso y comprueba diez etapas.
        // El límite breve de una prueba aislada interrumpía incluso su limpieza.
        test.slow();

        const headers =
          await sesion(
            request
          );

        const organizacion =
          await obtenerOrganizacionChile(
            request,
            headers
          );

        /**
         * Los nombres son únicos porque Playwright
         * ejecuta Chromium y Mobile.
         */
        const identificador =
          `${testInfo.project.name}-${Date.now()}`;

        const nombrePlan =
          `Plan E2E Acta ${identificador}`;

        const objetivoActa =
          `Reunión E2E ${identificador}`;

        const descripcionCompromiso =
          `Entregar documentación E2E ${identificador}`;

        const asistenteExterno =
          `Asistente E2E ${identificador}`;

        let planId:
          | string
          | null = null;

        let actaId:
          | string
          | null = null;

        try {
          // -----------------------------------------------------------
          // 1. Login
          // -----------------------------------------------------------

          await iniciarSesion(
            page
          );

          // -----------------------------------------------------------
          // 2. Crear un Plan real para esta prueba
          // -----------------------------------------------------------

          await page.goto(
            `/app/planes/nuevo?organizacion=${organizacion.id}`
          );

          await expect(
            page.getByLabel(
              'Organización'
            )
          ).toHaveValue(
            organizacion.id
          );

          await page
            .getByLabel(
              'Programa vinculado'
            )
            .selectOption({
              label:
                'Programa de Formalización',
            });

          await page
            .getByLabel(
              'Nombre del Plan'
            )
            .fill(
              nombrePlan
            );

          await page
            .getByLabel(
              'Situación o necesidad que aborda'
            )
            .fill(
              'Situación creada para la prueba E2E de Actas.'
            );

          await page
            .getByLabel(
              'Objetivo general'
            )
            .fill(
              'Comprobar el registro integral de reuniones.'
            );

          await page
            .getByLabel(
              'Objetivos específicos'
            )
            .fill(
              'Registrar Acta y Compromiso mediante Playwright.'
            );

          await page
            .getByLabel(
              'Resultado esperado'
            )
            .fill(
              'Acta y Compromiso persistidos correctamente.'
            );

          await page
            .getByLabel(
              'Responsable'
            )
            .selectOption({
              label:
                'Coordinador Chile',
            });

          await page
            .getByLabel(
              'Fecha de inicio'
            )
            .fill(
              fechaISO()
            );

          await page
            .getByLabel(
              'Fecha de término'
            )
            .fill(
              fechaISO(
                60
              )
            );

          await page
            .getByRole(
              'button',
              {
                name:
                  'Crear Plan',
              }
            )
            .click();

          await expect(
            page
          ).toHaveURL(
            /\/app\/planes\/[0-9a-f-]+$/
          );

          planId =
            page
              .url()
              .split('/')
              .pop() ??
            null;

          expect(
            planId
          ).toBeTruthy();

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  nombrePlan,
              }
            )
          ).toBeVisible();

          // -----------------------------------------------------------
          // 3. Entrar a Nueva Acta DESDE el Plan
          // -----------------------------------------------------------

          await page
            .getByRole(
              'link',
              {
                name:
                  'Nueva Acta',
                exact:
                  true,
              }
            )
            .click();

          await expect(
            page
          ).toHaveURL(
            new RegExp(
              `/app/actas\\?plan=${planId}`
            )
          );

          await expect(
            page.getByLabel(
              'Plan',
              {
                exact:
                  true,
              }
            )
          ).toHaveValue(
            planId!
          );

          // -----------------------------------------------------------
          // 4. Completar el Acta
          // -----------------------------------------------------------
          
          await expect(
            page.getByTestId(
              'formulario-acta'
            )
          ).toHaveAttribute(
            'data-hidratado',
            'true'
          );
          
          await page
            .getByTestId(
              'asistentes-externos'
            )
            .fill(
              asistenteExterno
            );

          // RF41: el selector combina usuarios del sistema con externos.
          // Se elige a un usuario interno de otro pais, como ocurre en una
          // reunion con apoyo de otra coordinacion.
          await page
            .getByLabel('Usuarios del sistema')
            .fill('coord.ar');

          await page
            .getByRole('checkbox', { name: /Coordinador Argentina/ })
            .check();

          await expect(
            page.getByText('1 usuario seleccionado')
          ).toBeVisible();

          await page
            .getByTestId(
              'objetivo-acta'
            )
            .fill(
              objetivoActa
            );

          await page
            .getByTestId(
              'notas-acta'
            )
            .fill(
              'Notas generadas automáticamente por Playwright.'
            );

          // -----------------------------------------------------------
          // 5. Agregar Compromiso
          // -----------------------------------------------------------

          await page
            .getByTestId(
              'agregar-compromiso'
            )
            .click();

          await expect(
            page.getByTestId(
              'compromiso-formulario'
            )
          ).toHaveCount(
            1
          );

          await page
            .getByTestId(
              'compromiso-0-descripcion'
            )
            .fill(
              descripcionCompromiso
            );

          await page
            .getByTestId(
              'compromiso-0-responsable'
            )
            .fill(
              'Coordinador E2E'
            );

          await page
            .getByTestId(
              'compromiso-0-contacto'
            )
            .fill(
              'e2e@fge.test'
            );

          await page
            .getByTestId(
              'compromiso-0-fecha'
            )
            .fill(
              fechaISO(
                7
              )
            );

          // -----------------------------------------------------------
          // 6. Guardar
          // -----------------------------------------------------------

          await page
            .getByTestId(
              'guardar-acta'
            )
            .click();

          await expect(
            page
          ).toHaveURL(
            /\/app\/actas\?.*creada=[0-9a-f-]+/
          );

          const urlResultado =
            new URL(
              page.url()
            );

          actaId =
            urlResultado
              .searchParams
              .get(
                'creada'
              );

          expect(
            actaId
          ).toBeTruthy();

          await expect(
            page.getByText(
              'Acta guardada correctamente.'
            )
          ).toBeVisible();

          // -----------------------------------------------------------
          // 7. Historial
          // -----------------------------------------------------------

          // Tras el POST se entrega otra isla SSR. Su hidratación puede
          // cambiar la altura del formulario y mover el historial al pulsar.
          await expect(page.getByTestId('formulario-acta')).toHaveAttribute('data-hidratado', 'true');

          const itemActa =
            page
              .getByTestId(
                'acta-historial-item'
              )
              .filter({
                hasText:
                  objetivoActa,
              });

          await expect(
            itemActa
          ).toHaveCount(
            1
          );

          await expect(
            itemActa
          ).toContainText(
            objetivoActa
          );

          await itemActa
            .getByRole(
              'link',
              {
                name:
                  'Ver detalle',
              }
            )
            .click();

          // -----------------------------------------------------------
          // 8. Detalle: comprobar persistencia
          // -----------------------------------------------------------

          await expect(
            page
          ).toHaveURL(
            new RegExp(
              `/app/actas/${actaId}$`
            )
          );

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  objetivoActa,
                exact:
                  true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              asistenteExterno,
              {
                exact:
                  true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              descripcionCompromiso,
              {
                exact:
                  true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText('Coordinador Argentina', { exact: true })
          ).toBeVisible();

          // En la base quedan los dos tipos de asistente, cada uno con su
          // forma: el interno por perfil y el externo por nombre.
          // El Coordinador no lee perfiles ajenos: el id se obtiene con la
          // misma funcion que alimenta el selector (0030).
          const internosRespuesta = await request.post(
            `${SUPABASE_URL}/rest/v1/rpc/listar_usuarios_internos_acta`,
            { headers, data: {} }
          );
          expect(internosRespuesta.ok()).toBe(true);
          const internos = (await internosRespuesta.json()) as { id: string; correo: string }[];
          const idCoordinadorArgentina = internos.find((u) => u.correo === 'coord.ar@fge.org')?.id;
          expect(idCoordinadorArgentina).toBeTruthy();

          const asistentesRespuesta = await request.get(
            `${SUPABASE_URL}/rest/v1/acta_asistentes?acta_id=eq.${actaId}&select=perfil_id,nombre_externo`,
            { headers }
          );
          expect(asistentesRespuesta.ok()).toBe(true);
          const asistentesGuardados = (await asistentesRespuesta.json()) as {
            perfil_id: string | null;
            nombre_externo: string | null;
          }[];
          expect(asistentesGuardados).toHaveLength(2);
          expect(
            asistentesGuardados.find((a) => a.perfil_id !== null)?.perfil_id
          ).toBe(idCoordinadorArgentina);
          expect(
            asistentesGuardados.find((a) => a.perfil_id === null)?.nombre_externo
          ).toBe(asistenteExterno);

          /**
           * Recargamos para demostrar que no se trató
           * solamente del estado React de la pantalla.
           */
          await page.reload();

          await expect(
            page.getByText(
              descripcionCompromiso,
              {
                exact:
                  true,
              }
            )
          ).toBeVisible();

          // -----------------------------------------------------------
          // 9. Detalle del Compromiso y su origen
          // -----------------------------------------------------------

          const compromiso =
            page
              .locator('li')
              .filter({
                hasText:
                  descripcionCompromiso,
              });

          await compromiso
            .getByRole(
              'link',
              {
                name:
                  'Ver detalle',
              }
            )
            .click();

          await expect(
            page
          ).toHaveURL(
            /\/app\/compromisos\/[0-9a-f-]+$/
          );

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  descripcionCompromiso,
                exact:
                  true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByRole(
              'heading',
              {
                name:
                  'Origen',
              }
            )
          ).toBeVisible();

          await expect(
            page.getByRole(
              'link',
              {
                name:
                  new RegExp(
                    objetivoActa
                  ),
              }
            )
          ).toBeVisible();

          await expect(
            page.getByText(
              'Sin acción de origen',
              {
                exact:
                  true,
              }
            )
          ).toBeVisible();

          await expect(
            page.getByRole(
              'link',
              {
                name:
                  nombrePlan,
                exact:
                  true,
              }
            )
          ).toBeVisible();

          await page.getByRole('link', { name: new RegExp(objetivoActa) }).click();
          await expect(page).toHaveURL(/\/app\/actas\/[0-9a-f-]+#titulo-compromisos$/);
          await expect(page.getByRole('heading', { name: 'Compromisos', exact: true })).toBeInViewport();

          // -----------------------------------------------------------
          // 10. Desde la Organización (RF21): el Acta y el Compromiso
          //     se consultan sin entrar Plan por Plan.
          // -----------------------------------------------------------

          await page.goto(`/app/organizaciones/${organizacion.id}/actas`);
          await expect(page.getByText(objetivoActa)).toBeVisible();

          await page.goto(`/app/organizaciones/${organizacion.id}/compromisos`);
          await expect(page.getByText(descripcionCompromiso, { exact: true }).filter({ visible: true })).toBeVisible();
        } finally {
          /**
           * Limpieza de los registros principales creados
           * por esta ejecución.
           */
          if (
            actaId
          ) {
            await eliminarLogicamente(
              request,
              headers,
              'compromisos',
              `acta_id=eq.${actaId}`
            );

            await eliminarLogicamente(
              request,
              headers,
              'actas',
              `id=eq.${actaId}`
            );
          }

          if (
            planId
          ) {
            await eliminarLogicamente(
              request,
              headers,
              'planes',
              `id=eq.${planId}`
            );
          }
        }
      }
    );
  }
);
