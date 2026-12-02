import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { ConflictoEdicionError } from '@/lib/concurrencia';
import { organizacionesActions } from './organizaciones';

vi.mock('@/modules/organizaciones/mutations', () => ({
  crearOrganizacion: vi.fn().mockResolvedValue('org-uuid-1'),
  actualizarOrganizacion: vi.fn().mockResolvedValue(undefined),
  archivarOrganizacion: vi.fn().mockResolvedValue(undefined),
  reactivarOrganizacion: vi.fn().mockResolvedValue(undefined),
}));

describe('actions/organizaciones — seguridad y operaciones', () => {
  const orgInput = {
    nombre: 'Fundación Amiga',
    paisId: '00000000-0000-0000-0000-000000000001',
    tipo: 'comunitaria',
    contactos: [],
  };

  it('rechaza crear sin usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((organizacionesActions.crear as unknown as { handler: Function }).handler(orgInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza archivar si el usuario es Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((organizacionesActions.archivar as unknown as { handler: Function }).handler({ id: 'org-1' }, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear organización a un Coordinador', async () => {
    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (organizacionesActions.crear as unknown as { handler: Function }).handler(orgInput, ctx);
    expect(res).toBe('org-uuid-1');
  });

  it('permite archivar y reactivar con respuesta { ok: true }', async () => {
    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const resArchivar = await (organizacionesActions.archivar as unknown as { handler: Function }).handler({ id: 'org-1' }, ctx);
    const resReactivar = await (organizacionesActions.reactivar as unknown as { handler: Function }).handler({ id: 'org-1' }, ctx);
    expect(resArchivar).toEqual({ ok: true });
    expect(resReactivar).toEqual({ ok: true });
  });

  it('actualizar devuelve { ok: true } cuando tiene éxito', async () => {
    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (organizacionesActions.actualizar as unknown as { handler: Function }).handler(
      { id: '00000000-0000-0000-0000-000000000001', version: 1 },
      ctx
    );
    expect(res).toEqual({ ok: true });
  });

  it('convierte error de crear en ActionError BAD_REQUEST (rama catch)', async () => {
    const { crearOrganizacion } = await import('@/modules/organizaciones/mutations');
    vi.mocked(crearOrganizacion).mockRejectedValueOnce(new Error('RLS denegado'));

    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (organizacionesActions.crear as unknown as { handler: Function }).handler(orgInput, ctx)
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('BAD_REQUEST');
    expect((err as ActionError).message).toContain('RLS denegado');
  });

  it('convierte ConflictoEdicionError en ActionError CONFLICT al actualizar (RNF22)', async () => {
    const { actualizarOrganizacion } = await import('@/modules/organizaciones/mutations');
    vi.mocked(actualizarOrganizacion).mockRejectedValueOnce(new ConflictoEdicionError(5));

    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (organizacionesActions.actualizar as unknown as { handler: Function }).handler(
      { id: '00000000-0000-0000-0000-000000000001', version: 3 },
      ctx
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('CONFLICT');
  });

  it('convierte error de archivar en ActionError BAD_REQUEST (rama catch)', async () => {
    const { archivarOrganizacion } = await import('@/modules/organizaciones/mutations');
    vi.mocked(archivarOrganizacion).mockRejectedValueOnce(new Error('No tiene permiso'));

    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (organizacionesActions.archivar as unknown as { handler: Function }).handler(
      { id: '00000000-0000-0000-0000-000000000001' },
      ctx
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('BAD_REQUEST');
  });

  it('convierte error de reactivar en ActionError BAD_REQUEST (rama catch)', async () => {
    const { reactivarOrganizacion } = await import('@/modules/organizaciones/mutations');
    vi.mocked(reactivarOrganizacion).mockRejectedValueOnce(new Error('No se pudo reactivar'));

    const ctx = { locals: { user: { id: 'c-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const err = await (organizacionesActions.reactivar as unknown as { handler: Function }).handler(
      { id: '00000000-0000-0000-0000-000000000001' },
      ctx
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ActionError);
    expect((err as ActionError).code).toBe('BAD_REQUEST');
  });

  it('rechaza si el rol no está definido en sesión', async () => {
    const ctx = { locals: { user: { id: 'u-sin-rol' }, rol: null } } as unknown as ActionAPIContext;
    await expect((organizacionesActions.crear as unknown as { handler: Function }).handler(orgInput, ctx))
      .rejects.toThrow(ActionError);
  });
});
