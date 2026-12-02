import { describe, it, expect, vi } from 'vitest';
import { listarCoberturas, obtenerCobertura } from './queries';

function mkClient(data: unknown = [], error: unknown = null) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data, error }),
      then: (cb: (val: unknown) => unknown) => Promise.resolve(cb({ data, error })),
    }),
  } as unknown as Parameters<typeof listarCoberturas>[0];
}

describe('coberturas-temporales/queries — listar y obtener (RF06, RF66)', () => {
  it('listarCoberturas devuelve la lista ordenada', async () => {
    const mockList = [{ id: 'cob-1', hasta: '2026-12-31' }];
    const client = mkClient(mockList);
    const res = await listarCoberturas(client);
    expect(res).toEqual(mockList);
  });

  it('listarCoberturas lanza error si la base falla', async () => {
    const client = mkClient(null, { message: 'db error' });
    await expect(listarCoberturas(client)).rejects.toThrow('No se pudo cargar la lista de coberturas temporales');
  });

  it('obtenerCobertura devuelve la cobertura solicitada', async () => {
    const mockCob = { id: 'cob-1', motivo: 'Vacaciones' };
    const client = mkClient(mockCob);
    const res = await obtenerCobertura(client, 'cob-1');
    expect(res).toEqual(mockCob);
  });

  it('obtenerCobertura lanza error si no la encuentra', async () => {
    const client = mkClient(null, { message: 'not found' });
    await expect(obtenerCobertura(client, 'cob-99')).rejects.toThrow('No se encontró la cobertura temporal');
  });
});
