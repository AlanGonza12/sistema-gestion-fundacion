import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { contarOrganizacionesPorPais, type ConteosOrganizaciones } from '@/modules/organizaciones/queries';
export type { ConteosOrganizaciones };
import { calcularAvancePlan } from './avance';

type Client = SupabaseClient<Database>;
type PlanRow = Database['public']['Tables']['planes']['Row'];
type EstadoAccion = Database['public']['Enums']['estado_accion'];

type Relacion = {
  id: string;
  nombre: string;
};

type PlanConsultaCruda = PlanRow & {
  organizacion: Relacion;

  programa: Relacion & {
    estado:
      Database['public']['Enums']['estado_programa'];
  };

  responsable:
    Relacion | null;

  acciones: {
    estado: EstadoAccion;
    eliminado_en: string | null;
  }[];
};

type PlanConsulta = PlanRow & {
  organizacion: Relacion;

  programa: Relacion & {
    estado:
      Database['public']['Enums']['estado_programa'];
  };

  responsable:
    Relacion;

  acciones: {
    estado: EstadoAccion;
    eliminado_en: string | null;
  }[];
};

export type PlanResumen = PlanConsulta & { avance: number };

const seleccionarPlan = `
  *,
  organizacion:organizaciones!planes_organizacion_id_fkey(id,nombre),
  programa:programas!planes_programa_id_fkey(id,nombre,estado),
  responsable:perfiles!planes_responsable_id_fkey(id,nombre),
  acciones(estado,eliminado_en)
`;

async function obtenerNombresResponsablesPlanes(
  supabase: Client,
  ids: string[]
): Promise<Map<string, string>> {
  const unicos =
    [...new Set(ids)];

  if (
    unicos.length === 0
  ) {
    return new Map();
  }

  const {
    data,
    error,
  } =
    await supabase.rpc(
      'nombres_personal',
      {
        p_ids: unicos,
      }
    );

  if (error) {
    if (
      error.code ===
      '42501'
    ) {
      return new Map();
    }

    console.error(
      '[planes] No se pudieron resolver los nombres de responsables:',
      error
    );

    throw new Error(
      'No se pudieron cargar los responsables de los Planes'
    );
  }

  return new Map(
    (data ?? []).map(
      (perfil) => [
        perfil.id,
        perfil.nombre,
      ]
    )
  );
}

function completarResponsablePlan(
  plan: PlanConsultaCruda,
  nombres: Map<string, string>
): PlanConsulta {
  const responsableId =
    plan.responsable?.id ??
    plan.responsable_id;

  return {
    ...plan,

    responsable: {
      id:
        responsableId,

      nombre:
        plan.responsable?.nombre ??
        nombres.get(
          responsableId
        ) ??
        'Responsable no disponible',
    },
  };
}

export async function listarPlanes(
  supabase: Client,
  filtros: {
    paisId?: string | null;
    organizacionId?: string;
  } = {}
): Promise<PlanResumen[]> {
  let consulta =
    supabase
      .from('planes')
      .select(
        seleccionarPlan
      )
      .is(
        'eliminado_en',
        null
      )
      .order(
        'fecha_inicio',
        {
          ascending:
            false,
        }
      );

  if (
    filtros.paisId
  ) {
    consulta =
      consulta.eq(
        'pais_id',
        filtros.paisId
      );
  }

  if (
    filtros.organizacionId
  ) {
    consulta =
      consulta.eq(
        'organizacion_id',
        filtros.organizacionId
      );
  }

  const {
    data,
    error,
  } =
    await consulta;

  if (error) {
    throw new Error(
      'No se pudieron cargar los Planes'
    );
  }

  const planes =
    data as unknown as PlanConsultaCruda[];

  const nombres =
    await obtenerNombresResponsablesPlanes(
      supabase,
      planes.map(
        (plan) =>
          plan.responsable_id
      )
    );

  return planes.map(
    (planCrudo) => {
      const plan =
        completarResponsablePlan(
          planCrudo,
          nombres
        );

      const acciones =
        plan.acciones.filter(
          (accion) =>
            accion.eliminado_en ===
            null
        );

      return {
        ...plan,

        acciones,

        avance:
          calcularAvancePlan(
            acciones.map(
              (accion) =>
                accion.estado
            )
          ),
      };
    }
  );
}

export async function obtenerPlan(
  supabase: Client,
  id: string
): Promise<PlanResumen | null> {
  const {
    data,
    error,
  } =
    await supabase
      .from('planes')
      .select(
        seleccionarPlan
      )
      .eq(
        'id',
        id
      )
      .is(
        'eliminado_en',
        null
      )
      .maybeSingle();

  if (error) {
    throw new Error(
      'No se pudo cargar el Plan'
    );
  }

  if (!data) {
    return null;
  }

  const planCrudo =
    data as unknown as PlanConsultaCruda;

  const nombres =
    await obtenerNombresResponsablesPlanes(
      supabase,
      [
        planCrudo.responsable_id,
      ]
    );

  const plan =
    completarResponsablePlan(
      planCrudo,
      nombres
    );

  const acciones =
    plan.acciones.filter(
      (accion) =>
        accion.eliminado_en ===
        null
    );

  return {
    ...plan,

    acciones,

    avance:
      calcularAvancePlan(
        acciones.map(
          (accion) =>
            accion.estado
        )
      ),
  };
}

export type OpcionPrograma = { id: string; nombre: string };
export type OpcionOrganizacion = { id: string; nombre: string; programas: OpcionPrograma[] };
export type OpcionResponsable = { id: string; nombre: string; paisId: string };

export async function listarOpcionesPlan(
  supabase: Client,
  paisId: string | null
): Promise<{ organizaciones: OpcionOrganizacion[]; responsables: OpcionResponsable[] }> {
  let consultaOrganizaciones = supabase
    .from('organizaciones')
    .select('id, nombre, pais_id')
    .eq('estado', 'activa')
    .is('eliminado_en', null)
    .order('nombre');
  let consultaResponsables = supabase
    .from('perfiles')
    .select('id, nombre, pais_id')
    .eq('rol', 'coordinador')
    .eq('activo', true)
    .order('nombre');
  if (paisId) {
    consultaOrganizaciones = consultaOrganizaciones.eq('pais_id', paisId);
    consultaResponsables = consultaResponsables.eq('pais_id', paisId);
  }

  const [organizacionesResp, responsablesResp] = await Promise.all([
    consultaOrganizaciones,
    consultaResponsables,
  ]);
  if (organizacionesResp.error || responsablesResp.error) {
    throw new Error('No se pudieron cargar las opciones del Plan');
  }

  const organizaciones = organizacionesResp.data;
  if (organizaciones.length === 0) {
    return {
      organizaciones: [],
      responsables: responsablesResp.data.flatMap((p) =>
        p.pais_id ? [{ id: p.id, nombre: p.nombre, paisId: p.pais_id }] : []
      ),
    };
  }

  const { data: programas, error: errorProgramas } = await supabase
    .from('programas')
    .select('id,nombre,estado,eliminado_en')
    .eq('estado', 'activo')
    .is('eliminado_en', null)
    .order('nombre');
  if (errorProgramas) throw new Error('No se pudieron cargar los Programas disponibles');

  return {
    organizaciones: organizaciones.map((org) => ({
      id: org.id,
      nombre: org.nombre,
      programas: programas.map((programa) => ({ id: programa.id, nombre: programa.nombre })),
    })),
    responsables: responsablesResp.data.flatMap((perfil) =>
      perfil.pais_id ? [{ id: perfil.id, nombre: perfil.nombre, paisId: perfil.pais_id }] : []
    ),
  };
}

export async function obtenerOrganizacionParaPlanes(supabase: Client, id: string) {
  const { data, error } = await supabase
    .from('organizaciones')
    .select('id,nombre,pais_id,estado')
    .eq('id', id)
    .is('eliminado_en', null)
    .maybeSingle();
  if (error) throw new Error('No se pudo cargar la Organización');
  return data;
}

export type PlanMetrica = {
  id: string;
  nombre: string;
  pais_id: string;
  organizacion: { id: string; nombre: string; estado: Database['public']['Enums']['estado_organizacion'] };
  programa: { id: string; nombre: string; estado: Database['public']['Enums']['estado_programa'] };
  responsable?: { id: string; nombre: string };
  avance: number;
  esActivo: boolean;
  totalAcciones: number;
  accionesCumplidas: number;
  accionesCanceladas: number;
};

export type MetricasPlanesPais = {
  paisId: string | null;
  planesActivos: number;
  planesHistoricos: number;
  totalPlanes: number;
  porcentajeAvance: number;
  planes: PlanMetrica[];
};

export type MetricasDashboard = {
  paisId: string | null;
  organizacionesActivas: number;
  organizacionesHistoricas: number;
  planesActivos: number;
  planesHistoricos: number;
  porcentajeAvance: number;
  planes: PlanMetrica[];
};

/**
 * Consulta de métricas agregadas de Planes por país (RF17, RF36, RF74).
 *
 * - Separa planes activos de históricos según el estado de la Organización.
 * - Reutiliza la fórmula aprobada calcularAvancePlan() consolidando las acciones de los planes activos.
 * - Incluye obligatoriamente los nombres de Organización y Programa por Plan (RF74).
 * - Los joins a través de claves foráneas no duplican filas.
 * - Si no hay datos, devuelve 0 en las métricas sin error. Si Supabase falla, propaga el error.
 */
export type PeriodoDashboard = { desde: string; hasta: string };

export async function obtenerMetricasPlanes(
  supabase: Client,
  paisId?: string | null,
  periodo?: PeriodoDashboard
): Promise<MetricasPlanesPais> {
  let consulta = supabase
    .from('planes')
    .select(`
      id,
      nombre,
      pais_id,
      organizacion:organizaciones!planes_organizacion_id_fkey(id, nombre, estado),
      programa:programas!planes_programa_id_fkey(id, nombre, estado),
      responsable:perfiles!planes_responsable_id_fkey(id, nombre),
      acciones(id, estado, eliminado_en)
    `)
    .is('eliminado_en', null)
    .order('fecha_inicio', { ascending: false });

  if (paisId) {
    consulta = consulta.eq('pais_id', paisId);
  }

  // RF17: filtrar en SQL evita acumular años fuera del período consultado.
  if (periodo) consulta = consulta.lte('fecha_inicio', periodo.hasta).gte('fecha_termino', periodo.desde);

  const { data, error } = await consulta;
  if (error) throw new Error('No se pudieron cargar las métricas de Planes');

  const filas = (data ?? []) as unknown as Array<{
    id: string;
    nombre: string;
    pais_id: string;
    organizacion: { id: string; nombre: string; estado: Database['public']['Enums']['estado_organizacion'] };
    programa: { id: string; nombre: string; estado: Database['public']['Enums']['estado_programa'] };
    responsable?: { id: string; nombre: string };
    acciones?: Array<{ id: string; estado: EstadoAccion; eliminado_en: string | null }>;
  }>;

  const planesProcesados: PlanMetrica[] = filas.map((p) => {
    const accionesVigentes = (p.acciones ?? []).filter((a) => a.eliminado_en === null);
    const estados = accionesVigentes.map((a) => a.estado);
    const avance = calcularAvancePlan(estados);
    const esActivo = p.organizacion.estado === 'activa';
    const accionesCumplidas = estados.filter((e) => e === 'cumplida').length;
    const accionesCanceladas = estados.filter((e) => e === 'cancelada').length;

    return {
      id: p.id,
      nombre: p.nombre,
      pais_id: p.pais_id,
      organizacion: p.organizacion,
      programa: p.programa,
      responsable: p.responsable,
      avance,
      esActivo,
      totalAcciones: accionesVigentes.length,
      accionesCumplidas,
      accionesCanceladas,
    };
  });

  const planesActivos = planesProcesados.filter((p) => p.esActivo);
  const planesHistoricos = planesProcesados.filter((p) => !p.esActivo);

  // Consolidar acciones de planes activos para calcular el avance agregado del país (RF17)
  const accionesConsolidadas: EstadoAccion[] = [];
  for (const p of filas) {
    if (p.organizacion.estado === 'activa') {
      const validas = (p.acciones ?? []).filter((a) => a.eliminado_en === null);
      for (const accion of validas) {
        accionesConsolidadas.push(accion.estado);
      }
    }
  }

  const porcentajeAvance = calcularAvancePlan(accionesConsolidadas);

  return {
    paisId: paisId ?? null,
    planesActivos: planesActivos.length,
    planesHistoricos: planesHistoricos.length,
    totalPlanes: planesProcesados.length,
    porcentajeAvance,
    planes: planesProcesados,
  };
}

/**
 * Métricas consolidadas del Dashboard por país (RF16, RF17, RF36, RF74).
 *
 * Integra organizaciones activas e históricas con planes activos, históricos y avance.
 * Respeta el aislamiento por RLS del cliente de sesión.
 */
export async function obtenerMetricasDashboard(
  supabase: Client,
  paisId?: string | null,
  periodo?: PeriodoDashboard
): Promise<MetricasDashboard> {
  const [metricasOrganizaciones, metricasPlanes] = await Promise.all([
    contarOrganizacionesPorPais(supabase, paisId),
    obtenerMetricasPlanes(supabase, paisId, periodo),
  ]);

  return {
    paisId: paisId ?? null,
    organizacionesActivas: periodo ? new Set(metricasPlanes.planes.filter(p => p.esActivo).map(p => p.organizacion.id)).size : metricasOrganizaciones.activas,
    organizacionesHistoricas: periodo ? new Set(metricasPlanes.planes.filter(p => !p.esActivo).map(p => p.organizacion.id)).size : metricasOrganizaciones.historicas,
    planesActivos: metricasPlanes.planesActivos,
    planesHistoricos: metricasPlanes.planesHistoricos,
    porcentajeAvance: metricasPlanes.porcentajeAvance,
    planes: metricasPlanes.planes,
  };
}

