import { describe, it, expect, vi } from 'vitest';
import {
  listarCompromisosPorActa,
  listarCompromisosPorAccion,
  listarCompromisos,
  obtenerCompromisoDetalle,
} from './queries';

describe('compromisos/queries (HU17, RF43-RF45, RF82)', () => {
  it('listarCompromisosPorActa devuelve la lista por acta', async () => {
    const mock = [{ id: 'c1', descripcion: 'Compromiso 1' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await listarCompromisosPorActa(client, 'acta-1');
    expect(res).toEqual(mock);
  });

  it('listarCompromisosPorActa lanza error si falla la consulta', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: null, error: { message: 'db error' } }),
      }),
    } as any;

    await expect(listarCompromisosPorActa(client, 'acta-1')).rejects.toThrow(
      'No se pudieron cargar los Compromisos'
    );
  });

  it('listarCompromisosPorAccion devuelve la lista por acción', async () => {
    const mock = [{ id: 'c2', descripcion: 'Compromiso 2' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await listarCompromisosPorAccion(client, 'accion-1');
    expect(res).toEqual(mock);
  });

  it('listarCompromisosPorAccion lanza error si falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: null, error: { message: 'db error' } }),
      }),
    } as any;

    await expect(listarCompromisosPorAccion(client, 'accion-1')).rejects.toThrow(
      'No se pudieron cargar los Compromisos'
    );
  });

  it('listarCompromisos devuelve todos los compromisos visibles ordenados', async () => {
    const mock = [{ id: 'c1' }, { id: 'c2' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: mock, error: null }),
        }),
      }),
    } as any;

    const res = await listarCompromisos(client);
    expect(res).toEqual(mock);
  });

  it('obtenerCompromisoDetalle devuelve null si no existe el compromiso', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as any;

    const res = await obtenerCompromisoDetalle(client, 'no-existe');
    expect(res).toBeNull();
  });

  it('obtenerCompromisoDetalle devuelve el compromiso con origen acta y acción', async () => {
    const compromisoMock = {
      id: 'c1',
      acta_id: 'acta-1',
      accion_id: 'accion-1',
      descripcion: 'Detalle',
    };
    const actaMock = { id: 'acta-1', objetivo: 'Reunión' };
    const accionMock = { id: 'accion-1', nombre: 'Taller' };

    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'compromisos') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: compromisoMock, error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: actaMock, error: null }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: accionMock, error: null }),
          };
        }
        return {};
      }),
    } as any;

    const res = await obtenerCompromisoDetalle(client, 'c1');
    expect(res).toEqual({
      compromiso: compromisoMock,
      acta: actaMock,
      accion: accionMock,
    });
  });

  it('obtenerCompromisoDetalle lanza error si falla la consulta del compromiso', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: 'err' } }),
      }),
    } as any;

    await expect(obtenerCompromisoDetalle(client, 'c1')).rejects.toThrow(
      'No se pudo cargar el Compromiso'
    );
  });
});
