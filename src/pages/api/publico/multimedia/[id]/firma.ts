import type { APIRoute } from 'astro';
import { responderPublicacionRetirada } from '@/lib/publicaciones-http';

export const prerender = false;
export const ALL: APIRoute = () => responderPublicacionRetirada();
