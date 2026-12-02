// El material de gestión dejó de publicarse en el sitio institucional.
// Esta ruta permanece cerrada incluso si se invoca directamente en Supabase.
export function crearHandler() {
  return async (_request: Request): Promise<Response> => new Response(
    JSON.stringify({ error: 'Recurso no disponible en el sitio público' }),
    { status: 410, headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Vercel-CDN-Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    } },
  );
}
