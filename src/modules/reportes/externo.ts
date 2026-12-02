import { agruparValorizaciones, type ValorizacionPorMoneda } from './monedas';

import { ESTADOS_DONACION, TIPOS_DONACION, type Rol } from '@/lib/constants';
import {
  CATEGORIAS,
  puedeVer,
} from '@/modules/visibilidad/matriz';
import type { ReporteCompilado } from './compilacion';

/**
 * Contrato público para Reportes destinados a donantes y organismos externos.
 *
 * RF91: excluye datos de contacto, documentos legales e identidad personal.
 * Solo expone cifras agregadas, sin listas de registros individuales.
 */
export interface ReporteExterno {
  generadoEn: string;
  periodo: {
    fechaInicio: string;
    fechaTermino: string;
  };
  organizaciones: {
    total: number;
    totalBeneficiarios: number;
  };
  planes: {
    total: number;
    activos: number;
    historicos: number;
    avancePromedio: number;
  };
  acciones: {
    total: number;
    cumplidas: number;
    enDesarrollo: number;
    noIniciadas: number;
    canceladas: number;
  };
  compromisos: {
    total: number;
    cumplidos: number;
    pendientes: number;
    porcentajeCumplimiento: number;
  };
  donaciones: {
    total: number;
    porMoneda: ValorizacionPorMoneda[];
    porEstado: Record<string, number>;
    porTipo: Record<string, number>;
  };
  indicadores: {
    total: number;
    conResultado: number;
    pendientes: number;
    porUnidad: Array<{
      unidad: string;
      metaTotal: number;
      resultadoTotal: number | null;
      conResultado: number;
      sinResultado: number;
    }>;
  };
}

/**
 * Error de autorización para generación de Reportes externos.
 */
export class ErrorReporteExterno extends Error {
  constructor(
    public readonly codigo: 'ACCESO_DENEGADO' | 'SIN_DATOS',
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorReporteExterno';
  }
}

/**
 * Comprueba que un valor numérico sea finito y no negativo.
 */
function exigirNumero(
  valor: number,
  campo: string,
): void {
  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error(
      `El campo ${campo} debe ser un número finito no negativo.`,
    );
  }
}

/**
 * Construye una nueva estructura pública.
 *
 * No serializa filtros con identificadores, ni copia elementos individuales.
 * La salida se compone exclusivamente de campos agregados explícitos.
 */
export function crearReporteExterno(
  reporte: ReporteCompilado,
  rol: Rol | null,
): ReporteExterno {
  if (!puedeVer(rol, CATEGORIAS.CIFRAS_AGREGADAS)) {
    throw new ErrorReporteExterno(
      'ACCESO_DENEGADO',
      'El rol no está autorizado para consultar cifras agregadas.',
    );
  }

  if (!reporte || typeof reporte !== 'object') {
    throw new Error('El reporte interno no es válido.');
  }

  const valores = [
    reporte.organizaciones.total,
    reporte.organizaciones.totalBeneficiarios,
    reporte.planes.total,
    reporte.planes.activos,
    reporte.planes.historicos,
    reporte.planes.avancePromedio,
    reporte.acciones.total,
    reporte.acciones.cumplidas,
    reporte.acciones.enDesarrollo,
    reporte.acciones.noIniciadas,
    reporte.acciones.canceladas,
    reporte.compromisos.total,
    reporte.compromisos.cumplidos,
    reporte.compromisos.pendientes,
    reporte.compromisos.porcentajeCumplimiento,
    reporte.donaciones.total,
    reporte.donaciones.montoTotalValorizado,
    reporte.indicadores.total,
  ];

  valores.forEach((valor, indice) => {
    exigirNumero(valor, `agregado[${indice}]`);
  });

  const porEstado: Record<string, number> = {};
  for (const estado of Object.values(ESTADOS_DONACION)) {
    const cantidad = reporte.donaciones.porEstado[estado];
    exigirNumero(cantidad, `donaciones.porEstado.${estado}`);
    porEstado[estado] = cantidad;
  }

  const porTipo: Record<string, number> = {};
  for (const tipo of Object.values(TIPOS_DONACION)) {
    const cantidad = reporte.donaciones.porTipo[tipo];
    exigirNumero(cantidad, `donaciones.porTipo.${tipo}`);
    porTipo[tipo] = cantidad;
  }

  let conResultado = 0;
  let pendientes = 0;
  const porUnidad = new Map<string, ReporteExterno['indicadores']['porUnidad'][number]>();

  for (const indicador of reporte.indicadores.items) {
    exigirNumero(indicador.metaTotal, 'indicadores.metaTotal');

    let grupo = porUnidad.get(indicador.unidad);
    if (!grupo) {
      grupo = {
        unidad: indicador.unidad,
        metaTotal: 0,
        resultadoTotal: null,
        conResultado: 0,
        sinResultado: 0,
      };
      porUnidad.set(indicador.unidad, grupo);
    }
    grupo.metaTotal += indicador.metaTotal;
    exigirNumero(grupo.metaTotal, 'indicadores.porUnidad.metaTotal');

    if (indicador.resultadoTotal === null) {
      pendientes += 1;
      grupo.sinResultado += 1;
    } else {
      exigirNumero(
        indicador.resultadoTotal,
        'indicadores.resultadoTotal',
      );
      conResultado += 1;
      grupo.conResultado += 1;
      grupo.resultadoTotal = (grupo.resultadoTotal ?? 0) + indicador.resultadoTotal;
      exigirNumero(grupo.resultadoTotal, 'indicadores.porUnidad.resultadoTotal');
    }
  }

  return {
    generadoEn: reporte.generadoEn,
    periodo: {
      fechaInicio: reporte.filtros.fechaInicio,
      fechaTermino: reporte.filtros.fechaTermino,
    },
    organizaciones: {
      total: reporte.organizaciones.total,
      totalBeneficiarios: reporte.organizaciones.totalBeneficiarios,
    },
    planes: {
      total: reporte.planes.total,
      activos: reporte.planes.activos,
      historicos: reporte.planes.historicos,
      avancePromedio: reporte.planes.avancePromedio,
    },
    acciones: {
      total: reporte.acciones.total,
      cumplidas: reporte.acciones.cumplidas,
      enDesarrollo: reporte.acciones.enDesarrollo,
      noIniciadas: reporte.acciones.noIniciadas,
      canceladas: reporte.acciones.canceladas,
    },
    compromisos: {
      total: reporte.compromisos.total,
      cumplidos: reporte.compromisos.cumplidos,
      pendientes: reporte.compromisos.pendientes,
      porcentajeCumplimiento:
        reporte.compromisos.porcentajeCumplimiento,
    },
    donaciones: {
      total: reporte.donaciones.total,
      porMoneda: agruparValorizaciones(reporte.donaciones.items),
      porEstado,
      porTipo,
    },
    indicadores: {
      total: reporte.indicadores.total,
      conResultado,
      pendientes,
      porUnidad: Array.from(porUnidad.values()),
    },
  };
}

/**
 * Indica si un Reporte externo contiene registros agregados.
 */
export function reporteExternoTieneDatos(
  reporte: ReporteExterno,
): boolean {
  return (
    reporte.organizaciones.total > 0 ||
    reporte.planes.total > 0 ||
    reporte.acciones.total > 0 ||
    reporte.compromisos.total > 0 ||
    reporte.donaciones.total > 0 ||
    reporte.indicadores.total > 0
  );
}

/**
 * Exige que el reporte externo tenga datos antes de generar el PDF.
 */
export function exigirReporteExternoConDatos(
  reporte: ReporteExterno,
): void {
  if (!reporteExternoTieneDatos(reporte)) {
    throw new ErrorReporteExterno(
      'SIN_DATOS',
      'No hay registros para generar el Reporte externo.',
    );
  }
}

/**
 * Facilita la comprobación del rol público en los puntos de entrada.
 */
export function rolPuedeConsultarReporteExterno(
  rol: Rol | null,
): boolean {
  return puedeVer(rol, CATEGORIAS.CIFRAS_AGREGADAS);
}
