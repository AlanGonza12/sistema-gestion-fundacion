import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { programasActions } from './programas';

vi.mock('@/modules/programas/mutations', () => ({
  crearPrograma: vi.fn().mockResolvedValue('prog-1'),
  actualizarPrograma: vi.fn().mockResolvedValue('prog-1'),
  cambiarEstadoPrograma: vi.fn().mockResolvedValue({ id: 'prog-1', estado: 'cerrado' }),
}));

describe('actions/programas — gestión de Programas (RF13-RF15)', () => {
  const progInput = {
    nombre: 'Programa Educación',
    objetivoGeneral: 'Fomentar la educación',
    objetivosEspecificos: 'Capacitación docente',
    descripcion: 'Programa educativo',
    resultadosEsperados: '100 escuelas beneficiadas',
    referenciasOdsEsg: 'ODS 4',
    lineas: [{ nombre: 'Línea 1', resultadoEsperado: 'Capacitación', orden: 1 }],
  };

  it('rechaza datos inválidos antes de ejecutar la acción', () => {
    const accion = programasActions.crear as unknown as { input: { safeParse: (valor: unknown) => { success: boolean } } };
    expect(accion.input.safeParse({ nombre: '', lineas: [] }).success).toBe(false);
  });

  it('rechaza si no es Administrador', async () => {
    const ctx = { locals: { user: { id: 'u1' }, rol: ROLES.COORDINADOR } } as unknown as ActionAPIContext;
    await expect((programasActions.crear as unknown as { handler: Function }).handler(progInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza sin sesión de usuario', async () => {
    const ctx = { locals: { user: null, rol: null } } as unknown as ActionAPIContext;
    await expect((programasActions.crear as unknown as { handler: Function }).handler(progInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear programa a un Administrador', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (programasActions.crear as unknown as { handler: Function }).handler(progInput, ctx);
    expect(res).toEqual({ id: 'prog-1' });
  });

  it('permite actualizar y cambiar estado a cerrado', async () => {
    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resAct = await (programasActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      ...progInput,
    }, ctx);
    const resEst = await (programasActions.cambiarEstado as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      estado: 'cerrado',
    }, ctx);

    expect(resAct).toEqual({ id: 'prog-1' });
    expect(resEst).toEqual({ id: 'prog-1', estado: 'cerrado' });
  });

  it('convierte error de crear en ActionError con BAD_REQUEST (rama catch)', async () => {
    const { crearPrograma } = await import('@/modules/programas/mutations');
    vi.mocked(crearPrograma).mockRejectedValueOnce(new Error('Ya existe un Programa con ese nombre'));

    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (programasActions.crear as unknown as { handler: Function }).handler(progInput, ctx)
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('BAD_REQUEST');
    expect((err as ActionError).message).toContain('Ya existe un Programa con ese nombre');
  });

  it('convierte error de actualizar en ActionError con BAD_REQUEST (rama catch)', async () => {
    const { actualizarPrograma } = await import('@/modules/programas/mutations');
    vi.mocked(actualizarPrograma).mockRejectedValueOnce(new Error('RPC falló'));

    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (programasActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      ...progInput,
    }, ctx).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('BAD_REQUEST');
  });

  it('convierte error de cambiarEstado en ActionError con BAD_REQUEST (rama catch)', async () => {
    const { cambiarEstadoPrograma } = await import('@/modules/programas/mutations');
    vi.mocked(cambiarEstadoPrograma).mockRejectedValueOnce(new Error('Estado no válido'));

    const ctx = { locals: { user: { id: 'admin-1' }, rol: ROLES.ADMINISTRADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (programasActions.cambiarEstado as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      estado: 'cerrado',
    }, ctx).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('BAD_REQUEST');
  });
});
