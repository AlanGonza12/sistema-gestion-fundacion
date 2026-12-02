import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { LoginInput, SolicitarRestablecimientoInput } from './schemas';
import { registrarRecuperacionPassword, type ContextoSeguridad } from './seguridad';

type Client = SupabaseClient<Database>;

export const MENSAJE_RECUPERACION_INVALIDA = 'El enlace no es válido o ya expiró. Solicita uno nuevo.';

/** RF02/RNF7: el verificador PKCE y la sesión viven en cookies httpOnly. */
export async function confirmarRecuperacionPassword(supabase: Client, code: string, flowId?: string): Promise<boolean> {
  const { data, error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
  return !error && Boolean(data.session);
}

/** RF02: Auth valida la identidad; el navegador nunca recibe los tokens. */
export async function actualizarPasswordRecuperada(supabase: Client, password: string) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error(MENSAJE_RECUPERACION_INVALIDA);
  const { error: fallo } = await supabase.auth.updateUser({ password });
  if (fallo) throw new Error(MENSAJE_RECUPERACION_INVALIDA);
  const { error: cierre } = await supabase.auth.signOut({ scope: 'local' });
  return { ok: true as const, sesionCerrada: !cierre };
}

export const MENSAJE_CREDENCIALES_INVALIDAS =
  'No pudimos iniciar sesion con esos datos.';

const RUTAS_INTERNAS_PERMITIDAS = ['/app', '/admin'];

/**
 * Inicia sesion a traves de la Edge Function `auth-login`.
 *
 * La funcion es quien consulta el bloqueo por intentos fallidos, valida las
 * credenciales y registra el evento con service_role (RNF4, RNF7): esas
 * operaciones no pueden quedar al alcance del navegador, porque permitirian
 * bloquear una cuenta ajena o fabricar eventos de seguridad. Aqui solo se
 * recibe la sesion resultante y se deja en las cookies.
 *
 * Nunca distingue entre correo inexistente y contrasena incorrecta: RNF4
 * exige un mensaje generico para evitar enumerar cuentas.
 */
export async function iniciarSesion(
  supabase: Client,
  input: LoginInput,
  contexto: ContextoSeguridad = { ip: null, userAgent: null }
): Promise<{ redirectTo: string }> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL.replace(/\/$/, '');

  const respuesta = await fetch(`${url}/functions/v1/auth-login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: import.meta.env.PUBLIC_SUPABASE_ANON_KEY,
      ...(contexto.ip ? { 'x-forwarded-for': contexto.ip } : {}),
      ...(contexto.userAgent ? { 'user-agent': contexto.userAgent } : {}),
    },
    body: JSON.stringify({ email: input.email, password: input.password }),
  });

  if (!respuesta.ok) throw new Error(MENSAJE_CREDENCIALES_INVALIDAS);

  const sesion = (await respuesta.json()) as { access_token: string; refresh_token: string };
  const { error } = await supabase.auth.setSession(sesion);
  if (error) throw new Error(MENSAJE_CREDENCIALES_INVALIDAS);

  return { redirectTo: normalizarRedirect(input.redirectTo) };
}

/**
 * Cierra solo la sesion de este navegador.
 *
 * `scope: 'local'` es deliberado: el cierre global revoca todas las
 * sesiones de la persona, de modo que cerrar sesion en el computador de
 * la oficina la expulsaria tambien del telefono que lleva a terreno.
 */
export async function cerrarSesion(supabase: Client): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

/**
 * Solicita un enlace de restablecimiento.
 *
 * Siempre devuelve correctamente aunque Supabase responda error. La pantalla
 * no debe revelar si el correo existe o no (RNF4).
 */
export async function solicitarRestablecimientoPassword(
  supabase: Client,
  input: SolicitarRestablecimientoInput,
  contexto: ContextoSeguridad = { ip: null, userAgent: null }
): Promise<void> {
  const siteUrl = import.meta.env.PUBLIC_SITE_URL;
  const redirectTo = `${siteUrl.replace(/\/$/, '')}/restablecer-password/nueva`;

  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo,
  });

  if (error) {
    console.error('[auth] No se pudo solicitar restablecimiento:', error);
  }

  await registrarRecuperacionPassword(supabase, input.email, contexto);
}

/**
 * Evita redirecciones abiertas despues del login.
 */
export function normalizarRedirect(valor: string | undefined): string {
  if (!valor) return '/app';

  try {
    const url = new URL(valor, 'http://fge.local');
    const pathname = url.pathname;
    const esInterna = RUTAS_INTERNAS_PERMITIDAS.some(
      (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`)
    );

    return esInterna ? `${pathname}${url.search}` : '/app';
  } catch {
    return '/app';
  }
}
