import { describe, it, expect } from 'vitest';
import { protegerRespuestaPrivada } from './cache-privada';
describe('privacidad HTTP', () => {
  for (const status of [200, 302, 401, 403, 500]) it(`no almacena respuestas ${status}`, async () => {
    const r = protegerRespuestaPrivada(new Response(status===302?null:'dato', { status, headers:{Location:'/login','Set-Cookie':'sesion=; Max-Age=0; HttpOnly'} }));
    expect(r.status).toBe(status);
    for(const h of ['Cache-Control','CDN-Cache-Control','Vercel-CDN-Cache-Control'])expect(r.headers.get(h)).toBe('no-store');
    expect(r.headers.get('Set-Cookie')).toContain('Max-Age=0');
    expect(r.headers.get('Location')).toBe('/login');
  });
});
