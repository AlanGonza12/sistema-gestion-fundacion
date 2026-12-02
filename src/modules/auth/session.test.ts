import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cerrarSesion,
  iniciarSesion,
  MENSAJE_CREDENCIALES_INVALIDAS,
  normalizarRedirect,
  confirmarRecuperacionPassword,
  actualizarPasswordRecuperada,
  MENSAJE_RECUPERACION_INVALIDA,
} from './session';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

beforeEach(() => {
  vi.stubEnv('PUBLIC_SUPABASE_URL', 'http://127.0.0.1:55321');
});

describe('recuperación mediante sesión del servidor', () => {
  it('intercambia el código con su flujo y exige una sesión devuelta por Auth', async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ data: { session: { user: { id: 'ficticio' } } }, error: null });
    const cliente = { auth: { exchangeCodeForSession } } as unknown as SupabaseClient<Database>;
    expect(await confirmarRecuperacionPassword(cliente, 'codigo-ficticio', 'flujo-ficticio')).toBe(true);
    expect(exchangeCodeForSession).toHaveBeenCalledWith('codigo-ficticio', { flowId: 'flujo-ficticio' });
    exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await confirmarRecuperacionPassword(cliente, 'sin-sesion')).toBe(false);
  });

  it('rechaza códigos consumidos o sin verificador', async () => {
    const cliente = { auth: { exchangeCodeForSession: vi.fn().mockResolvedValue({ data: { session: null }, error: { code: 'pkce_verifier_invalid' } }) } } as unknown as SupabaseClient<Database>;
    expect(await confirmarRecuperacionPassword(cliente, 'codigo-ficticio')).toBe(false);
  });

  it('no modifica Auth si la identidad no está validada', async () => {
    const updateUser = vi.fn();
    const cliente = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: { code: 'session_not_found' } }), updateUser } } as unknown as SupabaseClient<Database>;
    await expect(actualizarPasswordRecuperada(cliente, 'ficticia')).rejects.toThrow(MENSAJE_RECUPERACION_INVALIDA);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('actualiza con la sesión validada y cierra únicamente ese navegador', async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const cliente = { auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'ficticio' } }, error: null }),
      updateUser: vi.fn().mockResolvedValue({ error: null }), signOut,
    } } as unknown as SupabaseClient<Database>;
    expect(await actualizarPasswordRecuperada(cliente, 'ficticia')).toEqual({ ok: true, sesionCerrada: true });
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('inicio de sesion', () => {
  const input = { email: 'coord.cl@fge.org', password: 'fge2026', redirectTo: '/app' };

  it('mantiene un mensaje generico y no establece sesion ante rechazo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const setSession = vi.fn();
    const cliente = { auth: { setSession } } as unknown as SupabaseClient<Database>;

    await expect(iniciarSesion(cliente, input)).rejects.toThrow(MENSAJE_CREDENCIALES_INVALIDAS);
    expect(setSession).not.toHaveBeenCalled();
  });

  it('establece la sesion con los tokens de la funcion de autenticacion', async () => {
    const tokens = { access_token: 'access', refresh_token: 'refresh' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => tokens }));
    const setSession = vi.fn().mockResolvedValue({ error: null });
    const cliente = { auth: { setSession } } as unknown as SupabaseClient<Database>;

    await expect(iniciarSesion(cliente, input)).resolves.toEqual({ redirectTo: '/app' });
    expect(setSession).toHaveBeenCalledWith(tokens);
  });
});

describe('normalizarRedirect', () => {
  it('conserva una ruta interna con sus parametros', () => {
    expect(normalizarRedirect('/app/planes?programa=x')).toBe('/app/planes?programa=x');
  });

  it('rechaza dominios externos, tambien disfrazados con barra invertida', () => {
    expect(normalizarRedirect('https://evil.example')).toBe('/app');
    expect(normalizarRedirect('//evil.example')).toBe('/app');
    expect(normalizarRedirect('/\\evil.example')).toBe('/app');
  });
});

it('cierra solo la sesion actual', async () => {
  const signOut = vi.fn().mockResolvedValue({ error: null });
  const cliente = { auth: { signOut } } as unknown as SupabaseClient<Database>;

  await cerrarSesion(cliente);
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
});
