import type { APIRoute } from 'astro';
import { firmarSubida, firmarDescarga, limpiarSubidaFallida, verificarIntegridad } from '@/modules/evidencias/storage';

export const prerender = false;

/**
 * Emite una URL firmada para que el NAVEGADOR suba el archivo
 * directamente a Supabase Storage.
 *
 * Por que existe este endpoint: Vercel limita el cuerpo de una peticion
 * serverless a ~4,5 MB. Subir una imagen de 10 MB (RNF18) o un video de
 * 50 MB (RNF36) *a traves* del servidor falla siempre. El servidor solo
 * autoriza y guarda metadatos; nunca toca el binario.
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const { user, supabase } = locals;
  if (!user) return new Response('No autorizado', { status: 401 });

  try {
    const body = await request.json();
    
    if (body.operacion === 'subida') {
      const { origenTipo, origenId, uuid, extension } = body;
      if (!origenTipo || !origenId || !uuid || !extension) {
        return new Response('Faltan parametros', { status: 400 });
      }
      const resultado = await firmarSubida(supabase, { origenTipo, origenId, uuid, extension });
      return new Response(JSON.stringify(resultado), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    
    if (body.operacion === 'descarga') {
      const { evidenciaId } = body;
      if (!evidenciaId) return new Response('Falta evidenciaId', { status: 400 });
      
      const resultado = await firmarDescarga(supabase, evidenciaId);
      return new Response(JSON.stringify(resultado), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    
    // RNF21: el navegador no tiene la sesion (cookies httpOnly); la
    // integridad del objeto se comprueba aqui, con la sesion del usuario.
    if (body.operacion === 'verificar') {
      const { ruta, tamano } = body;
      if (typeof ruta !== 'string' || typeof tamano !== 'number') {
        return new Response('Faltan parametros', { status: 400 });
      }
      await verificarIntegridad(supabase, ruta, tamano);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    if (body.operacion === 'limpiar') {
      const { ruta } = body;
      if (!ruta) return new Response('Falta ruta', { status: 400 });
      await limpiarSubidaFallida(supabase, ruta);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    return new Response('Operación inválida', { status: 400 });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 403 });
  }
};
