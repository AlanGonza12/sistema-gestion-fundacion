import { describe, it, expect } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { ConflictoEdicionError } from '@/lib/concurrencia';
import { exigirAdministrador, comoActionError } from './_admin';

describe('actions/_admin — exigirAdministrador', () => {
  it('lanza UNAUTHORIZED cuando no hay usuario en sesión', () => {
    const ctx = { locals: { user: null, rol: null, supabase: {} } } as unknown as ActionAPIContext;
    expect(() => exigirAdministrador(ctx)).toThrow(expect.objectContaining({
      code: 'UNAUTHORIZED',
    }));
  });

  it('lanza FORBIDDEN cuando el rol no es Administrador', () => {
    const ctx = { locals: { user: { id: 'u1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    expect(() => exigirAdministrador(ctx)).toThrow(expect.objectContaining({
      code: 'FORBIDDEN',
    }));
  });

  it('retorna supabase y user cuando el usuario es Administrador', () => {
    const mockDb = { name: 'mockDb' };
    const mockUser = { id: 'admin-1' };
    const ctx = { locals: { user: mockUser, rol: ROLES.ADMINISTRADOR, supabase: mockDb } } as unknown as ActionAPIContext;
    const res = exigirAdministrador(ctx);
    expect(res.user).toBe(mockUser);
    expect(res.supabase).toBe(mockDb);
  });
});

describe('actions/_admin — comoActionError', () => {
  it('retorna el mismo ActionError si ya es una instancia', () => {
    const original = new ActionError({ code: 'REQUEST_TIMEOUT', message: 'Tiempo agotado' });
    expect(comoActionError(original)).toBe(original);
  });

  it('convierte ConflictoEdicionError a código CONFLICT (RNF22)', () => {
    const conflicto = new ConflictoEdicionError(3);
    const res = comoActionError(conflicto);
    expect(res.code).toBe('CONFLICT');
    expect(res.message).toContain('modifico este registro');
  });

  it('convierte Error estándar a BAD_REQUEST con el mensaje original', () => {
    const err = new Error('Dato inválido');
    const res = comoActionError(err);
    expect(res.code).toBe('BAD_REQUEST');
    expect(res.message).toBe('Dato inválido');
  });

  it('usa mensaje por defecto si se lanza algo que no es Error', () => {
    const res = comoActionError('string error');
    expect(res.code).toBe('BAD_REQUEST');
    expect(res.message).toBe('No se pudo completar la operación.');
  });
});
