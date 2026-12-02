import { describe, it, expect, vi } from 'vitest';
import { listarPaises, listarPaisesActivos, obtenerPais } from './queries';

function mkClient(data: unknown = [], error: unknown = null) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data, error }),
      then: (cb: (val: unknown) => unknown) => Promise.resolve(cb({ data, error })),
    }),
  } as unknown as Parameters<typeof listarPaises>[0];
}

describe('paises/queries — listar y obtener (RF04)', () => {
  it('listarPaises devuelve los países cargados', async () => {
    const mockPaises = [{ id: 'p1', nombre: 'Chile' }];
    const client = mkClient(mockPaises);
    const res = await listarPaises(client);
    expect(res).toEqual(mockPaises);
  });

  it('listarPaises lanza error cuando la consulta falla', async () => {
    const client = mkClient(null, { message: 'db error' });
    await expect(listarPaises(client)).rejects.toThrow('No se pudo cargar la lista de países');
  });

  it('listarPaisesActivos filtra países activos', async () => {
    const mockPaises = [{ id: 'p1', nombre: 'Chile', activo: true }];
    const client = mkClient(mockPaises);
    const res = await listarPaisesActivos(client);
    expect(res).toEqual(mockPaises);
  });

  it('obtenerPais devuelve el país por su id', async () => {
    const mockPais = { id: 'p1', nombre: 'Chile' };
    const client = mkClient(mockPais);
    const res = await obtenerPais(client, 'p1');
    expect(res).toEqual(mockPais);
  });

  it('obtenerPais lanza error si no existe', async () => {
    const client = mkClient(null, { message: 'not found' });
    await expect(obtenerPais(client, 'p99')).rejects.toThrow('No se encontró el país');
  });
});
