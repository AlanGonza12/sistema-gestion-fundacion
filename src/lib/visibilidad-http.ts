import type { Rol } from '@/lib/constants';
import { exigirCategoria, VisibilidadDenegadaError } from '@/modules/visibilidad/matriz';
import { CONTRATOS, serializarListado, type CategoriaConContrato } from '@/modules/visibilidad/contratos';

export const CABECERAS_VISIBILIDAD = Object.freeze({
  'Content-Type': 'application/json; charset=utf-8',
  // RF84/RF93: ni el navegador ni un CDN deben reutilizar publicaciones retiradas.
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
});

/**
 * RF70: adaptador de servidor para listados. No confía en un rol recibido por URL/body.
 * El consumidor pasa locals.rol y consulta con locals.supabase; RLS determina las filas.
 * No firma archivos ni convierte una fila con publicable=true en una publicación autorizada.
 */
export async function responderListadoVisible<C extends CategoriaConContrato>({
  rol, categoria, consultar,
}: {
  rol: Rol | null;
  categoria: C;
  consultar: () => Promise<unknown>;
}): Promise<Response> {
  try {
    exigirCategoria(rol, categoria);
    if (!Object.hasOwn(CONTRATOS, categoria)) {
      return respuesta({ error: 'No se pudo preparar la respuesta' }, 500);
    }
  } catch (error) {
    if (error instanceof VisibilidadDenegadaError) return respuesta({ error: 'No autorizado' }, 403);
    throw error;
  }

  let datos: unknown;
  try {
    datos = await consultar();
  } catch {
    // RF93: los detalles de PostgREST o los datos de una fila no se envían al cliente.
    return respuesta({ error: 'No se pudo consultar la información' }, 503);
  }
  try {
    return respuesta({ datos: serializarListado(rol, categoria, datos) }, 200);
  } catch {
    return respuesta({ error: 'No se pudo preparar la respuesta' }, 500);
  }
}

function respuesta(datos: unknown, status: number): Response {
  return new Response(JSON.stringify(datos), { status, headers: CABECERAS_VISIBILIDAD });
}
