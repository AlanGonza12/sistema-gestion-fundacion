import { createClient } from '@supabase/supabase-js';
import type { DatabasePublico } from '@/modules/visibilidad/queries-publicas';

/** RF93: las rutas públicas no heredan cookies ni privilegios del usuario conectado. */
export function crearClientePublico() {
  return createClient<DatabasePublico>(
    import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    },
  );
}
