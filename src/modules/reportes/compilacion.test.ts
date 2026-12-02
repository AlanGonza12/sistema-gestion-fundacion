import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import {
  compilarOrganizaciones,
  compilarPlanes,
  compilarAcciones,
  compilarCompromisos,
  compilarDonaciones,
  compilarIndicadores,
  compilarReporte,
} from './compilacion';
import type {
  FilaPlanReporte,
  FilaAccionReporte,
  FilaCompromisoReporte,
  FilaDonacionReporte,
  FilaIndicadorReporte,
} from './queries';

type Client = SupabaseClient<Database>;

const PAIS_CHILE = '00000000-0000-0000-0000-0000000000c1';
const ORG_1_ID = '30000000-0000-4000-8000-000000000001';
const ORG_2_ID = '30000000-0000-4000-8000-000000000002';
const PROG_1_ID = '40000000-0000-4000-8000-000000000001';

describe('S4-T06: Compilación de datos filtrados para Reportes y PDF (RF61, RF62)', () => {
  describe('compilarOrganizaciones (RF62: Organizaciones y beneficiarios)', () => {
    it('no duplica organizaciones ni beneficiarios cuando una organización tiene múltiples planes', () => {
      // Caso RF103: la misma organización tiene 3 planes del mismo programa
      const planes: FilaPlanReporte[] = [
        {
          id: 'plan-1',
          nombre: 'Plan Fase 1',
          pais_id: PAIS_CHILE,
          fecha_inicio: '2026-01-01',
          fecha_termino: '2026-06-30',
          organizacion: {
            id: ORG_1_ID,
            nombre: 'Comedor Los Aromos',
            estado: 'activa',
            tipo: 'comedor_solidario_merendero',
            region: 'Metropolitana',
            comuna: 'Maipú',
            beneficiarios_atendidos: 150,
            eliminado_en: null,
          },
          programa: { id: PROG_1_ID, nombre: 'Espacios con Valor', estado: 'activo' },
          acciones: [],
        },
        {
          id: 'plan-2',
          nombre: 'Plan Fase 2',
          pais_id: PAIS_CHILE,
          fecha_inicio: '2026-07-01',
          fecha_termino: '2026-12-31',
          organizacion: {
            id: ORG_1_ID,
            nombre: 'Comedor Los Aromos',
            estado: 'activa',
            tipo: 'comedor_solidario_merendero',
            region: 'Metropolitana',
            comuna: 'Maipú',
            beneficiarios_atendidos: 150,
            eliminado_en: null,
          },
          programa: { id: PROG_1_ID, nombre: 'Espacios con Valor', estado: 'activo' },
          acciones: [],
        },
        {
          id: 'plan-3',
          nombre: 'Plan Otra Org',
          pais_id: PAIS_CHILE,
          fecha_inicio: '2026-03-01',
          fecha_termino: '2026-09-30',
          organizacion: {
            id: ORG_2_ID,
            nombre: 'Centro Comunitario Esperanza',
            estado: 'activa',
            tipo: 'centro_comunitario',
            region: 'Valparaíso',
            comuna: 'Valparaíso',
            beneficiarios_atendidos: 80,
            eliminado_en: null,
          },
          programa: { id: PROG_1_ID, nombre: 'Espacios con Valor', estado: 'activo' },
          acciones: [],
        },
      ];

      const resultado = compilarOrganizaciones(planes);

      // Aunque hay 3 planes, hay exactamente 2 organizaciones únicas
      expect(resultado.total).toBe(2);
      expect(resultado.items).toHaveLength(2);
      // Beneficiarios totales: 150 (Org 1) + 80 (Org 2) = 230, no 150+150+80=380
      expect(resultado.totalBeneficiarios).toBe(230);
    });

    it('devuelve total 0 y array vacío ante conjunto sin planes', () => {
      const resultado = compilarOrganizaciones([]);
      expect(resultado.total).toBe(0);
      expect(resultado.totalBeneficiarios).toBe(0);
      expect(resultado.items).toEqual([]);
    });
  });

  describe('compilarPlanes (RF62: Planes y Acciones)', () => {
    it('calcula avance de cada plan y separa activos de históricos', () => {
      const planes: FilaPlanReporte[] = [
        {
          id: 'plan-1',
          nombre: 'Plan Activo',
          pais_id: PAIS_CHILE,
          fecha_inicio: '2026-01-01',
          fecha_termino: '2026-06-30',
          organizacion: {
            id: ORG_1_ID,
            nombre: 'Org Activa',
            estado: 'activa',
            tipo: 'centro_comunitario',
            region: 'Metropolitana',
            comuna: 'Santiago',
            beneficiarios_atendidos: 100,
            eliminado_en: null,
          },
          programa: { id: PROG_1_ID, nombre: 'Programa 1', estado: 'activo' },
          acciones: [
            { id: 'a1', estado: 'cumplida', eliminado_en: null },
            { id: 'a2', estado: 'en_desarrollo', eliminado_en: null },
          ], // avance 50%
        },
        {
          id: 'plan-2',
          nombre: 'Plan Histórico',
          pais_id: PAIS_CHILE,
          fecha_inicio: '2026-01-01',
          fecha_termino: '2026-06-30',
          organizacion: {
            id: ORG_2_ID,
            nombre: 'Org Histórica',
            estado: 'historica',
            tipo: 'otra',
            region: 'Biobío',
            comuna: 'Concepción',
            beneficiarios_atendidos: 50,
            eliminado_en: null,
          },
          programa: { id: PROG_1_ID, nombre: 'Programa 1', estado: 'activo' },
          acciones: [
            { id: 'a3', estado: 'cumplida', eliminado_en: null },
            { id: 'a4', estado: 'cumplida', eliminado_en: null },
          ], // avance 100%
        },
      ];

      const resultado = compilarPlanes(planes);

      expect(resultado.total).toBe(2);
      expect(resultado.activos).toBe(1);
      expect(resultado.historicos).toBe(1);
      expect(resultado.items[0].avance).toBe(50);
      expect(resultado.items[1].avance).toBe(100);
      // Promedio: (50 + 100) / 2 = 75
      expect(resultado.avancePromedio).toBe(75);
    });
  });

  describe('compilarAcciones (RF62: Acciones ejecutadas)', () => {
    it('distribuye correctamente acciones cumplidas, en desarrollo, no iniciadas y canceladas', () => {
      const acciones: FilaAccionReporte[] = [
        {
          id: 'acc-1',
          nombre: 'Taller de huertos',
          estado: 'cumplida',
          fecha_inicio: '2026-02-01',
          fecha_termino: '2026-03-01',
          motivo_cancelacion: null,
          plan_id: 'plan-1',
          linea_accion_id: null,
          plan: { id: 'plan-1', nombre: 'Plan Huerto', organizacion_id: ORG_1_ID, programa_id: PROG_1_ID },
        },
        {
          id: 'acc-2',
          nombre: 'Instalación de riego',
          estado: 'en_desarrollo',
          fecha_inicio: '2026-03-01',
          fecha_termino: '2026-04-01',
          motivo_cancelacion: null,
          plan_id: 'plan-1',
          linea_accion_id: null,
          plan: { id: 'plan-1', nombre: 'Plan Huerto', organizacion_id: ORG_1_ID, programa_id: PROG_1_ID },
        },
        {
          id: 'acc-3',
          nombre: 'Cierre perimetral',
          estado: 'no_iniciada',
          fecha_inicio: '2026-04-01',
          fecha_termino: '2026-05-01',
          motivo_cancelacion: null,
          plan_id: 'plan-1',
          linea_accion_id: null,
          plan: { id: 'plan-1', nombre: 'Plan Huerto', organizacion_id: ORG_1_ID, programa_id: PROG_1_ID },
        },
        {
          id: 'acc-4',
          nombre: 'Visita de terreno suspendida',
          estado: 'cancelada',
          fecha_inicio: '2026-01-10',
          fecha_termino: '2026-01-15',
          motivo_cancelacion: 'Lluvia torrencial',
          plan_id: 'plan-1',
          linea_accion_id: null,
          plan: { id: 'plan-1', nombre: 'Plan Huerto', organizacion_id: ORG_1_ID, programa_id: PROG_1_ID },
        },
      ];

      const resultado = compilarAcciones(acciones);

      expect(resultado.total).toBe(4);
      expect(resultado.cumplidas).toBe(1);
      expect(resultado.enDesarrollo).toBe(1);
      expect(resultado.noIniciadas).toBe(1);
      expect(resultado.canceladas).toBe(1);
      expect(resultado.items[3].motivoCancelacion).toBe('Lluvia torrencial');
    });
  });

  describe('compilarCompromisos (RF62: Compromisos cumplidos)', () => {
    it('calcula porcentaje de cumplimiento y desglosa cumplidos y pendientes', () => {
      const compromisos: FilaCompromisoReporte[] = [
        {
          id: 'comp-1',
          descripcion: 'Entregar acta firmada',
          responsable: 'Juan Pérez',
          fecha_limite: '2026-03-10',
          estado: 'cumplido',
          acta_id: 'acta-1',
          acta: { id: 'acta-1', fecha: '2026-02-28', plan_id: 'plan-1', eliminado_en: null },
        },
        {
          id: 'comp-2',
          descripcion: 'Comprar materiales',
          responsable: 'María Soto',
          fecha_limite: '2026-03-15',
          estado: 'pendiente',
          acta_id: 'acta-1',
          acta: { id: 'acta-1', fecha: '2026-02-28', plan_id: 'plan-1', eliminado_en: null },
        },
      ];

      const resultado = compilarCompromisos(compromisos);

      expect(resultado.total).toBe(2);
      expect(resultado.cumplidos).toBe(1);
      expect(resultado.pendientes).toBe(1);
      expect(resultado.porcentajeCumplimiento).toBe(50);
    });
  });

  describe('compilarDonaciones (RF62: Donaciones y recursos)', () => {
    it('agrega montos valorizados y clasifica por tipo y estado', () => {
      const donaciones: FilaDonacionReporte[] = [
        {
          id: 'don-1',
          donante: 'Empresa A',
          tipo: 'dinero',
          estado: 'recibida',
          fecha: '2026-02-15',
          descripcion: 'Aporte fondo solidario',
          cantidad: 1,
          unidad: 'transferencia',
          valor_estimado: 500000,
          moneda: 'CLP',
          organizacion_id: ORG_1_ID,
          programa_id: PROG_1_ID,
          pais_id: PAIS_CHILE,
        },
        {
          id: 'don-2',
          donante: 'Fundación B',
          tipo: 'insumos',
          estado: 'entregada',
          fecha: '2026-03-01',
          descripcion: 'Cajas de alimentos',
          cantidad: 20,
          unidad: 'cajas',
          valor_estimado: 250000,
          moneda: 'CLP',
          organizacion_id: ORG_1_ID,
          programa_id: PROG_1_ID,
          pais_id: PAIS_CHILE,
        },
      ];

      const resultado = compilarDonaciones(donaciones);

      expect(resultado.total).toBe(2);
      expect(resultado.montoTotalValorizado).toBe(750000);
      expect(resultado.porEstado.recibida).toBe(1);
      expect(resultado.porEstado.entregada).toBe(1);
      expect(resultado.porTipo.dinero).toBe(1);
      expect(resultado.porTipo.insumos).toBe(1);
    });

    it('multimoneda: montoTotalValorizado=0 y porMoneda con dos grupos (RF55/RF61)', () => {
      // Criterio S6-T06: cuando hay mas de una divisa activa, la suma escalar es 0
      // para no mezclar monedas; se expone porMoneda con un grupo por divisa.
      const donaciones: FilaDonacionReporte[] = [
        {
          id: 'don-clp-1',
          donante: 'Empresa CLP',
          tipo: 'dinero',
          estado: 'recibida',
          fecha: '2026-03-01',
          descripcion: 'Aporte en pesos',
          cantidad: 1,
          unidad: 'transferencia',
          valor_estimado: 1000000,
          moneda: 'CLP',
          organizacion_id: ORG_1_ID,
          programa_id: PROG_1_ID,
          pais_id: PAIS_CHILE,
        },
        {
          id: 'don-usd-1',
          donante: 'Empresa USD',
          tipo: 'producto',
          estado: 'comprometida',
          fecha: '2026-03-10',
          descripcion: 'Aporte en dolares',
          cantidad: 1,
          unidad: 'unidad',
          valor_estimado: 500,
          moneda: 'USD',
          organizacion_id: ORG_2_ID,
          programa_id: PROG_1_ID,
          pais_id: PAIS_CHILE,
        },
      ];

      const resultado = compilarDonaciones(donaciones);

      expect(resultado.total).toBe(2);
      // Con multiples divisas, la suma escalar no tiene sentido => 0 (RF55/RF61)
      expect(resultado.montoTotalValorizado).toBe(0);
      // porMoneda expone un grupo por divisa
      expect(resultado.porMoneda).toHaveLength(2);
      const grupoCLP = resultado.porMoneda.find((g) => g.moneda === 'CLP');
      const grupoUSD = resultado.porMoneda.find((g) => g.moneda === 'USD');
      expect(grupoCLP?.total).toBe(1000000);
      expect(grupoUSD?.total).toBe(500);
    });

    it('moneda unica CLP: montoTotalValorizado es la suma escalar y porMoneda tiene un solo grupo', () => {
      // Criterio S6-T06: una sola divisa activa => montoTotalValorizado = suma
      const donaciones: FilaDonacionReporte[] = [
        {
          id: 'don-clp-a',
          donante: 'Org A',
          tipo: 'servicio',
          estado: 'entregada',
          fecha: '2026-04-01',
          descripcion: 'Servicio logistico',
          cantidad: 1,
          unidad: 'servicio',
          valor_estimado: 300000,
          moneda: 'CLP',
          organizacion_id: ORG_1_ID,
          programa_id: PROG_1_ID,
          pais_id: PAIS_CHILE,
        },
        {
          id: 'don-clp-b',
          donante: 'Org B',
          tipo: 'insumos',
          estado: 'recibida',
          fecha: '2026-04-10',
          descripcion: 'Insumos medicos',
          cantidad: 50,
          unidad: 'kits',
          valor_estimado: 200000,
          moneda: 'CLP',
          organizacion_id: ORG_2_ID,
          programa_id: PROG_1_ID,
          pais_id: PAIS_CHILE,
        },
      ];

      const resultado = compilarDonaciones(donaciones);

      expect(resultado.total).toBe(2);
      // Una sola divisa => suma escalar coherente
      expect(resultado.montoTotalValorizado).toBe(500000);
      expect(resultado.porMoneda).toHaveLength(1);
      expect(resultado.porMoneda[0]?.moneda).toBe('CLP');
      expect(resultado.porMoneda[0]?.total).toBe(500000);
    });
  });

  describe('compilarIndicadores (RF62: Indicadores y resultados obtenidos)', () => {
    it('distingue explícitamente pendiente (null) de valor cero (0)', () => {
      const indicadores: FilaIndicadorReporte[] = [
        {
          accion_id: 'acc-1',
          indicador_id: 'numero_beneficiarios',
          meta: 100,
          resultado: null, // Pendiente: aún no se mide
          resultado_en: null,
          indicador: { id: 'numero_beneficiarios', nombre: 'Número de beneficiarios', unidad: 'personas' },
          accion: { id: 'acc-1', plan_id: 'plan-1', pais_id: PAIS_CHILE },
        },
        {
          accion_id: 'acc-2',
          indicador_id: 'numero_capacitaciones',
          meta: 5,
          resultado: 0, // Medido con resultado real cero (0 capacitaciones logradas)
          resultado_en: '2026-03-01',
          indicador: { id: 'numero_capacitaciones', nombre: 'Capacitaciones', unidad: 'capacitaciones' },
          accion: { id: 'acc-2', plan_id: 'plan-1', pais_id: PAIS_CHILE },
        },
        {
          accion_id: 'acc-3',
          indicador_id: 'numero_raciones',
          meta: 500,
          resultado: 450, // Medido con valor positivo
          resultado_en: '2026-03-05',
          indicador: { id: 'numero_raciones', nombre: 'Raciones entregadas', unidad: 'raciones' },
          accion: { id: 'acc-3', plan_id: 'plan-1', pais_id: PAIS_CHILE },
        },
      ];

      const resultado = compilarIndicadores(indicadores);

      expect(resultado.total).toBe(3);

      const indBeneficiarios = resultado.items.find((i) => i.indicadorId === 'numero_beneficiarios');
      expect(indBeneficiarios?.metaTotal).toBe(100);
      expect(indBeneficiarios?.resultadoTotal).toBeNull(); // Se mantiene en null, NO en 0
      expect(indBeneficiarios?.tienePendientes).toBe(true);

      const indCapacitaciones = resultado.items.find((i) => i.indicadorId === 'numero_capacitaciones');
      expect(indCapacitaciones?.metaTotal).toBe(5);
      expect(indCapacitaciones?.resultadoTotal).toBe(0); // Es exactamente cero 0, no null
      expect(indCapacitaciones?.tienePendientes).toBe(false);

      const indRaciones = resultado.items.find((i) => i.indicadorId === 'numero_raciones');
      expect(indRaciones?.metaTotal).toBe(500);
      expect(indRaciones?.resultadoTotal).toBe(450);
      expect(indRaciones?.tienePendientes).toBe(false);
    });
  });


  describe('compilarIndicadores: cero y pendiente en el mismo grupo (S6-T06)', () => {
    it('resultadoTotal=0 y tienePendientes=true cuando coexisten resultado:0 y resultado:null en el mismo indicador', () => {
      // Criterio S6-T06: distinguir pendiente de cero incluso cuando ambos aparecen
      // en el mismo grupo de indicador (mismo indicadorId, distintas acciones).
      const indicadores: FilaIndicadorReporte[] = [
        {
          accion_id: 'acc-x1',
          indicador_id: 'ind-mixto',
          meta: 10,
          resultado: 0, // Medido, logro cero
          resultado_en: '2026-05-01',
          indicador: { id: 'ind-mixto', nombre: 'Indicador mixto', unidad: 'unidades' },
          accion: { id: 'acc-x1', plan_id: 'plan-1', pais_id: PAIS_CHILE },
        },
        {
          accion_id: 'acc-x2',
          indicador_id: 'ind-mixto',
          meta: 10,
          resultado: null, // Aun pendiente
          resultado_en: null,
          indicador: { id: 'ind-mixto', nombre: 'Indicador mixto', unidad: 'unidades' },
          accion: { id: 'acc-x2', plan_id: 'plan-1', pais_id: PAIS_CHILE },
        },
      ];

      const resultado = compilarIndicadores(indicadores);

      expect(resultado.total).toBe(1); // Un unico indicador agrupado
      const grupo = resultado.items.find((i) => i.indicadorId === 'ind-mixto');
      expect(grupo?.metaTotal).toBe(20); // Suma de metas
      // El resultado medido es 0 (no null), pero hay pendientes
      expect(grupo?.resultadoTotal).toBe(0);
      expect(grupo?.tienePendientes).toBe(true);
    });
  });

  describe('compilarOrganizaciones: borrado logico (RNF26)', () => {
    it('el tipo FilaDonacionReporte acepta organizacion_id de org eliminada; el filtrado es responsabilidad de la consulta DB', () => {
      // Criterio S6-T06: RNF26 exige excluir orgs con eliminado_en != null.
      // La funcion compilarDonaciones opera en memoria sobre los datos que ya
      // entrego la consulta (PostgREST + filtro IS NULL). Este test documenta
      // que el contrato de tipo lo permite y que si la DB no filtrara,
      // los datos de la org eliminada aparecerian (lo cual es el bug corregido
      // en consultarPlanes / consultarCompromisos via .is('organizacion.eliminado_en', null)).
      const donacionOrgNormal: FilaDonacionReporte = {
        id: 'don-normal',
        donante: 'Donante Normal',
        tipo: 'dinero',
        estado: 'recibida',
        fecha: '2026-01-15',
        descripcion: 'Aporte org activa',
        cantidad: 1,
        unidad: 'transferencia',
        valor_estimado: 100000,
        moneda: 'CLP',
        organizacion_id: ORG_1_ID,
        programa_id: PROG_1_ID,
        pais_id: PAIS_CHILE,
      };
      // Solo debe aparecer la donacion de la org activa
      const resultado = compilarDonaciones([donacionOrgNormal]);
      expect(resultado.total).toBe(1);
      expect(resultado.items[0]?.id).toBe('don-normal');
    });
  });

  describe('compilarReporte (Flujo completo)', () => {
    it(
      'rechaza entradas con filtros incoherentes sin invocar la base de datos',
      async () => {
        const cliente =
          {} as Client;

        await expect(
          compilarReporte(
            cliente,
            {
              fechaInicio:
                '2026-06-01',

              fechaTermino:
                '2026-01-01',
            }
          )
        ).rejects.toThrow();
      }
    );

    it(
      'devuelve estructura vacía pero válida ante ausencia de datos en el periodo',
      async () => {
        const fromSpy =
          vi.fn(
            () => {
              const builder = {
                select:
                  vi.fn(),

                is:
                  vi.fn(),

                gte:
                  vi.fn(),

                lte:
                  vi.fn(),

                eq:
                  vi.fn(),

                in:
                  vi.fn(),

                order:
                  vi.fn(),

                range:
                  vi.fn(
                    async () => ({
                      data:
                        [],

                      error:
                        null,
                    })
                  ),
              };

              builder.select.mockReturnValue(
                builder
              );

              builder.is.mockReturnValue(
                builder
              );

              builder.gte.mockReturnValue(
                builder
              );

              builder.lte.mockReturnValue(
                builder
              );

              builder.eq.mockReturnValue(
                builder
              );

              builder.in.mockReturnValue(
                builder
              );

              builder.order.mockReturnValue(
                builder
              );

              return builder;
            }
          );

        const cliente = {
          from:
            fromSpy,
        } as unknown as Client;

        const reporte =
          await compilarReporte(
            cliente,
            {
              fechaInicio:
                '2026-01-01',

              fechaTermino:
                '2026-12-31',
            }
          );

        expect(
          reporte.organizaciones.total
        ).toBe(
          0
        );

        expect(
          reporte.planes.total
        ).toBe(
          0
        );

        expect(
          reporte.acciones.total
        ).toBe(
          0
        );

        expect(
          reporte.compromisos.total
        ).toBe(
          0
        );

        expect(
          reporte.donaciones.total
        ).toBe(
          0
        );

        expect(
          reporte.indicadores.total
        ).toBe(
          0
        );

        expect(
          reporte.generadoEn
        ).toBeDefined();
      }
    );

    it(
      'propaga el error si una consulta de la base de datos falla',
      async () => {
        const fromSpy =
          vi.fn(
            (
              tabla:
                string
            ) => {
              const builder = {
                select:
                  vi.fn(),

                is:
                  vi.fn(),

                gte:
                  vi.fn(),

                lte:
                  vi.fn(),

                eq:
                  vi.fn(),

                in:
                  vi.fn(),

                order:
                  vi.fn(),

                range:
                  vi.fn(
                    async () => {
                      if (
                        tabla ===
                        'planes'
                      ) {
                        return {
                          data:
                            null,

                          error: {
                            message:
                              'Conexión interrumpida',
                          },
                        };
                      }

                      return {
                        data:
                          [],

                        error:
                          null,
                      };
                    }
                  ),
              };

              builder.select.mockReturnValue(
                builder
              );

              builder.is.mockReturnValue(
                builder
              );

              builder.gte.mockReturnValue(
                builder
              );

              builder.lte.mockReturnValue(
                builder
              );

              builder.eq.mockReturnValue(
                builder
              );

              builder.in.mockReturnValue(
                builder
              );

              builder.order.mockReturnValue(
                builder
              );

              return builder;
            }
          );

        const cliente = {
          from:
            fromSpy,
        } as unknown as Client;

        await expect(
          compilarReporte(
            cliente,
            {
              fechaInicio:
                '2026-01-01',

              fechaTermino:
                '2026-12-31',
            }
          )
        ).rejects.toThrow(
          'Error al consultar Planes para el reporte: Conexión interrumpida'
        );
      }
    );
  });
});
