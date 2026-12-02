import { describe, it, expect, vi } from 'vitest';
import {
  crearCompromiso,
  crearMultiplesCompromisos,
  actualizarCompromiso,
  cambiarEstadoCompromiso,
} from './mutations';

vi.mock('@/lib/concurrencia', () => ({
  actualizarConVersion: vi.fn().mockResolvedValue(2),
}));

describe('compromisos/mutations (HU17, RF44, RNF22)', () => {
  it('crearCompromiso resuelve pais_id desde el acta y lo inserta', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { pais_id: 'pais-cl' }, error: null }),
          };
        }
        if (tabla === 'compromisos') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'c1', version: 1 }, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await crearCompromiso(client, {
      acta_id: 'acta-1',
      descripcion: 'Entregar acta',
      responsable: 'Carlos',
      contacto: 'carlos@test.cl',
      version: 1,
      fecha_limite: '2026-12-01',
      estado: 'pendiente',
    });

    expect(res).toEqual({ id: 'c1', version: 1 });
  });

  it('crearCompromiso resuelve pais_id desde la acción cuando no hay acta', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { pais_id: 'pais-ar' }, error: null }),
          };
        }
        if (tabla === 'compromisos') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'c2', version: 1 }, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await crearCompromiso(client, {
      accion_id: 'acc-1',
      descripcion: 'Comprar materiales',
      responsable: 'Marta',
      contacto: 'marta@test.cl',
      version: 1,
      fecha_limite: '2026-12-01',
      estado: 'pendiente',
    });

    expect(res).toEqual({ id: 'c2', version: 1 });
  });

  it('crearCompromiso rechaza si no tiene ni acta_id ni accion_id', async () => {
    const client = {} as any;
    await expect(
      crearCompromiso(client, {
        descripcion: 'Sin origen',
        responsable: 'Marta',
        contacto: 'marta@test.cl',
        version: 1,
        fecha_limite: '2026-12-01',
        estado: 'pendiente',
      } as any)
    ).rejects.toThrow('Debe proveer acta_id o accion_id');
  });

  it('crearMultiplesCompromisos retorna arreglo vacío si inputs está vacío', async () => {
    const res = await crearMultiplesCompromisos({} as any, []);
    expect(res).toEqual([]);
  });

  it('crearMultiplesCompromisos inserta todos los elementos', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockResolvedValue({
            data: [{ id: 'c1', version: 1 }],
            error: null,
          }),
        }),
      }),
    } as any;

    const res = await crearMultiplesCompromisos(client, [
      {
        pais_id: 'pais-cl',
        descripcion: 'Desc',
        responsable: 'Pedro',
        contacto: 'pedro@test.cl',
        version: 1,
        fecha_limite: '2026-12-01',
        estado: 'pendiente',
      },
    ]);
    expect(res).toEqual([{ id: 'c1', version: 1 }]);
  });

  it('actualizarCompromiso usa actualizarConVersion', async () => {
    const res = await actualizarCompromiso({} as any, {
      id: 'c1',
      version: 1,
      descripcion: 'Nueva desc',
      responsable: 'Pedro',
      contacto: 'pedro@test.cl',
      fecha_limite: '2026-12-01',
      estado: 'pendiente',
    });
    expect(res).toEqual({ id: 'c1', version: 2 });
  });

  it('cambiarEstadoCompromiso actualiza estado con nueva versión', async () => {
    const res = await cambiarEstadoCompromiso({} as any, {
      id: 'c1',
      version: 1,
      estado: 'cumplido',
    });
    expect(res).toEqual({ id: 'c1', estado: 'cumplido', version: 2 });
  });
});
