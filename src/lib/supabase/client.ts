import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database.types';

/**
 * Cliente Supabase para el navegador (islas React).
 * Usa la clave anonima y respeta RLS.
 *
 * Uso principal: subida directa de archivos a Storage con URL firmada
 * (evita el limite de ~4,5 MB del cuerpo de peticion en Vercel).
 */
export const supabaseBrowser = createBrowserClient<Database>(
  import.meta.env.PUBLIC_SUPABASE_URL,
  import.meta.env.PUBLIC_SUPABASE_ANON_KEY
);
