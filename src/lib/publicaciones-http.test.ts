import { describe, it, expect, vi } from 'vitest';
import type { APIContext } from 'astro';
import { ALL as cifras } from '@/pages/api/publico/cifras';
import { ALL as multimedia } from '@/pages/api/publico/multimedia/index';
import { ALL as firma } from '@/pages/api/publico/multimedia/[id]/firma';
import { crearHandler } from '../../supabase/functions/publicar-multimedia/handler';

function retirada(r: Response) {
  expect(r.status).toBe(410);
  for (const h of ['Cache-Control', 'CDN-Cache-Control', 'Vercel-CDN-Cache-Control']) expect(r.headers.get(h)).toContain('no-store');
  expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
}
describe('cifras y multimedia retiradas del sitio público', () => {
  for (const [nombre, handler] of Object.entries({ cifras, multimedia, firma })) {
    it.each(['GET', 'POST', 'PUT', 'DELETE'])(nombre + ': %s no expone datos ni consulta servicios', async method => {
      const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('No debe consultar servicios'));
      try {
        const r = await handler({ request: new Request('https://fge.test/api/publico/' + nombre + '?limite=2', { method }), params: { id: '11111111-1111-4111-8111-111111111111' } } as unknown as APIContext);
        retirada(r);
        expect(await r.json()).toEqual({ error: 'Recurso no disponible en el sitio público' });
        expect(fetch).not.toHaveBeenCalled();
      } finally { fetch.mockRestore(); }
    });
  }
  it.each(['GET', 'POST', 'DELETE'])('Edge invocada directamente: %s tampoco firma ni consulta Storage', async method => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('No debe consultar Storage'));
    try {
      const r = await crearHandler()(new Request('https://edge.test', { method }));
      retirada(r);
      expect(await r.json()).toEqual({ error: 'Recurso no disponible en el sitio público' });
      expect(fetch).not.toHaveBeenCalled();
    } finally { fetch.mockRestore(); }
  });
});
