import type { APIRoute } from 'astro';
import { crearClientePublico } from '@/lib/supabase/publico';
import { responderListadoVisible } from '@/lib/visibilidad-http';
import { respuestaPublica } from '@/lib/publicaciones-http';
export const prerender = false;
/** RF93-RF94: solo el DTO institucional, consultado en ejecución sin caché. */
export const ALL: APIRoute = ({request}) => {
  if (request.method !== 'GET') return respuestaPublica({error: 'Método no permitido'}, 405);
  if (new URL(request.url).search) return respuestaPublica({error: 'Solicitud inválida'}, 400);
  return responderListadoVisible({rol: null, categoria: 'institucional', consultar: async () => {
    const cliente = crearClientePublico();
    const {data, error} = await cliente.rpc('catalogo_institucional_publico');
    if (error) throw error;
    return data;
  }});
};
