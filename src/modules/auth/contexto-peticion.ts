import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { listarPaisesConsultables } from '@/modules/paises/contexto';

function falloTemporal(error: {status?: number; name?: string} | null) {
  return Boolean(error && (error.name === 'AuthRetryableFetchError' || error.status === 0 || (error.status ?? 0) >= 500));
}

/** Consultas concurrentes sobre un único cliente de petición, sin caché de acceso. */
export async function consultarContextoSesion(supabase: SupabaseClient<Database>) {
  const vacio = { user: null, perfil: null, paises: [] };
  // getSession solo evita consultas anónimas. Nunca se confía en su user/rol.
  const { data: sesion, error: errorSesion } = await supabase.auth.getSession();
  if (falloTemporal(errorSesion)) return { ...vacio, noDisponible: true };
  if (errorSesion || !sesion.session) return vacio;
  const [autenticacion, perfil, paises] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc('perfil_actual'),
    listarPaisesConsultables(supabase),
  ]);
  if (falloTemporal(autenticacion.error)) return { ...vacio, noDisponible: true };
  if (autenticacion.error || !autenticacion.data.user) return vacio;
  // RPC existente: identidad del JWT validada en Supabase y perfil activo actual.
  // Un JWT válido de una cuenta desactivada no recupera su rol de app_metadata.
  if (perfil.error || !perfil.data?.activo) {
    if (perfil.error) console.error('[middleware] No se pudo resolver el perfil:', perfil.error);
    return { ...vacio, user: autenticacion.data.user, ...(perfil.error ? {noDisponible:true} : {}) };
  }
  return { user: autenticacion.data.user, perfil: perfil.data, paises };
}
