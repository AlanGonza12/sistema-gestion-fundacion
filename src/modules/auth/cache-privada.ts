/** Incluye respuestas de error y redirecciones: tampoco deben almacenarse. */
export function protegerRespuestaPrivada(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const name of ['Cache-Control', 'CDN-Cache-Control', 'Vercel-CDN-Cache-Control']) {
    headers.set(name, 'no-store');
  }
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
