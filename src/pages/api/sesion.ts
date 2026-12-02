import type { APIRoute } from 'astro';
export const prerender = false;
export const GET: APIRoute = ({ locals }) => new Response(null, {
  status: locals.sesionNoDisponible ? 503 : locals.user && locals.rol ? 204 : 401,
  headers: { 'Cache-Control': 'no-store' },
});
