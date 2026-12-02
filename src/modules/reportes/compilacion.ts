import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { calcularAvancePlan } from '@/modules/planes/avance';
import { filtrosReporteSchema, type FiltrosReporte } from './schemas';
import { agruparValorizaciones, type ValorizacionPorMoneda } from './monedas';
import {
  consultarDatosParaReporte,
  type FilaPlanReporte,
  type FilaAccionReporte,
  type FilaCompromisoReporte,
  type FilaDonacionReporte,
  type FilaIndicadorReporte,
} from './queries';

type Client = SupabaseClient<Database>;

export interface OrganizacionReporteItem {
  id: string;
  nombre: string;
  tipo: Database['public']['Enums']['tipo_organizacion'];
  region: string;
  comuna: string;
  beneficiariosAtendidos: number;
  estado: Database['public']['Enums']['estado_organizacion'];
}

export interface PlanReporteItem {
  id: string;
  nombre: string;
  organizacionId: string;
  organizacionNombre: string;
  programaId: string;
  programaNombre: string;
  fechaInicio: string;
  fechaTermino: string;
  avance: number;
  totalAcciones: number;
  accionesCumplidas: number;
}

export interface AccionReporteItem {
  id: string;
  planId: string;
  planNombre: string;
  nombre: string;
  estado: Database['public']['Enums']['estado_accion'];
  fechaInicio: string;
  fechaTermino: string;
  lineaAccionNombre: string | null;
  motivoCancelacion: string | null;
}

export interface CompromisoReporteItem {
  id: string;
  actaId: string;
  planId: string;
  descripcion: string;
  responsable: string;
  fechaLimite: string;
  estado: Database['public']['Enums']['estado_compromiso'];
}

export interface DonacionReporteItem {
  id: string;
  donante: string;
  tipo: Database['public']['Enums']['tipo_donacion'];
  estado: Database['public']['Enums']['estado_donacion'];
  fecha: string;
  descripcion: string;
  cantidad: number;
  unidad: string;
  valorEstimado: number | null;
  moneda: string;
}

export interface IndicadorReporteItem {
  indicadorId: string;
  nombre: string;
  unidad: string;
  metaTotal: number;
  resultadoTotal: number | null; // null si no hay ningún resultado registrado aún (distingue pendiente de 0)
  tienePendientes: boolean;
}

/**
 * Contrato compilado de datos para Reportes institucionales y generación de PDF (RF61, RF62, HU22).
 *
 * Consolidado tipado consumible por `src/lib/pdf.ts` (S4-T08) y por las vistas de Reportes (Fase 5).
 */
export interface ReporteCompilado {
  generadoEn: string;
  filtros: FiltrosReporte;

  organizaciones: {
    total: number;
    totalBeneficiarios: number;
    items: OrganizacionReporteItem[];
  };

  planes: {
    total: number;
    activos: number;
    historicos: number;
    avancePromedio: number;
    items: PlanReporteItem[];
  };

  acciones: {
    total: number;
    cumplidas: number;
    enDesarrollo: number;
    noIniciadas: number;
    canceladas: number;
    items: AccionReporteItem[];
  };

  compromisos: {
    total: number;
    cumplidos: number;
    pendientes: number;
    porcentajeCumplimiento: number;
    items: CompromisoReporteItem[];
  };

  donaciones: {
    total: number;
    /** RF55/RF61: desglose por divisa usando agruparValorizaciones; no suma monedas distintas. */
    porMoneda: ValorizacionPorMoneda[];
    /** Suma escalar de valorEstimado solo cuando todas las donaciones comparten la misma divisa; 0 si hay varias. */
    montoTotalValorizado: number;
    porEstado: Record<Database['public']['Enums']['estado_donacion'], number>;
    porTipo: Record<Database['public']['Enums']['tipo_donacion'], number>;
    items: DonacionReporteItem[];
  };

  indicadores: {
    total: number;
    items: IndicadorReporteItem[];
  };
}

/**
 * Procesa y agrega organizaciones únicas a partir de los planes.
 * Evita duplicación si una organización tiene múltiples planes (RF103).
 */
export function compilarOrganizaciones(planes: readonly FilaPlanReporte[]) {
  const mapaOrgs = new Map<string, OrganizacionReporteItem>();

  for (const plan of planes) {
    if (!mapaOrgs.has(plan.organizacion.id)) {
      mapaOrgs.set(plan.organizacion.id, {
        id: plan.organizacion.id,
        nombre: plan.organizacion.nombre,
        tipo: plan.organizacion.tipo,
        region: plan.organizacion.region,
        comuna: plan.organizacion.comuna,
        beneficiariosAtendidos: plan.organizacion.beneficiarios_atendidos ?? 0,
        estado: plan.organizacion.estado,
      });
    }
  }

  const items = Array.from(mapaOrgs.values()).sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es')
  );

  const totalBeneficiarios = items.reduce((acc, curr) => acc + curr.beneficiariosAtendidos, 0);

  return {
    total: items.length,
    totalBeneficiarios,
    items,
  };
}

/**
 * Procesa planes de intervención, calculando avance y separando activos de históricos.
 */
export function compilarPlanes(planes: readonly FilaPlanReporte[]) {
  const items: PlanReporteItem[] = planes.map((p) => {
    const accionesVigentes = (p.acciones ?? []).filter((a) => a.eliminado_en === null);
    const estados = accionesVigentes.map((a) => a.estado);
    const avance = calcularAvancePlan(estados);
    const accionesCumplidas = estados.filter((e) => e === 'cumplida').length;

    return {
      id: p.id,
      nombre: p.nombre,
      organizacionId: p.organizacion.id,
      organizacionNombre: p.organizacion.nombre,
      programaId: p.programa.id,
      programaNombre: p.programa.nombre,
      fechaInicio: p.fecha_inicio,
      fechaTermino: p.fecha_termino,
      avance,
      totalAcciones: accionesVigentes.length,
      accionesCumplidas,
    };
  });

  const activos = planes.filter((p) => p.organizacion.estado === 'activa').length;
  const historicos = planes.filter((p) => p.organizacion.estado === 'historica').length;

  const sumaAvance = items.reduce((acc, curr) => acc + curr.avance, 0);
  const avancePromedio = items.length > 0 ? Math.round(sumaAvance / items.length) : 0;

  return {
    total: items.length,
    activos,
    historicos,
    avancePromedio,
    items,
  };
}

/**
 * Procesa acciones ejecutadas y su distribución por estados.
 */
export function compilarAcciones(acciones: readonly FilaAccionReporte[]) {
  const items: AccionReporteItem[] = acciones.map((a) => ({
    id: a.id,
    planId: a.plan_id,
    planNombre: a.plan?.nombre ?? 'Plan sin nombre',
    nombre: a.nombre,
    estado: a.estado,
    fechaInicio: a.fecha_inicio,
    fechaTermino: a.fecha_termino,
    lineaAccionNombre: a.linea?.nombre ?? null,
    motivoCancelacion: a.motivo_cancelacion,
  }));

  const cumplidas = items.filter((a) => a.estado === 'cumplida').length;
  const enDesarrollo = items.filter((a) => a.estado === 'en_desarrollo').length;
  const noIniciadas = items.filter((a) => a.estado === 'no_iniciada').length;
  const canceladas = items.filter((a) => a.estado === 'cancelada').length;

  return {
    total: items.length,
    cumplidas,
    enDesarrollo,
    noIniciadas,
    canceladas,
    items,
  };
}

/**
 * Procesa compromisos de actas, distinguiendo cumplidos de pendientes.
 */
export function compilarCompromisos(compromisos: readonly FilaCompromisoReporte[]) {
  const items: CompromisoReporteItem[] = compromisos.map((c) => ({
    id: c.id,
    actaId: c.acta_id,
    planId: c.acta?.plan_id,
    descripcion: c.descripcion,
    responsable: c.responsable,
    fechaLimite: c.fecha_limite,
    estado: c.estado,
  }));

  const cumplidos = items.filter((c) => c.estado === 'cumplido').length;
  const pendientes = items.filter((c) => c.estado === 'pendiente').length;
  const porcentajeCumplimiento =
    items.length > 0 ? Math.round((cumplidos / items.length) * 100) : 0;

  return {
    total: items.length,
    cumplidos,
    pendientes,
    porcentajeCumplimiento,
    items,
  };
}

/**
 * Procesa donaciones y recursos valorizados por estado y tipo.
 *
 * RF55/RF61: monedas distintas no se suman sin tipo de cambio acordado.
 * porMoneda agrupa por divisa de forma segura mediante gruparValorizaciones.
 * montoTotalValorizado es la suma escalar solo cuando todas las donaciones con
 * valorEstimado comparten la misma divisa; 0 cuando hay divisas heterogéneas.
 */
export function compilarDonaciones(donaciones: readonly FilaDonacionReporte[]) {
  const items: DonacionReporteItem[] = donaciones.map((d) => ({
    id: d.id,
    donante: d.donante,
    tipo: d.tipo,
    estado: d.estado,
    fecha: d.fecha,
    descripcion: d.descripcion,
    cantidad: d.cantidad,
    unidad: d.unidad,
    valorEstimado: d.valor_estimado,
    moneda: d.moneda,
  }));

  const porEstado: Record<Database['public']['Enums']['estado_donacion'], number> = {
    comprometida: 0,
    recibida: 0,
    entregada: 0,
    cerrada: 0,
  };

  const porTipo: Record<Database['public']['Enums']['tipo_donacion'], number> = {
    dinero: 0,
    producto: 0,
    servicio: 0,
    insumos: 0,
    otro: 0,
  };

  for (const d of items) {
    if (porEstado[d.estado] !== undefined) porEstado[d.estado]++;
    if (porTipo[d.tipo] !== undefined) porTipo[d.tipo]++;
  }

  // RF55/RF61: agrupar por divisa para no sumar valores de monedas distintas
  const porMoneda: ValorizacionPorMoneda[] = agruparValorizaciones(items);

  // Solo suma escalar cuando hay exactamente una divisa con valor (o sin registros)
  const monedasConValor = porMoneda.filter((g) => g.conValor > 0);
  const montoTotalValorizado =
    monedasConValor.length === 1
      ? (monedasConValor[0].total ?? 0)
      : 0;

  return {
    total: items.length,
    porMoneda,
    montoTotalValorizado,
    porEstado,
    porTipo,
    items,
  };
}

/**
 * Procesa indicadores agregados distinguiendo explícitamente pendiente (null) de valor cero (0).
 */
export function compilarIndicadores(indicadores: readonly FilaIndicadorReporte[]) {
  type AcumuladorIndicador = {
    indicadorId: string;
    nombre: string;
    unidad: string;
    metaTotal: number;
    sumaResultados: number;
    conteoResultadosValidos: number;
    totalRegistros: number;
  };

  const mapa = new Map<string, AcumuladorIndicador>();

  for (const item of indicadores) {
    const id = item.indicador_id;
    if (!mapa.has(id)) {
      mapa.set(id, {
        indicadorId: id,
        nombre: item.indicador?.nombre ?? id,
        unidad: item.indicador?.unidad ?? '',
        metaTotal: 0,
        sumaResultados: 0,
        conteoResultadosValidos: 0,
        totalRegistros: 0,
      });
    }

    const reg = mapa.get(id)!;
    reg.totalRegistros++;
    reg.metaTotal += item.meta ?? 0;

    if (item.resultado !== null && item.resultado !== undefined) {
      reg.sumaResultados += item.resultado;
      reg.conteoResultadosValidos++;
    }
  }

  const items: IndicadorReporteItem[] = Array.from(mapa.values())
    .map((reg) => {
      // Si ningún registro ha ingresado resultado, el resultado acumulado es null (pendiente)
      const resultadoTotal =
        reg.conteoResultadosValidos > 0 ? reg.sumaResultados : null;
      const tienePendientes = reg.conteoResultadosValidos < reg.totalRegistros;

      return {
        indicadorId: reg.indicadorId,
        nombre: reg.nombre,
        unidad: reg.unidad,
        metaTotal: reg.metaTotal,
        resultadoTotal,
        tienePendientes,
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  return {
    total: items.length,
    items,
  };
}

/**
 * Función principal que compila los datos filtrados para Reportes y generación de PDF (RF61, RF62).
 *
 * 1. Valida los filtros tipados con el esquema Zod (rechaza incoherencias de fecha).
 * 2. Consulta los datos de las tablas de gestión usando el cliente de sesión (RLS).
 * 3. Consolida todas las categorías de RF62 en un contrato limpio y verificable.
 */
export async function compilarReporte(
  supabase: Client,
  filtrosEntrada: unknown
): Promise<ReporteCompilado> {
  // Validación con Zod: si el rango es incoherente o los tipos no coinciden, arroja error
  const filtros = filtrosReporteSchema.parse(filtrosEntrada);

  // Consulta de datos en la base
  const datos = await consultarDatosParaReporte(supabase, filtros);

  return {
    generadoEn: new Date().toISOString(),
    filtros,
    organizaciones: compilarOrganizaciones(datos.planes),
    planes: compilarPlanes(datos.planes),
    acciones: compilarAcciones(datos.acciones),
    compromisos: compilarCompromisos(datos.compromisos),
    donaciones: compilarDonaciones(datos.donaciones),
    indicadores: compilarIndicadores(datos.indicadores),
  };
}
