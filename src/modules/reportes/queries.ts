import { consultarLotes } from './lotes';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { FiltrosReporte } from './schemas';

type Client = SupabaseClient<Database>;

const TAMANO_PAGINA = 1000;

/**
 * Evita construir URLs excesivamente largas cuando una consulta
 * depende de muchos IDs mediante `.in(...)`.
 */
const TAMANO_LOTE_IDS = 100;

export type FilaOrganizacionReporte = {
  id: string;
  nombre: string;
  tipo: Database['public']['Enums']['tipo_organizacion'];
  region: string;
  comuna: string;
  beneficiarios_atendidos: number;
  estado: Database['public']['Enums']['estado_organizacion'];
  pais_id: string;
};

export type FilaPlanReporte = {
  id: string;
  nombre: string;
  pais_id: string;
  fecha_inicio: string;
  fecha_termino: string;

  organizacion: {
    id: string;
    nombre: string;
    estado: Database['public']['Enums']['estado_organizacion'];
    tipo: Database['public']['Enums']['tipo_organizacion'];
    region: string;
    comuna: string;
    beneficiarios_atendidos: number;
    eliminado_en: string | null;
  };

  programa: {
    id: string;
    nombre: string;
    estado: Database['public']['Enums']['estado_programa'];
  };

  acciones: Array<{
    id: string;
    estado: Database['public']['Enums']['estado_accion'];
    eliminado_en: string | null;
  }>;
};

export type FilaAccionReporte = {
  id: string;
  nombre: string;
  estado: Database['public']['Enums']['estado_accion'];
  fecha_inicio: string;
  fecha_termino: string;
  motivo_cancelacion: string | null;
  plan_id: string;
  linea_accion_id: string | null;

  plan: {
    id: string;
    nombre: string;
    organizacion_id: string;
    programa_id: string;
  };

  linea?: {
    id: string;
    nombre: string;
  } | null;
};

export type FilaCompromisoReporte = {
  id: string;
  descripcion: string;
  responsable: string;
  fecha_limite: string;
  estado: Database['public']['Enums']['estado_compromiso'];
  acta_id: string;

  acta: {
    id: string;
    fecha: string;
    plan_id: string;
    eliminado_en: string | null;
  };
};

export type FilaDonacionReporte = {
  id: string;
  donante: string;
  tipo: Database['public']['Enums']['tipo_donacion'];
  estado: Database['public']['Enums']['estado_donacion'];
  fecha: string;
  descripcion: string;
  cantidad: number;
  unidad: string;
  valor_estimado: number | null;
  moneda: string;
  organizacion_id: string | null;
  programa_id: string | null;
  pais_id: string;
};

export type FilaIndicadorReporte = {
  accion_id: string;
  indicador_id: string;
  meta: number;
  resultado: number | null;
  resultado_en: string | null;

  indicador: {
    id: string;
    nombre: string;
    unidad: string;
  };

  accion: {
    id: string;
    plan_id: string;
    pais_id: string;
  };
};

export type DatosBaseReporte = {
  planes: FilaPlanReporte[];
  acciones: FilaAccionReporte[];
  compromisos: FilaCompromisoReporte[];
  donaciones: FilaDonacionReporte[];
  indicadores: FilaIndicadorReporte[];
};

/* ------------------------------------------------------------------ */
/* Helpers de paginación                                              */
/* ------------------------------------------------------------------ */

type ErrorConsulta = {
  message: string;
};

type RespuestaPagina = {
  data: unknown[] | null;
  error: ErrorConsulta | null;
};

/**
 * Recorre todas las páginas hasta obtener una página incompleta.
 *
 * Supabase/PostgREST tiene max_rows = 1000 en el proyecto, por lo que
 * una consulta sin `.range()` puede quedar truncada silenciosamente.
 */
async function consultarTodasLasPaginas<T>(
  consultarPagina: (
    desde: number,
    hasta: number
  ) => Promise<RespuestaPagina>,
  entidad: string
): Promise<T[]> {
  const filas: T[] = [];

  let desde = 0;

  while (true) {
    const hasta =
      desde +
      TAMANO_PAGINA -
      1;

    const {
      data,
      error,
    } =
      await consultarPagina(
        desde,
        hasta
      );

    if (error) {
      throw new Error(
        `Error al consultar ${entidad} para el reporte: ${error.message}`
      );
    }

    const pagina =
      (data ?? []) as T[];

    filas.push(
      ...pagina
    );

    /*
     * Si llegaron menos de 1000 registros,
     * ya alcanzamos la última página.
     *
     * Si llegan exactamente 1000 se hace otra petición,
     * incluso si finalmente resulta vacía.
     */
    if (
      pagina.length <
      TAMANO_PAGINA
    ) {
      break;
    }

    desde +=
      TAMANO_PAGINA;
  }

  return filas;
}

function dividirEnLotes<T>(
  elementos: readonly T[],
  tamano:
    number = TAMANO_LOTE_IDS
): T[][] {
  const lotes: T[][] = [];

  for (
    let indice = 0;
    indice <
    elementos.length;
    indice += tamano
  ) {
    lotes.push(
      elementos.slice(
        indice,
        indice + tamano
      )
    );
  }

  return lotes;
}

function eliminarDuplicadosPorClave<T>(
  filas: readonly T[],
  obtenerClave:
    (fila: T) => string
): T[] {
  const unicas =
    new Map<
      string,
      T
    >();

  for (
    const fila of filas
  ) {
    const clave =
      obtenerClave(
        fila
      );

    if (
      !unicas.has(
        clave
      )
    ) {
      unicas.set(
        clave,
        fila
      );
    }
  }

  return [
    ...unicas.values(),
  ];
}

function ordenarPorId<
  T extends {
    id: string;
  }
>(
  filas: readonly T[]
): T[] {
  return [
    ...filas,
  ].sort(
    (
      a,
      b
    ) =>
      a.id.localeCompare(
        b.id
      )
  );
}

/* ------------------------------------------------------------------ */
/* Planes                                                             */
/* ------------------------------------------------------------------ */

async function consultarPlanes(
  supabase: Client,
  filtros: FiltrosReporte
): Promise<FilaPlanReporte[]> {
  const planes =
    await consultarTodasLasPaginas<
      FilaPlanReporte
    >(
      async (
        desde,
        hasta
      ) => {
        let query =
          supabase
            .from('planes')
            .select(`
              id,
              nombre,
              pais_id,
              fecha_inicio,
              fecha_termino,

              organizacion:organizaciones!planes_organizacion_id_fkey!inner(
                id,
                nombre,
                estado,
                tipo,
                region,
                comuna,
                beneficiarios_atendidos,
                eliminado_en
              ),

              programa:programas!planes_programa_id_fkey(
                id,
                nombre,
                estado
              ),

              acciones(
                id,
                estado,
                eliminado_en
              )
            `)
            .is(
              'eliminado_en',
              null
            )
            // RNF26: excluir planes cuya organización fue dada de baja lógicamente
            .is(
              'organizacion.eliminado_en',
              null
            )
            .lte(
              'fecha_inicio',
              filtros.fechaTermino
            )
            .gte(
              'fecha_termino',
              filtros.fechaInicio
            );

        if (
          filtros.paisId
        ) {
          query =
            query.eq(
              'pais_id',
              filtros.paisId
            );
        }

        if (
          filtros.organizacionId
        ) {
          query =
            query.eq(
              'organizacion_id',
              filtros.organizacionId
            );
        }

        if (
          filtros.programaId
        ) {
          query =
            query.eq(
              'programa_id',
              filtros.programaId
            );
        }

        const {
          data,
          error,
        } =
          await query
            /*
             * El ID es único, por lo que garantiza un orden
             * determinista entre las páginas.
             */
            .order(
              'id',
              {
                ascending:
                  true,
              }
            )
            .range(
              desde,
              hasta
            );

        return {
          data:
            data as unknown as
              FilaPlanReporte[] | null,

          error,
        };
      },
      'Planes'
    );

  return ordenarPorId(
    eliminarDuplicadosPorClave(
      planes,
      (plan) =>
        plan.id
    )
  );
}

/* ------------------------------------------------------------------ */
/* Donaciones                                                         */
/* ------------------------------------------------------------------ */

async function consultarDonaciones(
  supabase: Client,
  filtros: FiltrosReporte
): Promise<
  FilaDonacionReporte[]
> {
  const donaciones =
    await consultarTodasLasPaginas<
      FilaDonacionReporte
    >(
      async (
        desde,
        hasta
      ) => {
        let query =
          supabase
            .from('donaciones')
            .select(`
              id,
              donante,
              tipo,
              estado,
              fecha,
              descripcion,
              cantidad,
              unidad,
              valor_estimado,
              moneda,
              organizacion_id,
              programa_id,
              pais_id
            `)
            .is(
              'eliminado_en',
              null
            )
            .gte(
              'fecha',
              filtros.fechaInicio
            )
            .lte(
              'fecha',
              filtros.fechaTermino
            );

        if (
          filtros.paisId
        ) {
          query =
            query.eq(
              'pais_id',
              filtros.paisId
            );
        }

        if (
          filtros.organizacionId
        ) {
          query =
            query.eq(
              'organizacion_id',
              filtros.organizacionId
            );
        }

        if (
          filtros.programaId
        ) {
          query =
            query.eq(
              'programa_id',
              filtros.programaId
            );
        }

        const {
          data,
          error,
        } =
          await query
            .order(
              'id',
              {
                ascending:
                  true,
              }
            )
            .range(
              desde,
              hasta
            );

        return {
          data:
            data as unknown as
              FilaDonacionReporte[] | null,

          error,
        };
      },
      'Donaciones'
    );

  return ordenarPorId(
    eliminarDuplicadosPorClave(
      donaciones,
      (donacion) =>
        donacion.id
    )
  );
}

/* ------------------------------------------------------------------ */
/* Acciones                                                           */
/* ------------------------------------------------------------------ */

async function consultarAcciones(
  supabase: Client,
  filtros: FiltrosReporte,
  planesIds: readonly string[]
): Promise<
  FilaAccionReporte[]
> {
  const acumuladas:
    FilaAccionReporte[] =
      [];

  const lotes =
    dividirEnLotes(
      planesIds
    );

  acumuladas.push(...await consultarLotes(lotes, async (lote) => {
    const accionesLote =
      await consultarTodasLasPaginas<
        FilaAccionReporte
      >(
        async (
          desde,
          hasta
        ) => {
          const {
            data,
            error,
          } =
            await supabase
              .from('acciones')
              .select(`
                id,
                nombre,
                estado,
                fecha_inicio,
                fecha_termino,
                motivo_cancelacion,
                plan_id,
                linea_accion_id,

                plan:planes!acciones_plan_id_fkey(
                  id,
                  nombre,
                  organizacion_id,
                  programa_id
                ),

                linea:lineas_accion!acciones_linea_accion_fkey(
                  id,
                  nombre
                )
              `)
              .is(
                'eliminado_en',
                null
              )
              .in(
                'plan_id',
                lote
              )
              .lte(
                'fecha_inicio',
                filtros.fechaTermino
              )
              .gte(
                'fecha_termino',
                filtros.fechaInicio
              )
              .order(
                'id',
                {
                  ascending:
                    true,
                }
              )
              .range(
                desde,
                hasta
              );

          return {
            data:
              data as unknown as
                FilaAccionReporte[] | null,

            error,
          };
        },
        'Acciones'
      );

    return accionesLote;
  }));

  return ordenarPorId(
    eliminarDuplicadosPorClave(
      acumuladas,
      (accion) =>
        accion.id
    )
  );
}

/* ------------------------------------------------------------------ */
/* Compromisos                                                       */
/* ------------------------------------------------------------------ */

async function consultarCompromisos(
  supabase: Client,
  planesIds: readonly string[]
): Promise<
  FilaCompromisoReporte[]
> {
  const acumulados:
    FilaCompromisoReporte[] =
      [];

  const lotes =
    dividirEnLotes(
      planesIds
    );

  acumulados.push(...await consultarLotes(lotes, async (lote) => {
    const compromisosLote =
      await consultarTodasLasPaginas<
        FilaCompromisoReporte
      >(
        async (
          desde,
          hasta
        ) => {
          const {
            data,
            error,
          } =
            await supabase
              .from('compromisos')
              .select(`
                id,
                descripcion,
                responsable,
                fecha_limite,
                estado,
                acta_id,

                acta:actas!compromisos_acta_id_fkey!inner(
                  id,
                  fecha,
                  plan_id,
                  eliminado_en
                )
              `)
              .is(
                'eliminado_en',
                null
              )
              // RNF26: excluir compromisos cuya acta fue borrada lógicamente
              .is(
                'acta.eliminado_en',
                null
              )
              .in(
                'acta.plan_id',
                lote
              )
              .order(
                'id',
                {
                  ascending:
                    true,
                }
              )
              .range(
                desde,
                hasta
              );

          return {
            data:
              data as unknown as
                FilaCompromisoReporte[] | null,

            error,
          };
        },
        'Compromisos'
      );

    return compromisosLote;
  }));

  return ordenarPorId(
    eliminarDuplicadosPorClave(
      acumulados,
      (compromiso) =>
        compromiso.id
    )
  );
}

/* ------------------------------------------------------------------ */
/* Indicadores                                                        */
/* ------------------------------------------------------------------ */

async function consultarIndicadores(
  supabase: Client,
  filtros: FiltrosReporte,
  accionesIds: readonly string[]
): Promise<
  FilaIndicadorReporte[]
> {
  const acumulados:
    FilaIndicadorReporte[] =
      [];

  const lotes =
    dividirEnLotes(
      accionesIds
    );

  acumulados.push(...await consultarLotes(lotes, async (lote) => {
    const indicadoresLote =
      await consultarTodasLasPaginas<
        FilaIndicadorReporte
      >(
        async (
          desde,
          hasta
        ) => {
          let query =
            supabase
              .from(
                'accion_indicador'
              )
              .select(`
                accion_id,
                indicador_id,
                meta,
                resultado,
                resultado_en,

                indicador:indicadores!accion_indicador_indicador_id_fkey(
                  id,
                  nombre,
                  unidad
                ),

                accion:acciones!inner(
                  id,
                  plan_id,
                  pais_id
                )
              `)
              .in(
                'accion_id',
                lote
              );

          if (
            filtros
              .indicadoresIds &&
            filtros
              .indicadoresIds
              .length > 0
          ) {
            query =
              query.in(
                'indicador_id',
                filtros
                  .indicadoresIds
              );
          }

          const {
            data,
            error,
          } =
            await query
              /*
               * accion_indicador no expone un ID propio en este contrato.
               * La dupla acción + indicador identifica de forma estable
               * cada asignación.
               */
              .order(
                'accion_id',
                {
                  ascending:
                    true,
                }
              )
              .order(
                'indicador_id',
                {
                  ascending:
                    true,
                }
              )
              .range(
                desde,
                hasta
              );

          return {
            data:
              data as unknown as
                FilaIndicadorReporte[] | null,

            error,
          };
        },
        'Indicadores'
      );

    return indicadoresLote;
  }));

  return eliminarDuplicadosPorClave(
    acumulados,
    (fila) =>
      `${fila.accion_id}:${fila.indicador_id}`
  ).sort(
    (
      a,
      b
    ) => {
      const accion =
        a.accion_id.localeCompare(
          b.accion_id
        );

      if (
        accion !== 0
      ) {
        return accion;
      }

      return a.indicador_id.localeCompare(
        b.indicador_id
      );
    }
  );
}

/* ------------------------------------------------------------------ */
/* Consulta pública                                                   */
/* ------------------------------------------------------------------ */

/**
 * Consulta los datos en bruto para el reporte desde las tablas de gestión
 * (RF61, RF62).
 *
 * - Usa exclusivamente el cliente de sesión recibido, por lo que RLS
 *   continúa aplicándose.
 * - Recorre páginas explícitas para no depender de `max_rows = 1000`.
 * - Usa orden estable antes de cada `.range()`.
 * - Divide listas extensas de IDs en lotes para no generar consultas
 *   excesivamente grandes.
 */
export async function consultarDatosParaReporte(
  supabase: Client,
  filtros: FiltrosReporte
): Promise<DatosBaseReporte> {
  /*
   * Planes y Donaciones no dependen entre sí.
   */
  const [
    planes,
    donaciones,
  ] =
    await Promise.all([
      consultarPlanes(
        supabase,
        filtros
      ),

      consultarDonaciones(
        supabase,
        filtros
      ),
    ]);

  const planesIds =
    planes.map(
      (plan) =>
        plan.id
    );

  /*
   * Si no existen Planes dentro del reporte,
   * tampoco pueden existir Acciones, Compromisos
   * o Indicadores pertenecientes a esos Planes.
   */
  if (
    planesIds.length ===
    0
  ) {
    return {
      planes,
      acciones: [],
      compromisos: [],
      donaciones,
      indicadores: [],
    };
  }

  /*
   * Acciones y Compromisos dependen de los Planes,
   * pero pueden consultarse en paralelo.
   */
  const [
    acciones,
    compromisos,
  ] =
    await Promise.all([
      consultarAcciones(
        supabase,
        filtros,
        planesIds
      ),

      consultarCompromisos(
        supabase,
        planesIds
      ),
    ]);

  const accionesIds =
    acciones.map(
      (accion) =>
        accion.id
    );

  if (
    accionesIds.length ===
    0
  ) {
    return {
      planes,
      acciones,
      compromisos,
      donaciones,
      indicadores: [],
    };
  }

  const indicadores =
    await consultarIndicadores(
      supabase,
      filtros,
      accionesIds
    );

  return {
    planes,
    acciones,
    compromisos,
    donaciones,
    indicadores,
  };
}