import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Respuesta = { data: unknown; error: unknown; count?: number };
/** Respuestas de PostgREST programadas y registro de filtros/escrituras. */
export function clientePrueba(respuestas: Respuesta[]) {
  const llamadas: { tabla: string; metodo: string; args: unknown[] }[] = [];
  let indice = 0;
  const cliente = {
    from(tabla: string) {
      llamadas.push({ tabla, metodo: 'from', args: [] });
      const respuesta = respuestas[indice++];
      if (!respuesta) throw new Error(`Respuesta no prevista para ${tabla}`);
      const cadena: unknown = new Proxy({}, {
        get(_, metodo: string) {
          if (metodo === 'then') return Promise.resolve(respuesta).then.bind(Promise.resolve(respuesta));
          return (...args: unknown[]) => { llamadas.push({ tabla, metodo, args }); return cadena; };
        },
      });
      return cadena;
    },
  };
  return { cliente: cliente as unknown as SupabaseClient<Database>, llamadas };
}
