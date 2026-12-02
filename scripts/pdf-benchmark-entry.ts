/** Entrada exclusiva del arnés local; no se incorpora a las rutas del producto. */
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/types/database.types';
import { compilarReporte } from '../src/modules/reportes/compilacion';
import { generarPdfReporte } from '../src/lib/pdf';
import { createHash } from 'node:crypto';

const idsHash = (items: { id: string }[]) => createHash('sha256')
  .update(items.map(item => item.id).sort().join('|')).digest('hex');

export async function responder(request: Request): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const token = request.headers.get('authorization');
    if (!token?.startsWith('Bearer ')) return new Response(null, { status: 401, headers });
    const cliente = createClient<Database>(process.env.PUBLIC_SUPABASE_URL!, process.env.PUBLIC_SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: token } }, auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error } = await cliente.auth.getUser(token.slice(7));
    if (error || !user) return new Response(null, { status: 401, headers });
    const perfil = await cliente.from('perfiles').select('activo,rol').eq('id', user.id).single();
    if (perfil.error || !perfil.data.activo || !['administrador', 'coordinador'].includes(perfil.data.rol)) {
      return new Response(null, { status: 403, headers });
    }
    const filtros: unknown = await request.json();
    const inicio = performance.now();
    const reporte = await compilarReporte(cliente, filtros);
    const finCompilacion = performance.now();
    if (new URL(request.url).pathname === '/contrato') return Response.json(reporte, { headers });
    const pdf = await generarPdfReporte(reporte);
    const finGeneracion = performance.now();
    return new Response(Buffer.from(pdf), { headers: { ...headers,
      'Content-Type': 'application/pdf', 'Content-Length': String(pdf.length),
      'Server-Timing': `compilacion;dur=${finCompilacion - inicio},generacion;dur=${finGeneracion - finCompilacion}`,
      'X-FGE-Contenido': JSON.stringify(Object.fromEntries(
        (['organizaciones', 'planes', 'acciones'] as const).map(k => [k, { total: reporte[k].total, hashIds: idsHash(reporte[k].items) }])
      )),
    } });
  } catch (error) {
    console.error('Fallo del recorrido PDF:', error instanceof Error ? error.message : 'Error');
    return new Response('No se pudo compilar o generar el PDF', { status: 500, headers });
  }
}
