import { describe, it, expect, vi } from 'vitest';
import { listarCatalogo, listarIndicadoresDeAccion, listarMetasPorPais } from './queries';

describe('indicadores/queries (RF50, RF51)', () => {
  it('listarCatalogo devuelve indicadores ordenados', async () => {
    const mock = [{ id: '1', nombre: 'Raciones' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await listarCatalogo(client);
    expect(res).toEqual(mock);
  });

  it('listarIndicadoresDeAccion devuelve asignaciones con indicador relacionado', async () => {
    const mock = [{ accion_id: 'a1', indicador_id: 'i1', meta: 10 }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await listarIndicadoresDeAccion(client, 'a1');
    expect(res).toEqual(mock);
  });

  it('listarMetasPorPais filtra por país y acción vigente', async () => {
    const mockDb = [
      { indicador_id: 'i1', meta: 50, resultado: 25, accion: { pais_id: 'p1', eliminado_en: null } },
    ];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({ data: mockDb, error: null }),
      }),
    } as any;

    const res = await listarMetasPorPais(client, 'p1');
    expect(res).toEqual([{ indicador_id: 'i1', meta: 50, resultado: 25 }]);
  });

  it('continúa después del límite de PostgREST y conserva cero y resultados pendientes', async () => {
    const fila = { indicador_id: 'numero_beneficiarios', meta: 10, resultado: null };
    const ultima = { indicador_id: 'numero_beneficiarios', meta: 20, resultado: 0 };
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn()
        .mockResolvedValueOnce({ data: Array.from({ length: 1000 }, () => fila), error: null })
        .mockResolvedValueOnce({ data: [ultima], error: null }),
    };
    const supabase = { from: vi.fn().mockReturnValue(query) } as unknown as Parameters<typeof listarMetasPorPais>[0];

    const metas = await listarMetasPorPais(supabase, 'pais-activo');

    expect(metas).toHaveLength(1001);
    expect(metas[0]).toEqual(fila);
    expect(metas[1000]).toEqual(ultima);
    expect(query.range.mock.calls).toEqual([[0, 999], [1000, 1999]]);
    expect(query.order.mock.calls).toEqual([['accion_id'], ['indicador_id'], ['accion_id'], ['indicador_id']]);
    expect(query.eq).toHaveBeenCalledWith('accion.pais_id', 'pais-activo');
    expect(query.is).toHaveBeenCalledWith('accion.eliminado_en', null);
  });
});
