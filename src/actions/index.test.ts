import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { server } from './index';

vi.mock('@/modules/auth/session', () => ({
  iniciarSesion: vi.fn().mockImplementation((_sb, input) => {
    if (input.email === 'error@test.cl') throw new Error('fallo');
    return Promise.resolve({ ok: true, usuario: { id: 'u1' } });
  }),
  solicitarRestablecimientoPassword: vi.fn().mockResolvedValue(undefined),
  actualizarPasswordRecuperada: vi.fn().mockImplementation((_sb, pwd) => {
    if (pwd === 'invalida') throw new Error('token invalido');
    return Promise.resolve({ ok: true });
  }),
  MENSAJE_CREDENCIALES_INVALIDAS: 'Credenciales inválidas',
  MENSAJE_RECUPERACION_INVALIDA: 'Enlace inválido',
}));

describe('actions/index — auth actions (RF01, RF02)', () => {
  const req = new Request('http://localhost', {
    headers: {
      'x-forwarded-for': '192.168.1.1',
      'user-agent': 'Vitest-Agent',
    },
  });

  it('inicia sesión correctamente con credenciales válidas', async () => {
    const ctx = { locals: { supabase: {} }, request: req } as unknown as ActionAPIContext;
    const res = await (server.auth.login as unknown as { handler: Function }).handler({
      email: 'admin@fge.org',
      password: 'password123',
    }, ctx);
    expect(res).toEqual({ ok: true, usuario: { id: 'u1' } });
  });

  it('rechaza login con UNAUTHORIZED si las credenciales fallan', async () => {
    const ctx = { locals: { supabase: {} }, request: req } as unknown as ActionAPIContext;
    await expect((server.auth.login as unknown as { handler: Function }).handler({
      email: 'error@test.cl',
      password: 'wrong',
    }, ctx)).rejects.toThrow(ActionError);
  });

  it('solicita restablecimiento de contraseña devolviendo { ok: true }', async () => {
    const ctx = { locals: { supabase: {} }, request: req } as unknown as ActionAPIContext;
    const res = await (server.auth.solicitarRestablecimiento as unknown as { handler: Function }).handler({
      email: 'admin@fge.org',
    }, ctx);
    expect(res).toEqual({ ok: true });
  });

  it('actualiza contraseña recuperada exitosamente', async () => {
    const ctx = { locals: { supabase: {} }, request: req } as unknown as ActionAPIContext;
    const res = await (server.auth.actualizarPassword as unknown as { handler: Function }).handler({
      password: 'nuevaPassword123',
    }, ctx);
    expect(res).toEqual({ ok: true });
  });

  it('rechaza actualización de contraseña si falla la sesión de recuperación', async () => {
    const ctx = { locals: { supabase: {} }, request: req } as unknown as ActionAPIContext;
    await expect((server.auth.actualizarPassword as unknown as { handler: Function }).handler({
      password: 'invalida',
    }, ctx)).rejects.toThrow(ActionError);
  });
});
