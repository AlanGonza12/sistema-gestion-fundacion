import type { PeriodoDashboard } from '@/modules/planes/queries';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

import {
  DIAS_ALERTA_AMARILLO,
  ESTADOS_ACCION_TERMINALES,
  type EstadoAccion,
  type Urgencia,
} from '@/lib/constants';

import {
  resolverUrgenciaVista,
} from './urgencia-vistas';

type Client =
  SupabaseClient<Database>;

/* ------------------------------------------------------------------ */
/* Configuración                                                      */
/* ------------------------------------------------------------------ */

/**
 * Supabase/PostgREST está configurado con max_rows = 1000.
 *
 * La consulta se pagina explícitamente para evitar que un volumen superior
 * quede truncado silenciosamente.
 *
 * S4-T07.
 */
const TAMANO_PAGINA =
  1000;

/* ------------------------------------------------------------------ */
/* Tipos                                                              */
/* ------------------------------------------------------------------ */

type OrganizacionRelacion = {
  id: string;
  nombre: string;
  eliminado_en: string | null;
};

type ProgramaRelacion = {
  id: string;
  nombre: string;
  eliminado_en: string | null;
};

type PlanRelacion = {
  id: string;
  nombre: string;
  eliminado_en: string | null;

  organizacion:
    OrganizacionRelacion | null;

  programa:
    ProgramaRelacion | null;
};

type PaisRelacion = {
  id: string;
  zona_horaria: string;
};

/**
 * Forma que esperamos obtener de Supabase.
 *
 * La consulta conserva todo el contexto necesario para que las vistas
 * puedan mostrar Organización → Programa → Plan → Acción sin consultas
 * adicionales ni datos inventados.
 */
type AccionSeguimientoConsulta = {
  id: string;
  nombre: string;

  estado: EstadoAccion;

  fecha_termino: string;

  pais_id: string;

  eliminado_en: string | null;

  plan:
    PlanRelacion | null;

  pais:
    PaisRelacion | null;
};

/**
 * Acción lista para utilizarse en las vistas de seguimiento.
 *
 * Estado y urgencia son propiedades independientes:
 *
 * - `estado`: valor almacenado de la Acción.
 * - `nivelUrgencia`: valor derivado de la fecha.
 * - `vencida`: condición calculada; nunca es un estado.
 *
 * S4-T07 · RF57-RF59 · RF80 · RF90.
 */
export type AccionSeguimiento = {
  id: string;
  nombre: string;

  fechaVencimiento: string;

  estado: EstadoAccion;

  nivelUrgencia: Urgencia;

  vencida: boolean;

  diasRestantes: number | null;

  paisId: string;
  zonaHoraria: string;

  organizacionId: string;
  organizacionNombre: string;

  programaId: string;
  programaNombre: string;

  planId: string;
  planNombre: string;

  /**
   * Ruta real implementada actualmente por el proyecto.
   *
   * El contexto de Organización y Programa también se devuelve como datos,
   * pero el detalle de Acción cuelga directamente del Plan.
   */
  hrefDetalle: string;
};

export type ResultadoSeguimiento = {
  proximas: AccionSeguimiento[];
  vencidas: AccionSeguimiento[];
};

/**
 * Diferencia explícitamente una consulta fallida de una lista válida vacía.
 *
 * - Sin resultados → []
 * - Fallo de Supabase → ErrorConsultaSeguimiento
 */
export class ErrorConsultaSeguimiento extends Error {
  readonly codigo =
    'CONSULTA_SEGUIMIENTO_FALLIDA';

  readonly causa?: unknown;

  constructor(
    mensaje:
      string = 'No se pudieron cargar las Acciones de seguimiento',
    causa?: unknown
  ) {
    super(mensaje);

    this.name =
      'ErrorConsultaSeguimiento';

    this.causa =
      causa;
  }
}

/* ------------------------------------------------------------------ */
/* Selección                                                          */
/* ------------------------------------------------------------------ */

const seleccionarSeguimiento = `
  id,
  nombre,
  estado,
  fecha_termino,
  pais_id,
  eliminado_en,

  plan:planes!acciones_plan_id_fkey(
    id,
    nombre,
    eliminado_en,

    organizacion:organizaciones!planes_organizacion_id_fkey(
      id,
      nombre,
      eliminado_en
    ),

    programa:programas!planes_programa_id_fkey(
      id,
      nombre,
      eliminado_en
    )
  ),

  pais:paises!acciones_pais_id_fkey(
    id,
    zona_horaria
  )
`;

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function tieneContextoValido(
  accion:
    AccionSeguimientoConsulta
): accion is AccionSeguimientoConsulta & {
  plan:
    PlanRelacion & {
      organizacion:
        OrganizacionRelacion;

      programa:
        ProgramaRelacion;
    };

  pais:
    PaisRelacion;
} {
  if (
    accion.eliminado_en !==
    null
  ) {
    return false;
  }

  if (
    !accion.plan ||
    accion.plan.eliminado_en !==
      null
  ) {
    return false;
  }

  if (
    !accion.plan.organizacion ||
    accion.plan.organizacion
      .eliminado_en !==
      null
  ) {
    return false;
  }

  if (
    !accion.plan.programa ||
    accion.plan.programa
      .eliminado_en !==
      null
  ) {
    return false;
  }

  if (
    !accion.pais
  ) {
    return false;
  }

  return true;
}

function prepararSeguimiento(
  accion:
    AccionSeguimientoConsulta,
  instante: Date
): AccionSeguimiento | null {
  if (
    !tieneContextoValido(
      accion
    )
  ) {
    return null;
  }

  /*
   * El cálculo se delega al contrato de Zamora.
   *
   * Así:
   * - no duplicamos la regla de negocio;
   * - usamos el día local del país;
   * - no dependemos de la zona horaria del navegador o de Vercel;
   * - urgencia/vencimiento nunca se almacenan.
   */
  const seguimiento =
    resolverUrgenciaVista(
      {
        estado:
          accion.estado,

        fechaTermino:
          accion.fecha_termino,

        zonaHoraria:
          accion.pais
            .zona_horaria,
      },
      instante
    );

  return {
    id:
      accion.id,

    nombre:
      accion.nombre,

    fechaVencimiento:
      accion.fecha_termino,

    estado:
      seguimiento.estado,

    nivelUrgencia:
      seguimiento.urgencia,

    vencida:
      seguimiento.vencida,

    diasRestantes:
      seguimiento.diasRestantes,

    paisId:
      accion.pais_id,

    zonaHoraria:
      accion.pais
        .zona_horaria,

    organizacionId:
      accion.plan
        .organizacion.id,

    organizacionNombre:
      accion.plan
        .organizacion.nombre,

    programaId:
      accion.plan
        .programa.id,

    programaNombre:
      accion.plan
        .programa.nombre,

    planId:
      accion.plan.id,

    planNombre:
      accion.plan.nombre,

    hrefDetalle:
      `/app/planes/${accion.plan.id}/acciones/${accion.id}`,
  };
}

function sinDuplicados(
  acciones:
    readonly AccionSeguimiento[]
): AccionSeguimiento[] {
  const unicas =
    new Map<
      string,
      AccionSeguimiento
    >();

  for (
    const accion of
    acciones
  ) {
    /*
     * Una Acción puede aparecer una sola vez.
     *
     * La paginación usa un orden estable y las relaciones actuales son N:1.
     * De todos modos conservamos esta protección para evitar presentar dos
     * veces un mismo registro ante cambios futuros del SELECT.
     */
    if (
      !unicas.has(
        accion.id
      )
    ) {
      unicas.set(
        accion.id,
        accion
      );
    }
  }

  return [
    ...unicas.values(),
  ];
}

function ordenarPorFecha(
  acciones:
    readonly AccionSeguimiento[]
): AccionSeguimiento[] {
  return [
    ...acciones,
  ].sort(
    (
      a,
      b
    ) => {
      const fecha =
        a.fechaVencimiento.localeCompare(
          b.fechaVencimiento
        );

      if (
        fecha !== 0
      ) {
        return fecha;
      }

      const nombre =
        a.nombre.localeCompare(
          b.nombre,
          'es'
        );

      if (
        nombre !== 0
      ) {
        return nombre;
      }

      /*
       * El ID es el desempate final.
       *
       * Esto garantiza un orden determinista incluso cuando dos Acciones
       * tienen exactamente la misma fecha y el mismo nombre.
       */
      return a.id.localeCompare(
        b.id
      );
    }
  );
}

/* ------------------------------------------------------------------ */
/* Consulta paginada                                                 */
/* ------------------------------------------------------------------ */

/**
 * Recupera una página de Acciones visibles para la sesión actual.
 *
 * El orden usado para paginar es:
 *
 * 1. fecha_termino
 * 2. nombre
 * 3. id
 *
 * El ID, al ser único, funciona como desempate definitivo y evita un orden
 * ambiguo entre páginas.
 *
 * RLS sigue aplicándose porque se utiliza el cliente de sesión recibido.
 */
async function consultarPaginaAcciones(
  supabase: Client,
  desde: number,
  hasta: number,
  estadosTerminales: string,
  paisId?: string,
  periodo?: PeriodoDashboard
): Promise<
  AccionSeguimientoConsulta[]
> {
  let consulta = supabase
      .from('acciones')
      .select(
        seleccionarSeguimiento
      )
      .is(
        'eliminado_en',
        null
      )
      .not(
        'estado',
        'in',
        `(${estadosTerminales})`
      )
;
  if (paisId) consulta = consulta.eq('pais_id', paisId);
  // RF57/RF59: el filtro es por día calendario de vencimiento, sin convertir DATE a UTC.
  if (periodo) consulta = consulta.gte('fecha_termino', periodo.desde).lte('fecha_termino', periodo.hasta);
  const { data, error } = await consulta
      .order(
        'fecha_termino',
        {
          ascending:
            true,
        }
      )
      .order(
        'nombre',
        {
          ascending:
            true,
        }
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

  if (
    error
  ) {
    console.error(
      '[seguimiento] No se pudieron consultar las Acciones:',
      error
    );

    throw new ErrorConsultaSeguimiento(
      'No se pudieron cargar las Acciones de seguimiento',
      error
    );
  }

  return (
    data ??
    []
  ) as unknown as
    AccionSeguimientoConsulta[];
}

/* ------------------------------------------------------------------ */
/* Consulta base                                                      */
/* ------------------------------------------------------------------ */

/**
 * Obtiene todas las Acciones no terminales visibles para la sesión actual.
 *
 * No se usa service role. Las políticas RLS continúan siendo la frontera
 * real de seguridad.
 *
 * No filtramos por "hoy" en PostgreSQL porque cada fila puede corresponder a
 * un país distinto y, por tanto, tener un día calendario local diferente en
 * el mismo instante.
 *
 * La consulta se ejecuta por páginas para no depender del límite
 * `max_rows` de PostgREST/Supabase.
 */
async function consultarAccionesSeguimiento(
  supabase: Client,
  instante: Date,
  paisId?: string,
  periodo?: PeriodoDashboard
): Promise<AccionSeguimiento[]> {
  const estadosTerminales =
    ESTADOS_ACCION_TERMINALES
      .join(',');

  const filas:
    AccionSeguimientoConsulta[] =
      [];

  let desde =
    0;

  /*
   * La última página tendrá menos de TAMANO_PAGINA registros.
   *
   * Si el total es exactamente múltiplo de 1000 se realizará una petición
   * adicional vacía. Esa petición es intencional: permite distinguir entre
   * "la página estaba llena porque era la última" y "todavía existen filas".
   */
  while (
    true
  ) {
    const hasta =
      desde +
      TAMANO_PAGINA -
      1;

    const pagina =
      await consultarPaginaAcciones(
        supabase,
        desde,
        hasta,
        estadosTerminales,
        paisId,
        periodo
      );

    filas.push(
      ...pagina
    );

    if (
      pagina.length <
      TAMANO_PAGINA
    ) {
      break;
    }

    desde +=
      TAMANO_PAGINA;
  }

  if (
    filas.length ===
    0
  ) {
    return [];
  }

  const preparadas =
    filas
      .map(
        (accion) =>
          prepararSeguimiento(
            accion,
            instante
          )
      )
      .filter(
        (
          accion
        ): accion is
          AccionSeguimiento =>
          accion !== null
      );

  return ordenarPorFecha(
    sinDuplicados(
      preparadas
    )
  );
}

/* ------------------------------------------------------------------ */
/* Consultas públicas                                                 */
/* ------------------------------------------------------------------ */

/**
 * Acciones próximas a vencer.
 *
 * Fronteras:
 *
 * 16 días → fuera
 * 15 días → incluida
 *  5 días → incluida
 *  0 días → incluida y NO vencida
 *
 * Las Cumplidas y Canceladas quedan fuera desde la consulta base.
 */
export async function listarAccionesProximas(
  supabase: Client,
  instante:
    Date = new Date()
): Promise<AccionSeguimiento[]> {
  const acciones =
    await consultarAccionesSeguimiento(
      supabase,
      instante
    );

  return acciones.filter(
    (accion) =>
      !accion.vencida &&
      accion.diasRestantes !==
        null &&
      accion.diasRestantes >=
        0 &&
      accion.diasRestantes <=
        DIAS_ALERTA_AMARILLO
  );
}

/**
 * Acciones cuya fecha de término ya pasó en el día local de su país.
 *
 * Una Acción que vence HOY no entra aquí.
 *
 * Sigue apareciendo mientras conserve un estado no terminal.
 */
export async function listarAccionesVencidas(
  supabase: Client,
  instante:
    Date = new Date()
): Promise<AccionSeguimiento[]> {
  const acciones =
    await consultarAccionesSeguimiento(
      supabase,
      instante
    );

  return acciones.filter(
    (accion) =>
      accion.vencida
  );
}

/**
 * Obtiene ambas listas recorriendo todas las páginas necesarias de Supabase.
 *
 * Esta es la función recomendada para el Dashboard porque Próximas y Vencidas
 * se calculan sobre el mismo conjunto completo de Acciones y usando
 * exactamente el mismo instante.
 */
export async function obtenerSeguimientoAcciones(
  supabase: Client,
  instante:
    Date = new Date(),
  paisId?: string,
  periodo?: PeriodoDashboard
): Promise<ResultadoSeguimiento> {
  const acciones =
    await consultarAccionesSeguimiento(
      supabase,
      instante,
      paisId,
        periodo
    );

  const proximas:
    AccionSeguimiento[] =
      [];

  const vencidas:
    AccionSeguimiento[] =
      [];

  for (
    const accion of
    acciones
  ) {
    if (
      accion.vencida
    ) {
      vencidas.push(
        accion
      );

      continue;
    }

    if (
      accion.diasRestantes !==
        null &&
      accion.diasRestantes >=
        0 &&
      accion.diasRestantes <=
        DIAS_ALERTA_AMARILLO
    ) {
      proximas.push(
        accion
      );
    }
  }

  return {
    proximas,
    vencidas,
  };
}