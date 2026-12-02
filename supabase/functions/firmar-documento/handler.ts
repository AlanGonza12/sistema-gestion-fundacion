const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const headersRespuesta = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const responder = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: headersRespuesta });

export function crearHandler({ url, anonKey, serviceKey, transporte = fetch }: {
  url: string | undefined; anonKey: string | undefined; serviceKey: string | undefined; transporte?: typeof fetch;
}) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return responder({ error: 'Método no permitido' }, 405);
    const authorization = request.headers.get('Authorization');
    if (!authorization?.match(/^Bearer \S+$/)) return responder({ error: 'No autorizado' }, 401);
    let id: string;
    let tipo: 'evidencia' | 'legal';
    try {
      const body = await request.json();
      if (!body || Object.keys(body).length !== 2 || !UUID.test(body.id) ||
          !['evidencia', 'legal'].includes(body.tipo)) return responder({ error: 'Solicitud inválida' }, 400);
      ({ id, tipo } = body);
    } catch { return responder({ error: 'Solicitud inválida' }, 400); }
    if (!url || !anonKey || !serviceKey) return responder({ error: 'Servicio no disponible' }, 503);
    try {
      const sesion = { apikey: anonKey, Authorization: authorization, 'Content-Type': 'application/json' };
      const usuario = await transporte(`${url}/auth/v1/user`, { headers: sesion });
      if (!usuario.ok) return responder({ error: 'No autorizado' }, usuario.status >= 500 ? 503 : 401);
      const identidad = await usuario.json();
      if (!identidad?.id) return responder({ error: 'No autorizado' }, 401);
      const evidencia = tipo === 'evidencia';
      const bucket = evidencia ? 'evidencias' : 'legal';
      const rpc = evidencia ? 'preparar_acceso_evidencia' : 'preparar_descarga_documento_legal';
      // RF77/RF97: la autorización y la auditoría usan el JWT del llamador,
      // nunca la identidad privilegiada que se utiliza después para firmar.
      const acceso = await transporte(`${url}/rest/v1/rpc/${rpc}`, {
        method: 'POST', headers: sesion, body: JSON.stringify(evidencia ? { p_evidencia_id: id } : { p_documento_id: id }),
      });
      if (!acceso.ok) return responder({ error: 'Archivo no disponible' }, acceso.status >= 500 ? 503 : 403);
      const filas = await acceso.json();
      if (!Array.isArray(filas) || filas.length !== 1 || typeof filas[0].ruta_storage !== 'string') {
        return responder({ error: 'Archivo no disponible' }, 403);
      }
      const ruta = filas[0].ruta_storage;
      if (ruta.split('/').some((parte: string) => !parte || parte === '.' || parte === '..')) {
        return responder({ error: 'Servicio no disponible' }, 503);
      }
      const segundos = evidencia ? 300 : 60;
      const firma = await transporte(`${url}/storage/v1/object/sign/${bucket}/${ruta.split('/').map(encodeURIComponent).join('/')}`, {
        method: 'POST', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresIn: segundos }),
      });
      if (!firma.ok) return responder({ error: 'Servicio no disponible' }, 503);
      const datos = await firma.json();
      if (typeof datos.signedURL !== 'string' || !datos.signedURL.startsWith(`/object/sign/${bucket}/`)) {
        return responder({ error: 'Servicio no disponible' }, 503);
      }
      return responder({ rutaFirmada: datos.signedURL, venceEn: segundos }, 200);
    } catch { return responder({ error: 'Servicio no disponible' }, 503); }
  };
}
