import { describe, it, expect, vi } from 'vitest';
import {
  prepararAccion,
  listarAccionesPorPlan,
  obtenerAccion,
  listarResponsablesAccion,
  listarLineasAccion,
} from './queries';

describe('acciones/queries (RF16-RF20, RF80)', () => {
  it('prepararAccion calcula urgencia y vencida respetando la zona horaria del país', () => {
    const accion = {
      id: 'acc-1',
      estado: 'en_progreso' as const,
      fecha_termino: '2026-11-10',
      pais: { zona_horaria: 'America/Santiago' },
    } as any;

    const res = prepararAccion(accion, new Date('2026-11-11T12:00:00Z'));
    expect(res.vencida).toBe(true);
    expect(res.urgencia).toBe('rojo');
  });

  it('listarAccionesPorPlan devuelve acciones enriquecidas con responsable y urgencia', async () => {
    const accionesCrudas = [
      {
        id: 'acc-1',
        plan_id: 'plan-1',
        responsable_id: 'u1',
        estado: 'en_progreso',
        fecha_termino: '2026-12-01',
        pais: { zona_horaria: 'America/Santiago' },
        linea_accion: null,
      },
    ];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: accionesCrudas, error: null }),
        }),
      }),
      rpc: vi.fn().mockResolvedValue({
        data: [{ id: 'u1', nombre: 'Carlos Coordinador' }],
        error: null,
      }),
    } as any;

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
    try {
      const res = await listarAccionesPorPlan(client, 'plan-1');
      expect(res).toHaveLength(1);
      expect(res[0].responsable).toEqual({ id: 'u1', nombre: 'Carlos Coordinador' });
      expect(res[0].vencida).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('obtenerAccion devuelve null si la acción no existe', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as any;

    const res = await obtenerAccion(client, 'no-existe');
    expect(res).toBeNull();
  });

  it('obtenerAccion resuelve responsable cuando existe la acción', async () => {
    const accionCruda = {
      id: 'acc-1',
      responsable_id: 'u1',
      estado: 'completada',
      fecha_termino: '2026-10-01',
      pais: { zona_horaria: 'America/Santiago' },
    };

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: accionCruda, error: null }),
      }),
      rpc: vi.fn().mockResolvedValue({
        data: [{ id: 'u1', nombre: 'Carlos' }],
        error: null,
      }),
    } as any;

    const res = await obtenerAccion(client, 'acc-1');
    expect(res).not.toBeNull();
    expect(res?.responsable?.nombre).toBe('Carlos');
  });

  it('listarResponsablesAccion devuelve coordinadores activos del país', async () => {
    const perfiles = [{ id: 'u1', nombre: 'Ana' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: perfiles, error: null }),
      }),
    } as any;

    const res = await listarResponsablesAccion(client, 'pais-1');
    expect(res).toEqual([{ id: 'u1', nombre: 'Ana' }]);
  });

  it('listarLineasAccion filtra líneas archivadas salvo la actual', async () => {
    const lineas = [
      { id: 'l1', nombre: 'Línea 1', eliminado_en: null },
      { id: 'l2', nombre: 'Línea 2 (archivada)', eliminado_en: '2026-01-01' },
      { id: 'l3', nombre: 'Línea 3 (otra archivada)', eliminado_en: '2026-01-01' },
    ];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: lineas, error: null }),
        }),
      }),
    } as any;

    // Con lineaActualId = 'l2', conserva l1 y l2, pero descarta l3
    const res = await listarLineasAccion(client, 'prog-1', 'l2');
    expect(res).toEqual([
      { id: 'l1', nombre: 'Línea 1', archivada: false },
      { id: 'l2', nombre: 'Línea 2 (archivada)', archivada: true },
    ]);
  });
});
