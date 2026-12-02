import { describe, it, expect, vi } from 'vitest';
import { consultarCifrasPublicas, consultarMultimediaPublica } from './queries-publicas';

describe('visibilidad/queries-publicas (S5-T09, RF93-RF94)', () => {
  it('consultarCifrasPublicas invoca la RPC cifras_publicas', async () => {
    const mock = [{ organizaciones: 5, beneficiarios: 100, accionesEjecutadas: 20 }];
    const client = {
      rpc: vi.fn().mockResolvedValue({ data: mock, error: null }),
    } as any;

    const res = await consultarCifrasPublicas(client);
    expect(res).toEqual(mock);
    expect(client.rpc).toHaveBeenCalledWith('cifras_publicas');
  });

  it('consultarMultimediaPublica invoca listar_multimedia_publica con paginación', async () => {
    const mock = [{ id: 'm1', tipoArchivo: 'image/jpeg' }];
    const client = {
      rpc: vi.fn().mockResolvedValue({ data: mock, error: null }),
    } as any;

    const res = await consultarMultimediaPublica(client, 'cursor-123', 10);
    expect(res).toEqual(mock);
    expect(client.rpc).toHaveBeenCalledWith('listar_multimedia_publica', {
      p_despues: 'cursor-123',
      p_limite: 10,
    });
  });
});
