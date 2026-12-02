import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import {
  esReporteVacio,
  exportarReportePdf,
  registrarExportacionReporte,
  ErrorReporteVacio,
  ErrorExportacionReporte,
} from './mutations';
import type { ReporteCompilado } from './compilacion';

type Client = SupabaseClient<Database>;

function crearReporteMock(vacio = false): ReporteCompilado {
  return {
    generadoEn: '2026-10-22T12:00:00.000Z',
    filtros: {
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-12-31',
      paisId: null,
      organizacionId: null,
      programaId: null,
    },
    organizaciones: {
      total: vacio ? 0 : 1,
      totalBeneficiarios: vacio ? 0 : 50,
      items: vacio
        ? []
        : [
            {
              id: 'org-1',
              nombre: 'Comedor Esperanza',
              tipo: 'comedor_solidario_merendero',
              region: 'Metropolitana',
              comuna: 'Santiago',
              beneficiariosAtendidos: 50,
              estado: 'activa',
            },
          ],
    },
    planes: {
      total: vacio ? 0 : 1,
      activos: vacio ? 0 : 1,
      historicos: 0,
      avancePromedio: vacio ? 0 : 100,
      items: vacio
        ? []
        : [
            {
              id: 'plan-1',
              nombre: 'Plan Invierno',
              organizacionId: 'org-1',
              organizacionNombre: 'Comedor Esperanza',
              programaId: 'prog-1',
              programaNombre: 'Nutrición',
              fechaInicio: '2026-01-01',
              fechaTermino: '2026-06-30',
              avance: 100,
              totalAcciones: 1,
              accionesCumplidas: 1,
            },
          ],
    },
    acciones: {
      total: vacio ? 0 : 1,
      cumplidas: vacio ? 0 : 1,
      enDesarrollo: 0,
      noIniciadas: 0,
      canceladas: 0,
      items: vacio
        ? []
        : [
            {
              id: 'acc-1',
              planId: 'plan-1',
              planNombre: 'Plan Invierno',
              nombre: 'Entrega Raciones',
              estado: 'cumplida',
              fechaInicio: '2026-01-01',
              fechaTermino: '2026-02-01',
              lineaAccionNombre: null,
              motivoCancelacion: null,
            },
          ],
    },
    compromisos: {
      total: 0,
      cumplidos: 0,
      pendientes: 0,
      porcentajeCumplimiento: 0,
      items: [],
    },
    donaciones: {
      total: 0,
      porMoneda: [],
      montoTotalValorizado: 0,
      porEstado: { comprometida: 0, recibida: 0, entregada: 0, cerrada: 0 },
      porTipo: { dinero: 0, producto: 0, servicio: 0, insumos: 0, otro: 0 },
      items: [],
    },
    indicadores: {
      total: 0,
      items: [],
    },
  };
}

describe('S5-T05: mutations.ts (Auditoría de exportación y flujo de reporte)', () => {
  describe('esReporteVacio', () => {
    it('detecta correctamente cuando un reporte carece de registros', () => {
      const vacio = crearReporteMock(true);
      expect(esReporteVacio(vacio)).toBe(true);
    });

    it('devuelve false si existe al menos una organización o plan', () => {
      const conDatos = crearReporteMock(false);
      expect(esReporteVacio(conDatos)).toBe(false);
    });
  });

  describe('registrarExportacionReporte', () => {
    it('rechaza filtros con fechas invertidas sin invocar la base de datos', async () => {
      const rpcSpy = vi.fn();
      const cliente = { rpc: rpcSpy } as unknown as Client;

      await expect(
        registrarExportacionReporte(cliente, {
          fechaInicio: '2026-12-31',
          fechaTermino: '2026-01-01',
        })
      ).rejects.toThrow();

      expect(rpcSpy).not.toHaveBeenCalled();
    });

    it('invoca el RPC registrar_exportacion_reporte con los filtros tipados', async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
        data: 'audit-uuid-1234',
        error: null,
      });
      const cliente = { rpc: rpcSpy } as unknown as Client;

      const resultado = await registrarExportacionReporte(
        cliente,
        {
          fechaInicio: '2026-01-01',
          fechaTermino: '2026-06-30',
        },
        'interno'
      );

      expect(resultado).toEqual({ id: 'audit-uuid-1234' });
      expect(rpcSpy).toHaveBeenCalledWith('registrar_exportacion_reporte', {
        p_filtros: {
          fechaInicio: '2026-01-01',
          fechaTermino: '2026-06-30',
        },
        p_tipo: 'interno',
      });
    });

    it('encapsula los errores de base de datos en ErrorExportacionReporte', async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Fallo de permisos RLS' },
      });
      const cliente = { rpc: rpcSpy } as unknown as Client;

      await expect(
        registrarExportacionReporte(cliente, {
          fechaInicio: '2026-01-01',
          fechaTermino: '2026-06-30',
        })
      ).rejects.toThrow(ErrorExportacionReporte);
    });
  });

  describe('exportarReportePdf (Flujo atómico y exclusión de falsos éxitos)', () => {
    it('aborta y arroja ErrorReporteVacio si el período no contiene datos (Gate 5)', async () => {
      const rpcSpy = vi.fn();
      // Mock de cliente que devuelve arreglo vacío para todas las entidades
      const fromSpy = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({ data: [], error: null }),
      }));

      const cliente = {
        from: fromSpy,
        rpc: rpcSpy,
      } as unknown as Client;

      await expect(
        exportarReportePdf(cliente, {
          fechaInicio: '2026-01-01',
          fechaTermino: '2026-12-31',
        })
      ).rejects.toThrow(ErrorReporteVacio);

      // Verificación crítica: NO se auditó un evento exitoso si no hubo datos ni PDF
      expect(rpcSpy).not.toHaveBeenCalled();
    });
  });
});
