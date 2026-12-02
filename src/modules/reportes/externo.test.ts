
import { describe, expect, it } from 'vitest';
import { ROLES, type Rol } from '@/lib/constants';
import type { ReporteCompilado } from './compilacion';
import {
  crearReporteExterno,
  ErrorReporteExterno,
  exigirReporteExternoConDatos,
  reporteExternoTieneDatos,
  rolPuedeConsultarReporteExterno,
} from './externo';

function crearReporteBase(): ReporteCompilado {
  return {
    generadoEn: '2026-10-21T12:00:00.000Z',
    filtros: {
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-10-21',
    },
    organizaciones: {
      total: 2,
      totalBeneficiarios: 150,
      items: [
        {
          id: 'id-organizacion-privado',
          nombre: 'Organización confidencial',
          tipo: 'fundacion',
          region: 'Metropolitana',
          comuna: 'Santiago',
          beneficiariosAtendidos: 100,
          estado: 'activa',
        },
      ],
    },
    planes: {
      total: 3,
      activos: 2,
      historicos: 1,
      avancePromedio: 75,
      items: [
        {
          id: 'id-plan-privado',
          nombre: 'Plan confidencial',
          organizacionId: 'id-organizacion-privado',
          organizacionNombre: 'Organización confidencial',
          programaId: 'id-programa-privado',
          programaNombre: 'Programa confidencial',
          fechaInicio: '2026-01-01',
          fechaTermino: '2026-12-31',
          avance: 75,
          totalAcciones: 4,
          accionesCumplidas: 3,
        },
      ],
    },
    acciones: {
      total: 4,
      cumplidas: 2,
      enDesarrollo: 1,
      noIniciadas: 0,
      canceladas: 1,
      items: [
        {
          id: 'id-accion-privado',
          planId: 'id-plan-privado',
          planNombre: 'Plan confidencial',
          nombre: 'Acción confidencial',
          estado: 'cumplida',
          fechaInicio: '2026-01-01',
          fechaTermino: '2026-02-01',
          lineaAccionNombre: null,
          motivoCancelacion: 'Motivo de cancelación confidencial',
        },
      ],
    },
    compromisos: {
      total: 5,
      cumplidos: 3,
      pendientes: 2,
      porcentajeCumplimiento: 60,
      items: [
        {
          id: 'id-compromiso-privado',
          actaId: 'id-acta-privada',
          planId: 'id-plan-privado',
          descripcion: 'Descripción confidencial',
          responsable: 'Persona confidencial',
          fechaLimite: '2026-11-01',
          estado: 'pendiente',
        },
      ],
    },
    donaciones: {
      total: 2,
      montoTotalValorizado: 500000,
      porEstado: {
        comprometida: 0,
        recibida: 2,
        entregada: 0,
        cerrada: 0,
      },
      porTipo: {
        dinero: 2,
        producto: 0,
        servicio: 0,
        insumos: 0,
        otro: 0,
      },
      items: [
        {
          id: 'id-donacion-privada',
          donante: 'Donante confidencial',
          tipo: 'dinero',
          estado: 'recibida',
          fecha: '2026-04-01',
          descripcion: 'Descripción privada de la donación',
          cantidad: 500000,
          unidad: 'CLP',
          valorEstimado: 500000,
          moneda: 'CLP',
        },
      ],
    },
    indicadores: {
      total: 2,
      items: [
        {
          indicadorId: 'id-indicador-1',
          nombre: 'Indicador agregado',
          unidad: 'personas',
          metaTotal: 100,
          resultadoTotal: 80,
          tienePendientes: false,
        },
        {
          indicadorId: 'id-indicador-2',
          nombre: 'Indicador pendiente',
          unidad: 'actividades',
          metaTotal: 20,
          resultadoTotal: null,
          tienePendientes: true,
        },
      ],
    },
  } as unknown as ReporteCompilado;
}

function dejarReporteSinRegistros(
  reporte: ReporteCompilado,
): void {
  reporte.organizaciones.total = 0;
  reporte.organizaciones.totalBeneficiarios = 0;
  reporte.organizaciones.items = [];

  reporte.planes.total = 0;
  reporte.planes.activos = 0;
  reporte.planes.historicos = 0;
  reporte.planes.avancePromedio = 0;
  reporte.planes.items = [];

  reporte.acciones.total = 0;
  reporte.acciones.cumplidas = 0;
  reporte.acciones.enDesarrollo = 0;
  reporte.acciones.noIniciadas = 0;
  reporte.acciones.canceladas = 0;
  reporte.acciones.items = [];

  reporte.compromisos.total = 0;
  reporte.compromisos.cumplidos = 0;
  reporte.compromisos.pendientes = 0;
  reporte.compromisos.porcentajeCumplimiento = 0;
  reporte.compromisos.items = [];

  reporte.donaciones.total = 0;
  reporte.donaciones.montoTotalValorizado = 0;
  reporte.donaciones.porEstado = {
    comprometida: 0,
    recibida: 0,
    entregada: 0,
    cerrada: 0,
  };
  reporte.donaciones.porTipo = {
    dinero: 0,
    producto: 0,
    servicio: 0,
    insumos: 0,
    otro: 0,
  };
  reporte.donaciones.items = [];

  reporte.indicadores.total = 0;
  reporte.indicadores.items = [];
}

describe('crearReporteExterno', () => {
  it('devuelve cifras agregadas sin exponer listas ni filtros internos', () => {
    const resultado = crearReporteExterno(
      crearReporteBase(),
      ROLES.VISITANTE,
    );

    expect(resultado.organizaciones).toEqual({
      total: 2,
      totalBeneficiarios: 150,
    });

    expect(resultado.planes).toEqual({
      total: 3,
      activos: 2,
      historicos: 1,
      avancePromedio: 75,
    });

    expect(resultado.acciones).toEqual({
      total: 4,
      cumplidas: 2,
      enDesarrollo: 1,
      noIniciadas: 0,
      canceladas: 1,
    });

    expect(resultado.compromisos).toEqual({
      total: 5,
      cumplidos: 3,
      pendientes: 2,
      porcentajeCumplimiento: 60,
    });

    expect(resultado.donaciones.total).toBe(2);
    expect(resultado.donaciones.porMoneda).toEqual([{moneda: 'CLP', total: 500000, conValor: 1, sinValor: 0}]);
    expect(resultado.donaciones).not.toHaveProperty('montoTotalValorizado');

    expect(resultado.indicadores).toEqual({
      total: 2,
      conResultado: 1,
      pendientes: 1,
      porUnidad: [
        { unidad: 'personas', metaTotal: 100, resultadoTotal: 80, conResultado: 1, sinResultado: 0 },
        { unidad: 'actividades', metaTotal: 20, resultadoTotal: null, conResultado: 0, sinResultado: 1 },
      ],
    });

    expect(resultado).not.toHaveProperty('filtros');

    for (const seccion of [
      resultado.organizaciones,
      resultado.planes,
      resultado.acciones,
      resultado.compromisos,
      resultado.donaciones,
      resultado.indicadores,
    ]) {
      expect(seccion).not.toHaveProperty('items');
    }
  });

  it('no serializa identificadores ni detalles de registros individuales', () => {
    const resultado = crearReporteExterno(
      crearReporteBase(),
      ROLES.VISITANTE,
    );

    const json = JSON.stringify(resultado);

    for (const datoPrivado of [
      'id-organizacion-privado',
      'id-plan-privado',
      'id-programa-privado',
      'id-accion-privado',
      'id-compromiso-privado',
      'id-acta-privada',
      'id-donacion-privada',
      'id-indicador-1',
      'id-indicador-2',
      'Indicador agregado',
      'Indicador pendiente',
      'Organización confidencial',
      'Plan confidencial',
      'Acción confidencial',
      'Persona confidencial',
      'Donante confidencial',
      'Descripción privada de la donación',
      'Motivo de cancelación confidencial',
    ]) {
      expect(json).not.toContain(datoPrivado);
    }
  });

  it('rechaza datos numéricos inválidos', () => {
    const reporte = crearReporteBase();
    reporte.organizaciones.total = Number.NaN;

    expect(() =>
      crearReporteExterno(reporte, ROLES.VISITANTE),
    ).toThrow('debe ser un número finito no negativo');
  });

  it('suma solo unidades iguales, conserva el cero medido y cuenta pendientes', () => {
    const reporte = crearReporteBase();
    reporte.indicadores.items.push(
      { ...reporte.indicadores.items[0], indicadorId: 'otro', metaTotal: 50, resultadoTotal: null },
      { ...reporte.indicadores.items[1], indicadorId: 'cero', metaTotal: 10, resultadoTotal: 0 },
      { ...reporte.indicadores.items[1], indicadorId: 'sin-medir', unidad: 'porcentaje', metaTotal: 100 },
    );
    reporte.indicadores.total = 5;
    const resultado = crearReporteExterno(reporte, ROLES.VISITANTE);
    expect(resultado.indicadores).toEqual({
      total: 5, conResultado: 2, pendientes: 3,
      porUnidad: [
        { unidad: 'personas', metaTotal: 150, resultadoTotal: 80, conResultado: 1, sinResultado: 1 },
        { unidad: 'actividades', metaTotal: 30, resultadoTotal: 0, conResultado: 1, sinResultado: 1 },
        { unidad: 'porcentaje', metaTotal: 100, resultadoTotal: null, conResultado: 0, sinResultado: 1 },
      ],
    });
    expect(resultado.indicadores).not.toHaveProperty('metaTotal');
    expect(resultado.indicadores).not.toHaveProperty('resultadoTotal');
  });

  it('excluye claves arbitrarias en tipos y estados de donación', () => {
    const reporte = crearReporteBase();
    Object.assign(reporte.donaciones.porEstado, { 'Donante privado': 2 });
    Object.assign(reporte.donaciones.porTipo, { 'Identidad privada': 2 });
    const resultado = crearReporteExterno(reporte, ROLES.VISITANTE);
    expect(Object.keys(resultado.donaciones.porEstado)).toEqual(['comprometida', 'recibida', 'entregada', 'cerrada']);
    expect(Object.keys(resultado.donaciones.porTipo)).toEqual(['dinero', 'producto', 'servicio', 'insumos', 'otro']);
    expect(JSON.stringify(resultado)).not.toContain('privad');
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1])('rechaza una medición inválida: %s', (valor) => {
    const reporte = crearReporteBase();
    reporte.indicadores.items[0].resultadoTotal = valor;
    expect(() => crearReporteExterno(reporte, ROLES.VISITANTE)).toThrow('número finito no negativo');
  });

  it('permite consultar cifras según la matriz vigente', () => {
    const roles: Array<Rol | null> = [
      null,
      ROLES.VISITANTE,
      ROLES.INVITADO,
      ROLES.COORDINADOR,
      ROLES.ADMINISTRADOR,
    ];

    for (const rol of roles) {
      expect(rolPuedeConsultarReporteExterno(rol)).toBe(true);

      expect(() =>
        crearReporteExterno(crearReporteBase(), rol),
      ).not.toThrow();
    }
  });

  it('rechaza un rol no contemplado en la matriz', () => {
    const rolInvalido = 'rol-desconocido' as Rol;

    expect(() =>
      crearReporteExterno(crearReporteBase(), rolInvalido),
    ).toThrow(ErrorReporteExterno);

    expect(() =>
      crearReporteExterno(crearReporteBase(), rolInvalido),
    ).toThrow(
      'El rol no está autorizado para consultar cifras agregadas.',
    );
  });
});

describe('reporteExternoTieneDatos', () => {
  it('reconoce un reporte con cifras', () => {
    const resultado = crearReporteExterno(
      crearReporteBase(),
      ROLES.VISITANTE,
    );

    expect(reporteExternoTieneDatos(resultado)).toBe(true);
  });

  it('reconoce un reporte sin registros', () => {
    const reporte = crearReporteBase();
    dejarReporteSinRegistros(reporte);

    const resultado = crearReporteExterno(
      reporte,
      ROLES.VISITANTE,
    );

    expect(reporteExternoTieneDatos(resultado)).toBe(false);
    expect(resultado.indicadores.porUnidad).toEqual([]);
  });

  it('impide generar el PDF si no hay datos', () => {
    const reporte = crearReporteBase();
    dejarReporteSinRegistros(reporte);

    const resultado = crearReporteExterno(
      reporte,
      ROLES.VISITANTE,
    );

    expect(() =>
      exigirReporteExternoConDatos(resultado),
    ).toThrow(ErrorReporteExterno);

    expect(() =>
      exigirReporteExternoConDatos(resultado),
    ).toThrow('No hay registros para generar el Reporte externo.');
  });
});
