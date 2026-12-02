import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { planesActions } from './planes';

vi.mock('@/modules/planes/mutations', () => ({
  crearPlan: vi.fn().mockResolvedValue('plan-uuid-1'),
  cambiarProgramaPlan: vi.fn().mockResolvedValue(2),
}));

describe('actions/planes — crear', () => {
  const inputValido = {
    organizacionId: '00000000-0000-0000-0000-000000000001',
    programaId: '00000000-0000-0000-0000-000000000002',
    fechaInicio: '2026-11-01',
    fechaTerminoEstimada: '2027-05-01',
    diagnostico: 'Diagnóstico inicial',
    objetivoGeneral: 'Objetivo general',
    descripcion: 'Descripción del plan',
  };

  it('rechaza con UNAUTHORIZED si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((planesActions.crear as unknown as { handler: Function }).handler(inputValido, ctx))
      .rejects.toThrow(ActionError);
  });

  it('ejecuta crearPlan y retorna el id generado si hay usuario', async () => {
    const ctx = { locals: { user: { id: 'u1' }, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (planesActions.crear as unknown as { handler: Function }).handler(inputValido, ctx);
    expect(res).toEqual({ id: 'plan-uuid-1' });
  });
});

describe('actions/planes — cambiarPrograma', () => {
  const inputCambio = {
    id: '00000000-0000-0000-0000-000000000001',
    programaId: '00000000-0000-0000-0000-000000000003',
    version: 1,
  };

  it('rechaza con UNAUTHORIZED si no hay sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((planesActions.cambiarPrograma as unknown as { handler: Function }).handler(inputCambio, ctx))
      .rejects.toThrow(ActionError);
  });

  it('devuelve la nueva versión tras cambiar el programa', async () => {
    const ctx = { locals: { user: { id: 'u1' }, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (planesActions.cambiarPrograma as unknown as { handler: Function }).handler(inputCambio, ctx);
    expect(res).toEqual({ version: 2 });
  });
});
