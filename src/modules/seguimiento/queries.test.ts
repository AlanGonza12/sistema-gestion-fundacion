import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

import {
  ESTADOS_ACCION,
  ESTADOS_ACCION_TERMINALES,
  URGENCIA,
} from '@/lib/constants';

import {
  ErrorConsultaSeguimiento,
  listarAccionesProximas,
  listarAccionesVencidas,
  obtenerSeguimientoAcciones,
} from './queries';

type Client =
  SupabaseClient<Database>;

const INSTANTE_BASE =
  new Date(
    '2026-09-15T15:00:00Z'
  );

const IDS = {
  pais:
    '10000000-0000-4000-8000-000000000001',

  organizacion:
    '20000000-0000-4000-8000-000000000001',

  programa:
    '30000000-0000-4000-8000-000000000001',

  plan:
    '40000000-0000-4000-8000-000000000001',
} as const;

/* ------------------------------------------------------------------ */
/* Fixture de Acción                                                  */
/* ------------------------------------------------------------------ */

type ParametrosAccion = {
  id?: string;
  nombre?: string;

  fechaTermino?: string;

  estado?:
    (typeof ESTADOS_ACCION)[keyof typeof ESTADOS_ACCION];

  zonaHoraria?: string;

  paisId?: string;

  organizacionId?: string;
  organizacionNombre?: string;

  programaId?: string;
  programaNombre?: string;

  planId?: string;
  planNombre?: string;

  eliminada?: boolean;
  planEliminado?: boolean;
  organizacionEliminada?: boolean;
  programaEliminado?: boolean;

  sinPlan?: boolean;
  sinOrganizacion?: boolean;
  sinPrograma?: boolean;
  sinPais?: boolean;
};

function crearFilaAccion(
  parametros:
    ParametrosAccion = {}
) {
  const id =
    parametros.id ??
    crypto.randomUUID();

  const planId =
    parametros.planId ??
    IDS.plan;

  const organizacionId =
    parametros.organizacionId ??
    IDS.organizacion;

  const programaId =
    parametros.programaId ??
    IDS.programa;

  return {
    id,

    nombre:
      parametros.nombre ??
      `Acción ${id.slice(0, 8)}`,

    estado:
      parametros.estado ??
      ESTADOS_ACCION.EN_DESARROLLO,

    fecha_termino:
      parametros.fechaTermino ??
      '2026-09-20',

    pais_id:
      parametros.paisId ??
      IDS.pais,

    eliminado_en:
      parametros.eliminada
        ? '2026-09-01T12:00:00Z'
        : null,

    plan:
      parametros.sinPlan
        ? null
        : {
            id:
              planId,

            nombre:
              parametros.planNombre ??
              'Plan de prueba',

            eliminado_en:
              parametros.planEliminado
                ? '2026-09-01T12:00:00Z'
                : null,

            organizacion:
              parametros.sinOrganizacion
                ? null
                : {
                    id:
                      organizacionId,

                    nombre:
                      parametros.organizacionNombre ??
                      'Organización de prueba',

                    eliminado_en:
                      parametros.organizacionEliminada
                        ? '2026-09-01T12:00:00Z'
                        : null,
                  },

            programa:
              parametros.sinPrograma
                ? null
                : {
                    id:
                      programaId,

                    nombre:
                      parametros.programaNombre ??
                      'Programa de prueba',

                    eliminado_en:
                      parametros.programaEliminado
                        ? '2026-09-01T12:00:00Z'
                        : null,
                  },
          },

    pais:
      parametros.sinPais
        ? null
        : {
            id:
              parametros.paisId ??
              IDS.pais,

            zona_horaria:
              parametros.zonaHoraria ??
              'America/Santiago',
          },
  };
}

function crearIdAccion(
  numero: number
): string {
  return (
    `00000000-0000-4000-8000-${String(
      numero
    ).padStart(
      12,
      '0'
    )}`
  );
}

function crearFilasPaginadas(
  cantidad: number
) {
  return Array.from(
    {
      length:
        cantidad,
    },
    (
      _,
      indice
    ) =>
      crearFilaAccion({
        id:
          crearIdAccion(
            indice + 1
          ),

        /*
         * Mismo nombre y misma fecha deliberadamente.
         *
         * Así comprobamos que el ID sea el desempate
         * estable definitivo.
         */
        nombre:
          'Acción paginada',

        fechaTermino:
          '2026-09-20',
      })
  );
}

/* ------------------------------------------------------------------ */
/* Supabase falso paginado                                            */
/* ------------------------------------------------------------------ */

type RespuestaConsulta = {
  data:
    unknown[] | null;

  error:
    unknown | null;

  /**
   * Permite simular un error únicamente en una página determinada.
   *
   * Ejemplo:
   *
   * {
   *   '1000-1999': error
   * }
   */
  erroresPorRango?: Record<
    string,
    unknown
  >;
};

function crearSupabaseFalso(
  respuesta:
    RespuestaConsulta
) {
  const builder = {
    eq: vi.fn(),
    select:
      vi.fn(),

    is:
      vi.fn(),

    not:
      vi.fn(),

    order:
      vi.fn(),

    range:
      vi.fn(
        async (
          desde: number,
          hasta: number
        ) => {
          const clave =
            `${desde}-${hasta}`;

          const errorRango =
            respuesta
              .erroresPorRango?.[
                clave
              ];

          if (
            errorRango !==
            undefined
          ) {
            return {
              data:
                null,

              error:
                errorRango,
            };
          }

          if (
            respuesta.error
          ) {
            return {
              data:
                null,

              error:
                respuesta.error,
            };
          }

          const filas =
            respuesta.data ??
            [];

          return {
            /*
             * `.range()` de Supabase usa ambos extremos
             * de forma inclusiva.
             */
            data:
              filas.slice(
                desde,
                hasta + 1
              ),

            error:
              null,
          };
        }
      ),
  };

  builder.select.mockReturnValue(
    builder
  );
  builder.eq.mockReturnValue(builder);

  builder.is.mockReturnValue(
    builder
  );

  builder.not.mockReturnValue(
    builder
  );

  builder.order.mockReturnValue(
    builder
  );

  const from =
    vi.fn(
      () =>
        builder
    );

  const supabase = {
    from,
  } as unknown as Client;

  return {
    supabase,
    from,
    builder,
  };
}

/* ------------------------------------------------------------------ */
/* Limpieza                                                           */
/* ------------------------------------------------------------------ */

afterEach(() => {
  vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* Próximas a vencer                                                  */
/* ------------------------------------------------------------------ */

describe(
  'listarAccionesProximas',
  () => {
    it(
      'incluye las fronteras de 15, 6, 5 y 0 días y excluye 16 días',
      async () => {
        const filas = [
          crearFilaAccion({
            id:
              '00000000-0000-4000-8000-000000000016',

            nombre:
              'A 16 días',

            fechaTermino:
              '2026-10-01',
          }),

          crearFilaAccion({
            id:
              '00000000-0000-4000-8000-000000000015',

            nombre:
              'A 15 días',

            fechaTermino:
              '2026-09-30',
          }),

          crearFilaAccion({
            id:
              '00000000-0000-4000-8000-000000000006',

            nombre:
              'A 6 días',

            fechaTermino:
              '2026-09-21',
          }),

          crearFilaAccion({
            id:
              '00000000-0000-4000-8000-000000000005',

            nombre:
              'A 5 días',

            fechaTermino:
              '2026-09-20',
          }),

          crearFilaAccion({
            id:
              '00000000-0000-4000-8000-000000000000',

            nombre:
              'Vence hoy',

            fechaTermino:
              '2026-09-15',
          }),
        ];

        const {
          supabase,
        } =
          crearSupabaseFalso({
            data:
              filas,

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado.map(
            (accion) => ({
              nombre:
                accion.nombre,

              dias:
                accion.diasRestantes,

              urgencia:
                accion.nivelUrgencia,

              vencida:
                accion.vencida,
            })
          )
        ).toEqual([
          {
            nombre:
              'Vence hoy',

            dias:
              0,

            urgencia:
              URGENCIA.ROJO,

            vencida:
              false,
          },

          {
            nombre:
              'A 5 días',

            dias:
              5,

            urgencia:
              URGENCIA.ROJO,

            vencida:
              false,
          },

          {
            nombre:
              'A 6 días',

            dias:
              6,

            urgencia:
              URGENCIA.AMARILLO,

            vencida:
              false,
          },

          {
            nombre:
              'A 15 días',

            dias:
              15,

            urgencia:
              URGENCIA.AMARILLO,

            vencida:
              false,
          },
        ]);

        expect(
          resultado.some(
            (accion) =>
              accion.nombre ===
              'A 16 días'
          )
        ).toBe(
          false
        );
      }
    );

    it(
      'mantiene estado y urgencia como valores independientes',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                estado:
                  ESTADOS_ACCION.NO_INICIADA,

                fechaTermino:
                  '2026-09-20',
              }),
            ],

            error:
              null,
          });

        const [
          resultado,
        ] =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toMatchObject({
          estado:
            ESTADOS_ACCION.NO_INICIADA,

          nivelUrgencia:
            URGENCIA.ROJO,

          vencida:
            false,

          diasRestantes:
            5,
        });
      }
    );

    it(
      'no incluye Acciones cumplidas ni canceladas',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000101',

                estado:
                  ESTADOS_ACCION.CUMPLIDA,

                fechaTermino:
                  '2026-09-15',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000102',

                estado:
                  ESTADOS_ACCION.CANCELADA,

                fechaTermino:
                  '2026-09-15',
              }),
            ],

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toEqual(
          []
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Vencidas                                                           */
/* ------------------------------------------------------------------ */

describe(
  'listarAccionesVencidas',
  () => {
    it(
      'considera vencida una Acción desde el día posterior a su fecha y no el mismo día',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000201',

                nombre:
                  'Venció ayer',

                fechaTermino:
                  '2026-09-14',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000202',

                nombre:
                  'Vence hoy',

                fechaTermino:
                  '2026-09-15',
              }),
            ],

            error:
              null,
          });

        const resultado =
          await listarAccionesVencidas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toHaveLength(
          1
        );

        expect(
          resultado[0]
        ).toMatchObject({
          nombre:
            'Venció ayer',

          nivelUrgencia:
            URGENCIA.ROJO,

          vencida:
            true,

          diasRestantes:
            -1,
        });
      }
    );

    it(
      'una Acción vencida permanece destacada mientras no sea Cumplida ni Cancelada',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000211',

                nombre:
                  'Pendiente vencida',

                estado:
                  ESTADOS_ACCION.NO_INICIADA,

                fechaTermino:
                  '2026-09-10',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000212',

                nombre:
                  'En desarrollo vencida',

                estado:
                  ESTADOS_ACCION.EN_DESARROLLO,

                fechaTermino:
                  '2026-09-10',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000213',

                nombre:
                  'Cumplida',

                estado:
                  ESTADOS_ACCION.CUMPLIDA,

                fechaTermino:
                  '2026-09-10',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000214',

                nombre:
                  'Cancelada',

                estado:
                  ESTADOS_ACCION.CANCELADA,

                fechaTermino:
                  '2026-09-10',
              }),
            ],

            error:
              null,
          });

        const resultado =
          await listarAccionesVencidas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado.map(
            (accion) =>
              accion.nombre
          )
        ).toEqual([
          'En desarrollo vencida',
          'Pendiente vencida',
        ]);

        expect(
          resultado.every(
            (accion) =>
              accion.vencida &&
              accion.nivelUrgencia ===
                URGENCIA.ROJO
          )
        ).toBe(
          true
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Día local del país                                                 */
/* ------------------------------------------------------------------ */

describe(
  'fecha local por país',
  () => {
    it(
      'clasifica el mismo vencimiento según el calendario local de Chile, Argentina y Uruguay',
      async () => {
        /*
         * En este instante:
         *
         * Chile     → 15 de junio
         * Argentina → 16 de junio
         * Uruguay   → 16 de junio
         *
         * Para fecha_termino = 2026-06-15:
         *
         * Chile     → vence hoy
         * AR/UY     → vencida
         */
        const instante =
          new Date(
            '2026-06-16T03:30:00Z'
          );

        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000301',

                nombre:
                  'Chile',

                fechaTermino:
                  '2026-06-15',

                paisId:
                  '10000000-0000-4000-8000-000000000001',

                zonaHoraria:
                  'America/Santiago',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000302',

                nombre:
                  'Argentina',

                fechaTermino:
                  '2026-06-15',

                paisId:
                  '10000000-0000-4000-8000-000000000002',

                zonaHoraria:
                  'America/Argentina/Buenos_Aires',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000303',

                nombre:
                  'Uruguay',

                fechaTermino:
                  '2026-06-15',

                paisId:
                  '10000000-0000-4000-8000-000000000003',

                zonaHoraria:
                  'America/Montevideo',
              }),
            ],

            error:
              null,
          });

        const resultado =
          await obtenerSeguimientoAcciones(
            supabase,
            instante
          );

        expect(
          resultado.proximas.map(
            (accion) =>
              accion.nombre
          )
        ).toEqual([
          'Chile',
        ]);

        expect(
          resultado.proximas[0]
        ).toMatchObject({
          diasRestantes:
            0,

          vencida:
            false,
        });

        expect(
          resultado.vencidas.map(
            (accion) =>
              accion.nombre
          )
        ).toEqual([
          'Argentina',
          'Uruguay',
        ]);

        expect(
          resultado.vencidas.every(
            (accion) =>
              accion.diasRestantes ===
                -1 &&
              accion.vencida
          )
        ).toBe(
          true
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Contexto                                                           */
/* ------------------------------------------------------------------ */

describe(
  'contexto de intervención',
  () => {
    it(
      'conserva correctamente Acción, Plan, Organización y Programa',
      async () => {
        const accionId =
          '00000000-0000-4000-8000-000000000401';

        const planId =
          '40000000-0000-4000-8000-000000000401';

        const organizacionId =
          '20000000-0000-4000-8000-000000000401';

        const programaId =
          '30000000-0000-4000-8000-000000000401';

        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  accionId,

                nombre:
                  'Acción contexto',

                fechaTermino:
                  '2026-09-20',

                planId,

                planNombre:
                  'Plan Contexto',

                organizacionId,

                organizacionNombre:
                  'Organización Contexto',

                programaId,

                programaNombre:
                  'Programa Contexto',
              }),
            ],

            error:
              null,
          });

        const {
          proximas,
        } =
          await obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          );

        expect(
          proximas
        ).toHaveLength(
          1
        );

        expect(
          proximas[0]
        ).toMatchObject({
          id:
            accionId,

          nombre:
            'Acción contexto',

          planId,

          planNombre:
            'Plan Contexto',

          organizacionId,

          organizacionNombre:
            'Organización Contexto',

          programaId,

          programaNombre:
            'Programa Contexto',

          hrefDetalle:
            `/app/planes/${planId}/acciones/${accionId}`,
        });
      }
    );

    it(
      'no presenta datos inventados cuando falta contexto requerido',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000411',

                sinPlan:
                  true,
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000412',

                sinOrganizacion:
                  true,
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000413',

                sinPrograma:
                  true,
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000414',

                sinPais:
                  true,
              }),
            ],

            error:
              null,
          });

        const resultado =
          await obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toEqual({
          proximas: [],
          vencidas: [],
        });
      }
    );

    it(
      'descarta relaciones eliminadas lógicamente',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000421',

                eliminada:
                  true,
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000422',

                planEliminado:
                  true,
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000423',

                organizacionEliminada:
                  true,
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000424',

                programaEliminado:
                  true,
              }),
            ],

            error:
              null,
          });

        const resultado =
          await obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toEqual({
          proximas: [],
          vencidas: [],
        });
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Duplicados                                                         */
/* ------------------------------------------------------------------ */

describe(
  'ausencia de duplicados',
  () => {
    it(
      'devuelve una sola Acción aunque la consulta contenga accidentalmente filas repetidas',
      async () => {
        const fila =
          crearFilaAccion({
            id:
              '00000000-0000-4000-8000-000000000501',

            nombre:
              'Acción única',

            fechaTermino:
              '2026-09-20',
          });

        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [
              fila,
              {
                ...fila,
              },
            ],

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toHaveLength(
          1
        );

        expect(
          resultado[0]
            ?.nombre
        ).toBe(
          'Acción única'
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Resultado vacío                                                    */
/* ------------------------------------------------------------------ */

describe(
  'lista vacía',
  () => {
    it(
      'diferencia una consulta válida sin resultados de un error',
      async () => {
        const {
          supabase,
        } =
          crearSupabaseFalso({
            data: [],

            error:
              null,
          });

        await expect(
          obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          )
        ).resolves.toEqual({
          proximas: [],
          vencidas: [],
        });
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Error de consulta                                                  */
/* ------------------------------------------------------------------ */

describe(
  'errores de consulta',
  () => {
    it(
      'propaga un ErrorConsultaSeguimiento y no lo confunde con una lista vacía',
      async () => {
        const errorBase = {
          message:
            'permission denied',

          code:
            '42501',
        };

        const {
          supabase,
        } =
          crearSupabaseFalso({
            data:
              null,

            error:
              errorBase,
          });

        vi.spyOn(
          console,
          'error'
        ).mockImplementation(
          () => {}
        );

        const promesa =
          obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          );

        await expect(
          promesa
        ).rejects.toBeInstanceOf(
          ErrorConsultaSeguimiento
        );

        await expect(
          promesa
        ).rejects.toMatchObject({
          codigo:
            'CONSULTA_SEGUIMIENTO_FALLIDA',

          causa:
            errorBase,
        });
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Contrato Supabase / RLS                                            */
/* ------------------------------------------------------------------ */

describe(
  'contrato de consulta con Supabase',
  () => {
    it(
      'consulta acciones mediante el cliente de sesión, con filtros y orden estable',
      async () => {
        const {
          supabase,
          from,
          builder,
        } =
          crearSupabaseFalso({
            data: [],

            error:
              null,
          });

        await obtenerSeguimientoAcciones(
          supabase,
          INSTANTE_BASE
        );

        expect(
          from
        ).toHaveBeenCalledOnce();

        expect(
          from
        ).toHaveBeenCalledWith(
          'acciones'
        );

        expect(
          builder.select
        ).toHaveBeenCalledOnce();

        expect(
          builder.is
        ).toHaveBeenCalledWith(
          'eliminado_en',
          null
        );

        expect(
          builder.not
        ).toHaveBeenCalledWith(
          'estado',
          'in',
          `(${ESTADOS_ACCION_TERMINALES.join(
            ','
          )})`
        );

        expect(
          builder.order
        ).toHaveBeenNthCalledWith(
          1,
          'fecha_termino',
          {
            ascending:
              true,
          }
        );

        expect(
          builder.order
        ).toHaveBeenNthCalledWith(
          2,
          'nombre',
          {
            ascending:
              true,
          }
        );

        expect(
          builder.order
        ).toHaveBeenNthCalledWith(
          3,
          'id',
          {
            ascending:
              true,
          }
        );

        expect(
          builder.range
        ).toHaveBeenCalledOnce();

        expect(
          builder.range
        ).toHaveBeenCalledWith(
          0,
          999
        );
      }
    );

    it(
      'obtenerSeguimientoAcciones usa una sola página para un conjunto pequeño y genera ambas listas',
      async () => {
        const {
          supabase,
          from,
          builder,
        } =
          crearSupabaseFalso({
            data: [
              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000601',

                fechaTermino:
                  '2026-09-20',
              }),

              crearFilaAccion({
                id:
                  '00000000-0000-4000-8000-000000000602',

                fechaTermino:
                  '2026-09-14',
              }),
            ],

            error:
              null,
          });

        const resultado =
          await obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          );

        expect(
          from
        ).toHaveBeenCalledTimes(
          1
        );

        expect(
          builder.range
        ).toHaveBeenCalledTimes(
          1
        );

        expect(
          resultado.proximas
        ).toHaveLength(
          1
        );

        expect(
          resultado.vencidas
        ).toHaveLength(
          1
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Paginación > max_rows                                              */
/* ------------------------------------------------------------------ */

describe(
  'paginación de Acciones',
  () => {
    it(
      'consulta una página adicional cuando existen exactamente 1000 registros',
      async () => {
        const filas =
          crearFilasPaginadas(
            1000
          );

        const {
          supabase,
          from,
          builder,
        } =
          crearSupabaseFalso({
            data:
              filas,

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toHaveLength(
          1000
        );

        /*
         * Una primera página llena no permite saber si existen
         * más resultados, por lo que se solicita una segunda.
         */
        expect(
          from
        ).toHaveBeenCalledTimes(
          2
        );

        expect(
          builder.range
        ).toHaveBeenNthCalledWith(
          1,
          0,
          999
        );

        expect(
          builder.range
        ).toHaveBeenNthCalledWith(
          2,
          1000,
          1999
        );
      }
    );

    it(
      'recupera correctamente 1001 registros sin omitir la segunda página',
      async () => {
        const filas =
          crearFilasPaginadas(
            1001
          );

        const {
          supabase,
          builder,
        } =
          crearSupabaseFalso({
            data:
              filas,

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado
        ).toHaveLength(
          1001
        );

        expect(
          builder.range
        ).toHaveBeenCalledTimes(
          2
        );

        expect(
          resultado[1000]
            ?.id
        ).toBe(
          crearIdAccion(
            1001
          )
        );
      }
    );

    it(
      'recupera 2100 registros mediante tres páginas sin omisiones ni duplicados',
      async () => {
        const filas =
          crearFilasPaginadas(
            2100
          );

        const {
          supabase,
          from,
          builder,
        } =
          crearSupabaseFalso({
            data:
              filas,

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        const idsResultado =
          resultado.map(
            (accion) =>
              accion.id
          );

        const idsEsperados =
          filas.map(
            (fila) =>
              fila.id
          );

        expect(
          resultado
        ).toHaveLength(
          2100
        );

        expect(
          new Set(
            idsResultado
          ).size
        ).toBe(
          2100
        );

        expect(
          idsResultado
        ).toEqual(
          idsEsperados
        );

        expect(
          from
        ).toHaveBeenCalledTimes(
          3
        );

        expect(
          builder.range
        ).toHaveBeenNthCalledWith(
          1,
          0,
          999
        );

        expect(
          builder.range
        ).toHaveBeenNthCalledWith(
          2,
          1000,
          1999
        );

        expect(
          builder.range
        ).toHaveBeenNthCalledWith(
          3,
          2000,
          2999
        );
      }
    );

    it(
      'mantiene orden determinista por ID cuando fecha y nombre son iguales',
      async () => {
        const fila3 =
          crearFilaAccion({
            id:
              crearIdAccion(
                3
              ),

            nombre:
              'Mismo nombre',

            fechaTermino:
              '2026-09-20',
          });

        const fila1 =
          crearFilaAccion({
            id:
              crearIdAccion(
                1
              ),

            nombre:
              'Mismo nombre',

            fechaTermino:
              '2026-09-20',
          });

        const fila2 =
          crearFilaAccion({
            id:
              crearIdAccion(
                2
              ),

            nombre:
              'Mismo nombre',

            fechaTermino:
              '2026-09-20',
          });

        const {
          supabase,
        } =
          crearSupabaseFalso({
            /*
             * El mock entrega deliberadamente los datos
             * fuera de orden.
             */
            data: [
              fila3,
              fila1,
              fila2,
            ],

            error:
              null,
          });

        const resultado =
          await listarAccionesProximas(
            supabase,
            INSTANTE_BASE
          );

        expect(
          resultado.map(
            (accion) =>
              accion.id
          )
        ).toEqual([
          crearIdAccion(
            1
          ),
          crearIdAccion(
            2
          ),
          crearIdAccion(
            3
          ),
        ]);
      }
    );

    it(
      'propaga el error si falla una página intermedia y no entrega datos parciales',
      async () => {
        const filas =
          crearFilasPaginadas(
            2100
          );

        const errorSegundaPagina = {
          message:
            'fallo simulado en segunda página',

          code:
            '42501',
        };

        const {
          supabase,
          builder,
        } =
          crearSupabaseFalso({
            data:
              filas,

            error:
              null,

            erroresPorRango: {
              '1000-1999':
                errorSegundaPagina,
            },
          });

        vi.spyOn(
          console,
          'error'
        ).mockImplementation(
          () => {}
        );

        await expect(
          obtenerSeguimientoAcciones(
            supabase,
            INSTANTE_BASE
          )
        ).rejects.toMatchObject({
          codigo:
            'CONSULTA_SEGUIMIENTO_FALLIDA',

          causa:
            errorSegundaPagina,
        });

        /*
         * Nunca debe intentar la tercera página después
         * de haber fallado la segunda.
         */
        expect(
          builder.range
        ).toHaveBeenCalledTimes(
          2
        );

        expect(
          builder.range
        ).not.toHaveBeenCalledWith(
          2000,
          2999
        );
      }
    );
  }
);

it('filtra el país en SQL antes de paginar el Dashboard, conservando la consulta multipaís por defecto', async () => {
  const { supabase, builder } = crearSupabaseFalso({ data: [], error: null });
  await obtenerSeguimientoAcciones(supabase, INSTANTE_BASE, IDS.pais);
  expect(builder.eq).toHaveBeenCalledWith('pais_id', IDS.pais);
  builder.eq.mockClear();
  await obtenerSeguimientoAcciones(supabase, INSTANTE_BASE);
  expect(builder.eq).not.toHaveBeenCalled();
});
