import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { usuariosActions } from './usuarios';

vi.mock('@/modules/usuarios/mutations', () => ({
  crearCoordinador: vi.fn().mockResolvedValue({ id: 'nuevo-coord' }),
  modificarCoordinador: vi.fn().mockResolvedValue({ id: 'coord-1', nombre: 'Modificado' }),
  cambiarEstadoUsuario: vi.fn().mockResolvedValue({ id: 'coord-1', activo: false }),
}));

describe('actions/usuarios — operaciones de Administrador (RF03)', () => {
  const coordInput = {
    correo: 'coord@test.cl',
    nombre: 'Coordinador Test',
    paisId: '00000000-0000-0000-0000-000000000001',
    password: 'password123',
  };

  it('rechaza datos inválidos antes de ejecutar la acción', () => {
    const accion = usuariosActions.crear as unknown as { input: { safeParse: (valor: unknown) => { success: boolean } } };
    expect(accion.input.safeParse({ correo: 'no-es-un-correo', nombre: '' }).success).toBe(false);
  });

  it('rechaza crear si no es Administrador', async () => {
    const ctx = { locals: { user: { id: 'u1' }, rol: ROLES.COORDINADOR } } as unknown as ActionAPIContext;
    await expect((usuariosActions.crear as unknown as { handler: Function }).handler(coordInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear si es Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (usuariosActions.crear as unknown as { handler: Function }).handler(coordInput, ctx);
    expect(res).toEqual({ id: 'nuevo-coord' });
  });

  it('permite modificar y cambiar estado como Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resMod = await (usuariosActions.modificar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      nombre: 'Nuevo Nombre',
      paisId: '00000000-0000-0000-0000-000000000002',
    }, ctx);
    const resEst = await (usuariosActions.cambiarEstado as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      activo: false,
    }, ctx);

    expect(resMod).toMatchObject({ id: 'coord-1' });
    expect(resEst).toMatchObject({ id: 'coord-1', activo: false });
  });
});
