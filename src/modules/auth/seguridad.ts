import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;
type RpcResult<T> = Promise<{ data: T | null; error: unknown }>;
type RpcClient = {
  rpc: <T>(fn: string, args?: Record<string, unknown>) => RpcResult<T>;
};

export type ContextoSeguridad = {
  ip: string | null;
  userAgent: string | null;
};

/**
 * El estado del bloqueo y el registro de los intentos de inicio de sesion
 * ya no se consultan desde aqui: los invoca la Edge Function `auth-login`
 * con service_role, porque exponerlos al navegador permitia bloquear una
 * cuenta ajena conociendo el correo (RNF4, migracion 0020).
 */

export async function registrarLogout(
  supabase: Client,
  correo: string | null,
  userId: string | null,
  contexto: ContextoSeguridad
): Promise<void> {
  if (!correo || !userId) return;

  const rpc = supabase as unknown as RpcClient;
  const { error } = await rpc.rpc('registrar_logout', {
    p_correo: correo,
    p_user_id: userId,
    p_ip: contexto.ip,
    p_user_agent: contexto.userAgent,
  });

  if (error) console.error('[auth] No se pudo registrar logout:', error);
}

export async function registrarRecuperacionPassword(
  supabase: Client,
  correo: string,
  contexto: ContextoSeguridad
): Promise<void> {
  const rpc = supabase as unknown as RpcClient;
  const { error } = await rpc.rpc('registrar_recuperacion_password', {
    p_correo: correo,
    p_ip: contexto.ip,
    p_user_agent: contexto.userAgent,
  });

  if (error) console.error('[auth] No se pudo registrar recuperacion:', error);
}
