import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

import type {
  FilaAccionReporte,
  FilaCompromisoReporte,
  FilaDonacionReporte,
  FilaIndicadorReporte,
  FilaPlanReporte,
} from './queries';

import {
  consultarDatosParaReporte,
} from './queries';

type Client =
  SupabaseClient<Database>;

const FILTROS_BASE = {
  fechaInicio:
    '2026-01-01',

  fechaTermino:
    '2026-12-31',
} as const;

const IDS = {
  pais:
    '10000000-0000-4000-8000-000000000001',

  organizacion:
    '20000000-0000-4000-8000-000000000001',

  programa:
    '30000000-0000-4000-8000-000000000001',
} as const;

/* ------------------------------------------------------------------ */
/* Fixtures                                                           */
/* ------------------------------------------------------------------ */

function crearId(
  prefijo: number,
  numero: number
): string {
  return `${String(
    prefijo
  ).padStart(
    8,
    '0'
  )}-0000-4000-8000-${String(
    numero
  ).padStart(
    12,
    '0'
  )}`;
}

function crearPlan(
  numero: number
): FilaPlanReporte {
  return {
    id:
      crearId(
        40,
        numero
      ),

    nombre:
      `Plan ${numero}`,

    pais_id:
      IDS.pais,

    fecha_inicio:
      '2026-01-01',

    fecha_termino:
      '2026-12-31',

    organizacion: {
      id:
        IDS.organizacion,

      nombre:
        'Organización prueba',

      estado:
        'activa',

      tipo:
        'centro_comunitario',

      region:
        'Metropolitana',

      comuna:
        'Santiago',

      beneficiarios_atendidos:
        100,

      eliminado_en:
        null,
    },

    programa: {
      id:
        IDS.programa,

      nombre:
        'Programa prueba',

      estado:
        'activo',
    },

    acciones:
      [],
  };
}

function crearAccion(
  numero: number,
  planId: string
): FilaAccionReporte {
  return {
    id:
      crearId(
        50,
        numero
      ),

    nombre:
      `Acción ${numero}`,

    estado:
      'en_desarrollo',

    fecha_inicio:
      '2026-01-01',

    fecha_termino:
      '2026-12-31',

    motivo_cancelacion:
      null,

    plan_id:
      planId,

    linea_accion_id:
      null,

    plan: {
      id:
        planId,

      nombre:
        'Plan prueba',

      organizacion_id:
        IDS.organizacion,

      programa_id:
        IDS.programa,
    },

    linea:
      null,
  };
}

function crearCompromiso(
  numero: number,
  planId: string
): FilaCompromisoReporte {
  return {
    id:
      crearId(
        60,
        numero
      ),

    descripcion:
      `Compromiso ${numero}`,

    responsable:
      'Responsable prueba',

    fecha_limite:
      '2026-12-31',

    estado:
      'pendiente',

    acta_id:
      crearId(
        61,
        numero
      ),

    acta: {
      id:
        crearId(
          61,
          numero
        ),

      fecha:
        '2026-06-01',

      plan_id:
        planId,

      eliminado_en:
        null,
    },
  };
}

function crearDonacion(
  numero: number
): FilaDonacionReporte {
  return {
    id:
      crearId(
        70,
        numero
      ),

    donante:
      `Donante ${numero}`,

    tipo:
      'dinero',

    estado:
      'recibida',

    fecha:
      '2026-06-01',

    descripcion:
      `Donación ${numero}`,

    cantidad:
      1,

    unidad:
      'unidad',

    valor_estimado:
      1000,

    moneda:
      'CLP',

    organizacion_id:
      IDS.organizacion,

    programa_id:
      IDS.programa,

    pais_id:
      IDS.pais,
  };
}

function crearIndicador(
  numero: number,
  accionId: string
): FilaIndicadorReporte {
  return {
    accion_id:
      accionId,

    indicador_id:
      `indicador-${String(
        numero
      ).padStart(
        6,
        '0'
      )}`,

    meta:
      100,

    resultado:
      80,

    resultado_en:
      '2026-06-30',

    indicador: {
      id:
        `indicador-${String(
          numero
        ).padStart(
          6,
          '0'
        )}`,

      nombre:
        `Indicador ${numero}`,

      unidad:
        'personas',
    },

    accion: {
      id:
        accionId,

      plan_id:
        crearId(
          40,
          1
        ),

      pais_id:
        IDS.pais,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Supabase falso                                                     */
/* ------------------------------------------------------------------ */

type TablaFalsa =
  | 'planes'
  | 'donaciones'
  | 'acciones'
  | 'compromisos'
  | 'accion_indicador';

type DatosFalsos = {
  planes?: unknown[];
  donaciones?: unknown[];
  acciones?: unknown[];
  compromisos?: unknown[];
  accion_indicador?: unknown[];
};

type ErrorPorPagina = {
  tabla: TablaFalsa;
  desde: number;
  hasta: number;
  error: {
    message: string;
  };
};

type FiltroIn = {
  columna: string;
  valores: readonly unknown[];
};

type FiltroEq = {
  columna: string;
  valor: unknown;
};

type FiltroValor = {
  columna: string;
  valor: unknown;
};

type OrdenConsulta = {
  columna: string;
  ascending: boolean;
};

type RegistroConsulta = {
  tabla: TablaFalsa;

  filtrosIn:
    FiltroIn[];

  filtrosEq:
    FiltroEq[];

  filtrosIs:
    FiltroValor[];

  filtrosGte:
    FiltroValor[];

  filtrosLte:
    FiltroValor[];

  ordenes:
    OrdenConsulta[];

  rangos:
    Array<{
      desde: number;
      hasta: number;
    }>;
};

function obtenerValor(
  fila: unknown,
  ruta: string
): unknown {
  if (
    typeof fila !==
      'object' ||
    fila === null
  ) {
    return undefined;
  }

  const partes =
    ruta.split('.');

  let actual:
    unknown =
      fila;

  for (
    const parte of partes
  ) {
    if (
      typeof actual !==
        'object' ||
      actual === null
    ) {
      return undefined;
    }

    actual =
      (
        actual as
          Record<
            string,
            unknown
          >
      )[parte];
  }

  return actual;
}

function aplicarFiltros(
  filas: unknown[],
  consulta:
    RegistroConsulta
): unknown[] {
  let resultado =
    [...filas];

  for (
    const filtro of
    consulta.filtrosIs
  ) {
    /*
     * Algunos fixtures no poseen eliminado_en porque
     * el tipo devuelto por el SELECT no lo expone.
     * En ese caso el mock no elimina la fila.
     */
    resultado =
      resultado.filter(
        (fila) => {
          const valor =
            obtenerValor(
              fila,
              filtro.columna
            );

          return (
            valor === undefined ||
            valor ===
              filtro.valor
          );
        }
      );
  }

  for (
    const filtro of
    consulta.filtrosEq
  ) {
    resultado =
      resultado.filter(
        (fila) =>
          obtenerValor(
            fila,
            filtro.columna
          ) === filtro.valor
      );
  }

  for (
    const filtro of
    consulta.filtrosIn
  ) {
    resultado =
      resultado.filter(
        (fila) =>
          filtro.valores.includes(
            obtenerValor(
              fila,
              filtro.columna
            )
          )
      );
  }

  for (
    const filtro of
    consulta.filtrosGte
  ) {
    resultado =
      resultado.filter(
        (fila) => {
          const valor =
            obtenerValor(
              fila,
              filtro.columna
            );

          return (
            typeof valor !==
              'string' ||
            typeof filtro.valor !==
              'string' ||
            valor >=
              filtro.valor
          );
        }
      );
  }

  for (
    const filtro of
    consulta.filtrosLte
  ) {
    resultado =
      resultado.filter(
        (fila) => {
          const valor =
            obtenerValor(
              fila,
              filtro.columna
            );

          return (
            typeof valor !==
              'string' ||
            typeof filtro.valor !==
              'string' ||
            valor <=
              filtro.valor
          );
        }
      );
  }

  resultado.sort(
    (
      a,
      b
    ) => {
      for (
        const orden of
        consulta.ordenes
      ) {
        const valorA =
          String(
            obtenerValor(
              a,
              orden.columna
            ) ??
            ''
          );

        const valorB =
          String(
            obtenerValor(
              b,
              orden.columna
            ) ??
            ''
          );

        const comparacion =
          valorA.localeCompare(
            valorB
          );

        if (
          comparacion !== 0
        ) {
          return (
            orden.ascending
              ? comparacion
              : -comparacion
          );
        }
      }

      return 0;
    }
  );

  return resultado;
}

function crearSupabaseFalso(
  datos:
    DatosFalsos,
  errores:
    ErrorPorPagina[] = []
) {
  const consultas:
    RegistroConsulta[] =
      [];

  const from =
    vi.fn(
      (
        tabla:
          TablaFalsa
      ) => {
        const registro:
          RegistroConsulta = {
            tabla,

            filtrosIn:
              [],

            filtrosEq:
              [],

            filtrosIs:
              [],

            filtrosGte:
              [],

            filtrosLte:
              [],

            ordenes:
              [],

            rangos:
              [],
          };

        consultas.push(
          registro
        );

        const builder = {
          select:
            vi.fn(
              () =>
                builder
            ),

          is:
            vi.fn(
              (
                columna:
                  string,
                valor:
                  unknown
              ) => {
                registro
                  .filtrosIs
                  .push({
                    columna,
                    valor,
                  });

                return builder;
              }
            ),

          eq:
            vi.fn(
              (
                columna:
                  string,
                valor:
                  unknown
              ) => {
                registro
                  .filtrosEq
                  .push({
                    columna,
                    valor,
                  });

                return builder;
              }
            ),

          in:
            vi.fn(
              (
                columna:
                  string,
                valores:
                  readonly unknown[]
              ) => {
                registro
                  .filtrosIn
                  .push({
                    columna,
                    valores,
                  });

                return builder;
              }
            ),

          gte:
            vi.fn(
              (
                columna:
                  string,
                valor:
                  unknown
              ) => {
                registro
                  .filtrosGte
                  .push({
                    columna,
                    valor,
                  });

                return builder;
              }
            ),

          lte:
            vi.fn(
              (
                columna:
                  string,
                valor:
                  unknown
              ) => {
                registro
                  .filtrosLte
                  .push({
                    columna,
                    valor,
                  });

                return builder;
              }
            ),

          order:
            vi.fn(
              (
                columna:
                  string,
                opciones?: {
                  ascending?: boolean;
                }
              ) => {
                registro
                  .ordenes
                  .push({
                    columna,

                    ascending:
                      opciones
                        ?.ascending ??
                      true,
                  });

                return builder;
              }
            ),

          range:
            vi.fn(
              async (
                desde:
                  number,
                hasta:
                  number
              ) => {
                registro
                  .rangos
                  .push({
                    desde,
                    hasta,
                  });

                const error =
                  errores.find(
                    (
                      candidato
                    ) =>
                      candidato.tabla ===
                        tabla &&
                      candidato.desde ===
                        desde &&
                      candidato.hasta ===
                        hasta
                  );

                if (
                  error
                ) {
                  return {
                    data:
                      null,

                    error:
                      error.error,
                  };
                }

                const filas =
                  aplicarFiltros(
                    datos[
                      tabla
                    ] ??
                      [],
                    registro
                  );

                return {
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

        return builder;
      }
    );

  const supabase = {
    from,
  } as unknown as Client;

  return {
    supabase,
    from,
    consultas,
  };
}

/* ------------------------------------------------------------------ */
/* Helper consultas                                                   */
/* ------------------------------------------------------------------ */

function consultasDe(
  consultas:
    RegistroConsulta[],
  tabla:
    TablaFalsa
) {
  return consultas.filter(
    (consulta) =>
      consulta.tabla ===
      tabla
  );
}

/* ------------------------------------------------------------------ */
/* Flujo básico                                                       */
/* ------------------------------------------------------------------ */

describe(
  'consultarDatosParaReporte',
  () => {
    it(
      'recupera Planes, Acciones, Compromisos, Donaciones e Indicadores',
      async () => {
        const plan =
          crearPlan(
            1
          );

        const accion =
          crearAccion(
            1,
            plan.id
          );

        const compromiso =
          crearCompromiso(
            1,
            plan.id
          );

        const donacion =
          crearDonacion(
            1
          );

        const indicador =
          crearIndicador(
            1,
            accion.id
          );

        const {
          supabase,
        } =
          crearSupabaseFalso({
            planes: [
              plan,
            ],

            acciones: [
              accion,
            ],

            compromisos: [
              compromiso,
            ],

            donaciones: [
              donacion,
            ],

            accion_indicador: [
              indicador,
            ],
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        expect(
          resultado.planes.map(
            (fila) =>
              fila.id
          )
        ).toEqual([
          plan.id,
        ]);

        expect(
          resultado.acciones.map(
            (fila) =>
              fila.id
          )
        ).toEqual([
          accion.id,
        ]);

        expect(
          resultado.compromisos.map(
            (fila) =>
              fila.id
          )
        ).toEqual([
          compromiso.id,
        ]);

        expect(
          resultado.donaciones.map(
            (fila) =>
              fila.id
          )
        ).toEqual([
          donacion.id,
        ]);

        expect(
          resultado.indicadores
        ).toHaveLength(
          1
        );

        expect(
          resultado.indicadores[0]
            ?.accion_id
        ).toBe(
          accion.id
        );
      }
    );

    it(
      'mantiene el uso del cliente recibido y no utiliza service role',
      async () => {
        const {
          supabase,
          from,
        } =
          crearSupabaseFalso({
            planes:
              [],

            donaciones:
              [],
          });

        await consultarDatosParaReporte(
          supabase,
          FILTROS_BASE
        );

        expect(
          from
        ).toHaveBeenCalled();

        expect(
          from
        ).toHaveBeenCalledWith(
          'planes'
        );

        expect(
          from
        ).toHaveBeenCalledWith(
          'donaciones'
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Paginación                                                         */
/* ------------------------------------------------------------------ */

describe(
  'paginación de Reportes',
  () => {
    it(
      'recupera 1001 Planes sin truncar el resultado',
      async () => {
        const planes =
          Array.from(
            {
              length:
                1001,
            },
            (
              _,
              indice
            ) =>
              crearPlan(
                indice +
                  1
              )
          );

        const {
          supabase,
          consultas,
        } =
          crearSupabaseFalso({
            planes,

            donaciones:
              [],
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        expect(
          resultado.planes
        ).toHaveLength(
          1001
        );

        expect(
          new Set(
            resultado.planes.map(
              (plan) =>
                plan.id
            )
          ).size
        ).toBe(
          1001
        );

        const consultasPlanes =
          consultasDe(
            consultas,
            'planes'
          );

        expect(
          consultasPlanes
        ).toHaveLength(
          2
        );

        expect(
          consultasPlanes[0]
            ?.rangos
        ).toEqual([
          {
            desde:
              0,

            hasta:
              999,
          },
        ]);

        expect(
          consultasPlanes[1]
            ?.rangos
        ).toEqual([
          {
            desde:
              1000,

            hasta:
              1999,
          },
        ]);
      }
    );

    it(
      'recupera 2100 Acciones mediante tres páginas sin omisiones ni duplicados',
      async () => {
        const plan =
          crearPlan(
            1
          );

        const acciones =
          Array.from(
            {
              length:
                2100,
            },
            (
              _,
              indice
            ) =>
              crearAccion(
                indice +
                  1,
                plan.id
              )
          );

        const {
          supabase,
          consultas,
        } =
          crearSupabaseFalso({
            planes: [
              plan,
            ],

            donaciones:
              [],

            acciones,

            compromisos:
              [],

            accion_indicador:
              [],
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        const ids =
          resultado.acciones.map(
            (accion) =>
              accion.id
          );

        expect(
          resultado.acciones
        ).toHaveLength(
          2100
        );

        expect(
          new Set(
            ids
          ).size
        ).toBe(
          2100
        );

        expect(
          ids[0]
        ).toBe(
          crearId(
            50,
            1
          )
        );

        expect(
          ids[2099]
        ).toBe(
          crearId(
            50,
            2100
          )
        );

        const consultasAcciones =
          consultasDe(
            consultas,
            'acciones'
          );

        expect(
          consultasAcciones
        ).toHaveLength(
          3
        );

        expect(
          consultasAcciones.map(
            (consulta) =>
              consulta.rangos[0]
          )
        ).toEqual([
          {
            desde:
              0,

            hasta:
              999,
          },

          {
            desde:
              1000,

            hasta:
              1999,
          },

          {
            desde:
              2000,

            hasta:
              2999,
          },
        ]);

        expect(
          consultasAcciones.every(
            (consulta) =>
              consulta.ordenes.some(
                (orden) =>
                  orden.columna ===
                    'id' &&
                  orden.ascending
              )
          )
        ).toBe(
          true
        );
      }
    );

    it(
      'recupera más de 1000 Donaciones sin truncar el resultado',
      async () => {
        const donaciones =
          Array.from(
            {
              length:
                1200,
            },
            (
              _,
              indice
            ) =>
              crearDonacion(
                indice +
                  1
              )
          );

        const {
          supabase,
        } =
          crearSupabaseFalso({
            planes:
              [],

            donaciones,
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        expect(
          resultado.donaciones
        ).toHaveLength(
          1200
        );

        expect(
          new Set(
            resultado.donaciones.map(
              (donacion) =>
                donacion.id
            )
          ).size
        ).toBe(
          1200
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Lotes de IDs                                                       */
/* ------------------------------------------------------------------ */

describe(
  'lotes de identificadores',
  () => {
    it(
      'divide más de 100 Planes en lotes para consultar Acciones y Compromisos',
      async () => {
        const planes =
          Array.from(
            {
              length:
                205,
            },
            (
              _,
              indice
            ) =>
              crearPlan(
                indice +
                  1
              )
          );

        const {
          supabase,
          consultas,
        } =
          crearSupabaseFalso({
            planes,

            donaciones:
              [],

            acciones:
              [],

            compromisos:
              [],
          });

        await consultarDatosParaReporte(
          supabase,
          FILTROS_BASE
        );

        const consultasAcciones =
          consultasDe(
            consultas,
            'acciones'
          );

        const tamanosAcciones =
          consultasAcciones.map(
            (consulta) =>
              consulta
                .filtrosIn
                .find(
                  (filtro) =>
                    filtro.columna ===
                    'plan_id'
                )
                ?.valores
                .length
          );

        expect(
          tamanosAcciones
        ).toEqual([
          100,
          100,
          5,
        ]);

        const consultasCompromisos =
          consultasDe(
            consultas,
            'compromisos'
          );

        const tamanosCompromisos =
          consultasCompromisos.map(
            (consulta) =>
              consulta
                .filtrosIn
                .find(
                  (filtro) =>
                    filtro.columna ===
                    'acta.plan_id'
                )
                ?.valores
                .length
          );

        expect(
          tamanosCompromisos
        ).toEqual([
          100,
          100,
          5,
        ]);
      }
    );

    it(
      'divide más de 100 Acciones en lotes para consultar Indicadores',
      async () => {
        const plan =
          crearPlan(
            1
          );

        const acciones =
          Array.from(
            {
              length:
                205,
            },
            (
              _,
              indice
            ) =>
              crearAccion(
                indice +
                  1,
                plan.id
              )
          );

        const indicadores =
          acciones.map(
            (
              accion,
              indice
            ) =>
              crearIndicador(
                indice +
                  1,
                accion.id
              )
          );

        const {
          supabase,
          consultas,
        } =
          crearSupabaseFalso({
            planes: [
              plan,
            ],

            donaciones:
              [],

            acciones,

            compromisos:
              [],

            accion_indicador:
              indicadores,
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        expect(
          resultado.indicadores
        ).toHaveLength(
          205
        );

        const consultasIndicadores =
          consultasDe(
            consultas,
            'accion_indicador'
          );

        expect(
          consultasIndicadores
        ).toHaveLength(
          3
        );

        expect(
          consultasIndicadores.map(
            (consulta) =>
              consulta
                .filtrosIn
                .find(
                  (filtro) =>
                    filtro.columna ===
                    'accion_id'
                )
                ?.valores
                .length
          )
        ).toEqual([
          100,
          100,
          5,
        ]);
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Orden y duplicados                                                 */
/* ------------------------------------------------------------------ */

describe(
  'orden estable y ausencia de duplicados',
  () => {
    it(
      'devuelve Acciones ordenadas por ID y elimina duplicados accidentales',
      async () => {
        const plan =
          crearPlan(
            1
          );

        const accion1 =
          crearAccion(
            1,
            plan.id
          );

        const accion2 =
          crearAccion(
            2,
            plan.id
          );

        const accion3 =
          crearAccion(
            3,
            plan.id
          );

        const {
          supabase,
        } =
          crearSupabaseFalso({
            planes: [
              plan,
            ],

            donaciones:
              [],

            acciones: [
              accion3,
              accion1,
              {
                ...accion1,
              },
              accion2,
            ],

            compromisos:
              [],

            accion_indicador:
              [],
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        expect(
          resultado.acciones.map(
            (accion) =>
              accion.id
          )
        ).toEqual([
          accion1.id,
          accion2.id,
          accion3.id,
        ]);
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Errores                                                            */
/* ------------------------------------------------------------------ */

describe(
  'errores durante la paginación',
  () => {
    it(
      'rechaza el reporte completo si falla una página intermedia de Acciones',
      async () => {
        const plan =
          crearPlan(
            1
          );

        const acciones =
          Array.from(
            {
              length:
                1200,
            },
            (
              _,
              indice
            ) =>
              crearAccion(
                indice +
                  1,
                plan.id
              )
          );

        const {
          supabase,
        } =
          crearSupabaseFalso(
            {
              planes: [
                plan,
              ],

              donaciones:
                [],

              acciones,

              compromisos:
                [],
            },
            [
              {
                tabla:
                  'acciones',

                desde:
                  1000,

                hasta:
                  1999,

                error: {
                  message:
                    'fallo segunda página',
                },
              },
            ]
          );

        await expect(
          consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          )
        ).rejects.toThrow(
          'Error al consultar Acciones para el reporte: fallo segunda página'
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Filtros                                                            */
/* ------------------------------------------------------------------ */

describe(
  'filtros del Reporte',
  () => {
    it(
      'conserva país, Organización y Programa en las consultas base',
      async () => {
        const {
          supabase,
          consultas,
        } =
          crearSupabaseFalso({
            planes:
              [],

            donaciones:
              [],
          });

        await consultarDatosParaReporte(
          supabase,
          {
            ...FILTROS_BASE,

            paisId:
              IDS.pais,

            organizacionId:
              IDS.organizacion,

            programaId:
              IDS.programa,
          }
        );

        const consultaPlan =
          consultasDe(
            consultas,
            'planes'
          )[0];

        expect(
          consultaPlan
            ?.filtrosEq
        ).toEqual(
          expect.arrayContaining([
            {
              columna:
                'pais_id',

              valor:
                IDS.pais,
            },

            {
              columna:
                'organizacion_id',

              valor:
                IDS.organizacion,
            },

            {
              columna:
                'programa_id',

              valor:
                IDS.programa,
            },
          ])
        );

        const consultaDonacion =
          consultasDe(
            consultas,
            'donaciones'
          )[0];

        expect(
          consultaDonacion
            ?.filtrosEq
        ).toEqual(
          expect.arrayContaining([
            {
              columna:
                'pais_id',

              valor:
                IDS.pais,
            },

            {
              columna:
                'organizacion_id',

              valor:
                IDS.organizacion,
            },

            {
              columna:
                'programa_id',

              valor:
                IDS.programa,
            },
          ])
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Borrado lgico (RNF26)                                             */
/* ------------------------------------------------------------------ */

describe(
  'borrado lgico en relaciones vinculadas (RNF26)',
  () => {
    it(
      'excluye planes de organizaciones eliminadas y compromisos de actas eliminadas',
      async () => {
        const planActivo =
          crearPlan(1);
        const planOrgEliminada = {
          ...crearPlan(2),
          organizacion: {
            ...crearPlan(2).organizacion,
            eliminado_en: '2026-05-01T12:00:00Z',
          },
        };

        const compromisoActivo =
          crearCompromiso(1, planActivo.id);
        const compromisoActaEliminada = {
          ...crearCompromiso(2, planActivo.id),
          acta: {
            ...crearCompromiso(2, planActivo.id).acta,
            eliminado_en: '2026-05-01T12:00:00Z',
          },
        };

        const { supabase } =
          crearSupabaseFalso({
            planes: [
              planActivo,
              planOrgEliminada,
            ],
            compromisos: [
              compromisoActivo,
              compromisoActaEliminada,
            ],
            acciones: [],
            donaciones: [],
            accion_indicador: [],
          });

        const resultado =
          await consultarDatosParaReporte(
            supabase,
            FILTROS_BASE
          );

        // Solo se recupera el plan de la organizacion activa
        expect(
          resultado.planes.map((p) => p.id)
        ).toEqual([planActivo.id]);

        // Solo se recupera el compromiso del acta activa
        expect(
          resultado.compromisos.map((c) => c.id)
        ).toEqual([compromisoActivo.id]);
      }
    );
  }
);
