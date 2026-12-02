import { describe, it, expect, vi } from 'vitest';
import { ALL } from './institucional';

vi.mock('@/lib/supabase/publico', () => ({
  crearClientePublico: vi.fn().mockReturnValue({
    rpc: vi.fn().mockResolvedValue({ data: [{ id: 'org-1' }], error: null }),
  }),
}));

vi.mock('@/lib/visibilidad-http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/visibilidad-http')>();
  return {
    ...actual,
    responderListadoVisible: vi.fn(async ({ consultar }) => {
      const data = await consultar();
      return new Response(JSON.stringify(data), { status: 200 });
    }),
  };
});

describe('api/publico/institucional (RF93-RF94)', () => {
  it('rechaza métodos distintos a GET con 405', async () => {
    const request = new Request('https://fge.test/api/publico/institucional', { method: 'POST' });
    const res = await (ALL as Function)({ request });
    expect(res.status).toBe(405);
    const body = await res.json();
    expect(body.error).toBe('Método no permitido');
  });

  it('rechaza consultas con search params con 400', async () => {
    const request = new Request('https://fge.test/api/publico/institucional?filtro=test', { method: 'GET' });
    const res = await (ALL as Function)({ request });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Solicitud inválida');
  });

  it('responde 200 con el catálogo institucional cuando la petición GET es válida', async () => {
    const request = new Request('https://fge.test/api/publico/institucional', { method: 'GET' });
    const res = await (ALL as Function)({ request });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual([{ id: 'org-1' }]);
  });
});
