import { describe, it, expect, vi } from 'vitest';
import { listarUsuarios, obtenerUsuario } from './queries';

function mkClient(data: unknown = [], error: unknown = null) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data, error }),
      then: (cb: (val: unknown) => unknown) => Promise.resolve(cb({ data, error })),
    }),
  } as unknown as Parameters<typeof listarUsuarios>[0];
}

describe('usuarios/queries — listarUsuarios y obtenerUsuario (RF03)', () => {
  it('listarUsuarios devuelve la lista ordenada de perfiles', async () => {
    const mockUsers = [{ id: 'u1', nombre: 'Carlos', rol: 'coordinador' }];
    const client = mkClient(mockUsers);
    const resultado = await listarUsuarios(client);
    expect(resultado).toEqual(mockUsers);
  });

  it('listarUsuarios lanza error descriptivo si la base falla', async () => {
    const client = mkClient(null, { message: 'db error' });
    await expect(listarUsuarios(client)).rejects.toThrow('No se pudo cargar la lista de usuarios');
  });

  it('obtenerUsuario devuelve el usuario por id', async () => {
    const mockUser = { id: 'u1', nombre: 'Carlos' };
    const client = mkClient(mockUser);
    const res = await obtenerUsuario(client, 'u1');
    expect(res).toEqual(mockUser);
  });

  it('obtenerUsuario lanza error si no lo encuentra', async () => {
    const client = mkClient(null, { message: 'not found' });
    await expect(obtenerUsuario(client, 'u1')).rejects.toThrow('No se encontró el usuario');
  });
});
