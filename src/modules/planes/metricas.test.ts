import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { contarOrganizacionesPorPais } from '@/modules/organizaciones/queries';
import { obtenerMetricasPlanes, obtenerMetricasDashboard } from './queries';

type Client = SupabaseClient<Database>;

const PAIS_CHILE = '00000000-0000-0000-0000-0000000000c1';
const ORG_ACTIVA_ID = '30000000-0000-4000-8000-000000000001';
const ORG_HISTORICA_ID = '30000000-0000-4000-8000-000000000002';
const PROGRAMA_ID = '40000000-0000-4000-8000-000000000001';

describe('S4-T05: Métricas y consultas agregadas por país', () => {
  describe('contarOrganizacionesPorPais (RF17, RF26)', () => {
    it('separa organizaciones activas de históricas según sus estados definidos', async () => {
      const fromSpy = vi.fn((tabla: string) => {
        expect(tabla).toBe('organizaciones');
        let estadoFiltro: string | undefined;

        const builder: Record<string, unknown> = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn((col: string, val: string) => {
            if (col === 'estado') estadoFiltro = val;
            return builder;
          }),
          is: vi.fn().mockReturnThis(),
        };

        builder.then = (resolve: (val: unknown) => unknown) => {
          if (estadoFiltro === 'activa') {
            return Promise.resolve({ count: 5, error: null }).then(resolve);
          }
          if (estadoFiltro === 'historica') {
            return Promise.resolve({ count: 2, error: null }).then(resolve);
          }
          return Promise.resolve({ count: 0, error: null }).then(resolve);
        };

        return builder;
      });

      const cliente = { from: fromSpy } as unknown as Client;
      const conteos = await contarOrganizacionesPorPais(cliente, PAIS_CHILE);

      expect(conteos).toEqual({
        activas: 5,
        historicas: 2,
        total: 7,
      });
    });

    it('devuelve ceros ante país sin organizaciones sin arrojar error', async () => {
      const fromSpy = vi.fn(() => {
        const builder: Record<string, unknown> = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
        };
        builder.then = (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ count: 0, error: null }).then(resolve);
        return builder;
      });

      const cliente = { from: fromSpy } as unknown as Client;
      const conteos = await contarOrganizacionesPorPais(cliente, '00000000-0000-0000-0000-999999999999');

      expect(conteos).toEqual({
        activas: 0,
        historicas: 0,
        total: 0,
      });
    });

    it('propaga el error si la consulta a la base de datos falla (sin ocultar errores)', async () => {
      const fromSpy = vi.fn(() => {
        const builder: Record<string, unknown> = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
        };
        builder.then = (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ count: null, error: new Error('Error de conexión con PostgreSQL') }).then(resolve);
        return builder;
      });

      const cliente = { from: fromSpy } as unknown as Client;
      await expect(contarOrganizacionesPorPais(cliente, PAIS_CHILE)).rejects.toThrow(
        'Error de conexión con PostgreSQL'
      );
    });
  });

  describe('obtenerMetricasPlanes (RF17, RF36, RF74)', () => {
    it('el contrato tipado incluye nombres de Organización y Programa por Plan (RF74)', async () => {
      const datosSimulados = [
        {
          id: '50000000-0000-4000-8000-000000000001',
          nombre: 'Plan Invierno',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Comedor La Esperanza', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Espacios con Valor', estado: 'activo' },
          responsable: { id: 'usr-1', nombre: 'Coordinador CL' },
          acciones: [
            { id: 'acc-1', estado: 'cumplida', eliminado_en: null },
            { id: 'acc-2', estado: 'en_desarrollo', eliminado_en: null },
          ],
        },
      ];

      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: datosSimulados, error: null }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      const metricas = await obtenerMetricasPlanes(cliente, PAIS_CHILE);

      expect(metricas.planes).toHaveLength(1);
      const plan = metricas.planes[0];
      expect(plan.organizacion.nombre).toBe('Comedor La Esperanza');
      expect(plan.programa.nombre).toBe('Espacios con Valor');
      expect(plan.esActivo).toBe(true);
      expect(plan.avance).toBe(50);
      expect(plan.totalAcciones).toBe(2);
      expect(plan.accionesCumplidas).toBe(1);
      expect(plan.accionesCanceladas).toBe(0);
    });

    it('separa Planes activos de históricos según el estado de la Organización', async () => {
      const datosSimulados = [
        {
          id: '50000000-0000-4000-8000-000000000001',
          nombre: 'Plan Activo 1',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org Activa', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Programa 1', estado: 'activo' },
          acciones: [{ id: 'acc-1', estado: 'cumplida', eliminado_en: null }],
        },
        {
          id: '50000000-0000-4000-8000-000000000002',
          nombre: 'Plan Histórico 2',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_HISTORICA_ID, nombre: 'Org Histórica', estado: 'historica' },
          programa: { id: PROGRAMA_ID, nombre: 'Programa 1', estado: 'activo' },
          acciones: [{ id: 'acc-2', estado: 'cumplida', eliminado_en: null }],
        },
      ];

      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: datosSimulados, error: null }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      const metricas = await obtenerMetricasPlanes(cliente, PAIS_CHILE);

      expect(metricas.planesActivos).toBe(1);
      expect(metricas.planesHistoricos).toBe(1);
      expect(metricas.totalPlanes).toBe(2);
    });

    it('el avance reutiliza la fórmula aprobada: devuelve 0 % sin Acciones y excluye canceladas', async () => {
      const datosSimulados = [
        {
          id: '50000000-0000-4000-8000-000000000001',
          nombre: 'Plan Sin Acciones',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org 1', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Prog 1', estado: 'activo' },
          acciones: [],
        },
        {
          id: '50000000-0000-4000-8000-000000000002',
          nombre: 'Plan Solo Canceladas',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org 1', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Prog 1', estado: 'activo' },
          acciones: [{ id: 'acc-c1', estado: 'cancelada', eliminado_en: null }],
        },
      ];

      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: datosSimulados, error: null }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      const metricas = await obtenerMetricasPlanes(cliente, PAIS_CHILE);

      // Sin acciones computables da 0 %
      expect(metricas.porcentajeAvance).toBe(0);
      expect(metricas.planes[0].avance).toBe(0);
      expect(metricas.planes[1].avance).toBe(0);
    });

    it('el avance da 100 % con todas cumplidas y maneja estados mezclados', async () => {
      const datosSimulados = [
        {
          id: '50000000-0000-4000-8000-000000000001',
          nombre: 'Plan Cumplido',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org 1', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Prog 1', estado: 'activo' },
          acciones: [
            { id: 'a1', estado: 'cumplida', eliminado_en: null },
            { id: 'a2', estado: 'cancelada', eliminado_en: null }, // no debe penalizar
          ],
        },
      ];

      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: datosSimulados, error: null }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      const metricas = await obtenerMetricasPlanes(cliente, PAIS_CHILE);

      expect(metricas.porcentajeAvance).toBe(100);
      expect(metricas.planes[0].avance).toBe(100);
    });

    it('múltiples Planes para una misma combinación Organización-Programa no duplican resultados', async () => {
      // Caso RF103: una organización puede tener más de un plan para el mismo programa
      const datosSimulados = [
        {
          id: 'plan-1',
          nombre: 'Plan Huerto Fase 1',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org Multilateral', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Huertos Comunitarios', estado: 'activo' },
          acciones: [{ id: 'acc-1', estado: 'cumplida', eliminado_en: null }],
        },
        {
          id: 'plan-2',
          nombre: 'Plan Huerto Fase 2',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org Multilateral', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Huertos Comunitarios', estado: 'activo' },
          acciones: [{ id: 'acc-2', estado: 'en_desarrollo', eliminado_en: null }],
        },
        {
          id: 'plan-3',
          nombre: 'Plan Huerto Fase 3',
          pais_id: PAIS_CHILE,
          organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org Multilateral', estado: 'activa' },
          programa: { id: PROGRAMA_ID, nombre: 'Huertos Comunitarios', estado: 'activo' },
          acciones: [{ id: 'acc-3', estado: 'no_iniciada', eliminado_en: null }],
        },
      ];

      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: datosSimulados, error: null }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      const metricas = await obtenerMetricasPlanes(cliente, PAIS_CHILE);

      // Los 3 planes se listan como entidades individuales sin multiplicar filas extrañas
      expect(metricas.totalPlanes).toBe(3);
      expect(metricas.planesActivos).toBe(3);
      expect(metricas.planes).toHaveLength(3);
      // 1 cumplida de 3 computables = 33%
      expect(metricas.porcentajeAvance).toBe(33);
    });

    it('devuelve resultados definidos en ceros ante país sin planes', async () => {
      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: [], error: null }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      const metricas = await obtenerMetricasPlanes(cliente, '00000000-0000-0000-0000-999999999999');

      expect(metricas).toEqual({
        paisId: '00000000-0000-0000-0000-999999999999',
        planesActivos: 0,
        planesHistoricos: 0,
        totalPlanes: 0,
        porcentajeAvance: 0,
        planes: [],
      });
    });

    it('lanza error sin ocultarlo si Supabase devuelve error', async () => {
      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: null, error: { message: 'Fallo de RLS o red' } }).then(resolve),
      }));

      const cliente = { from: fromSpy } as unknown as Client;
      await expect(obtenerMetricasPlanes(cliente, PAIS_CHILE)).rejects.toThrow(
        'No se pudieron cargar las métricas de Planes'
      );
    });
  });

  describe('obtenerMetricasDashboard (RF16, RF17)', () => {
    it('consolida métricas de organizaciones y planes en una única estructura', async () => {
      const fromSpy = vi.fn((tabla: string) => {
        if (tabla === 'organizaciones') {
          let estado: string | undefined;
          const builder: Record<string, unknown> = {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn((col: string, val: string) => {
              if (col === 'estado') estado = val;
              return builder;
            }),
            is: vi.fn().mockReturnThis(),
            then: (resolve: (val: unknown) => unknown) =>
              Promise.resolve({ count: estado === 'activa' ? 8 : 3, error: null }).then(resolve),
          };
          return builder;
        }

        // tabla 'planes'
        return {
          select: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          then: (resolve: (val: unknown) => unknown) =>
            Promise.resolve({
              data: [
                {
                  id: 'plan-1',
                  nombre: 'Plan A',
                  pais_id: PAIS_CHILE,
                  organizacion: { id: ORG_ACTIVA_ID, nombre: 'Org A', estado: 'activa' },
                  programa: { id: PROGRAMA_ID, nombre: 'Prog A', estado: 'activo' },
                  acciones: [
                    { id: 'acc-1', estado: 'cumplida', eliminado_en: null },
                    { id: 'acc-2', estado: 'en_desarrollo', eliminado_en: null },
                  ],
                },
              ],
              error: null,
            }).then(resolve),
        };
      });

      const cliente = { from: fromSpy } as unknown as Client;
      const dashboard = await obtenerMetricasDashboard(cliente, PAIS_CHILE);

      expect(dashboard).toEqual({
        paisId: PAIS_CHILE,
        organizacionesActivas: 8,
        organizacionesHistoricas: 3,
        planesActivos: 1,
        planesHistoricos: 0,
        porcentajeAvance: 50,
        planes: expect.arrayContaining([
          expect.objectContaining({
            id: 'plan-1',
            nombre: 'Plan A',
            avance: 50,
            esActivo: true,
          }),
        ]),
      });
    });

    it('funciona cuando paisId es nulo (consulta multipaís autorizada por RLS)', async () => {
      const fromSpy = vi.fn((tabla: string) => {
        if (tabla === 'organizaciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            then: (resolve: (val: unknown) => unknown) =>
              Promise.resolve({ count: 2, error: null }).then(resolve),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          then: (resolve: (val: unknown) => unknown) =>
            Promise.resolve({ data: [], error: null }).then(resolve),
        };
      });

      const cliente = { from: fromSpy } as unknown as Client;
      const dashboard = await obtenerMetricasDashboard(cliente, null);

      expect(dashboard.paisId).toBeNull();
      expect(dashboard.organizacionesActivas).toBe(2);
      expect(dashboard.planesActivos).toBe(0);
      expect(dashboard.porcentajeAvance).toBe(0);
    });
  });
});
