import { describe, it, expect, vi } from 'vitest';
import { POST } from './pais';
import { PAIS_ACTIVO_COOKIE } from '@/modules/paises/contexto';

describe('pages/app/pais (RF18)', () => {
  it('retorna 403 si el país no está en la lista de países disponibles de locals', async () => {
    const formData = new FormData();
    formData.append('paisId', 'pais-invalido');

    const request = {
      formData: vi.fn().mockResolvedValue(formData),
    } as any;

    const res = await (POST as Function)({
      request,
      cookies: { set: vi.fn() },
      locals: { paises: [{ id: 'pais-1' }] },
      redirect: vi.fn(),
    });

    expect(res.status).toBe(403);
  });

  it('fija cookie PAIS_ACTIVO_COOKIE y redirige con 303 si el país es válido', async () => {
    const formData = new FormData();
    formData.append('paisId', 'pais-1');
    formData.append('retorno', '/app/dashboard');

    const request = {
      formData: vi.fn().mockResolvedValue(formData),
    } as any;

    const cookies = { set: vi.fn() };
    const redirect = vi.fn().mockReturnValue(new Response(null, { status: 303 }));

    const res = await (POST as Function)({
      request,
      cookies,
      locals: { paises: [{ id: 'pais-1' }] },
      redirect,
    });

    expect(cookies.set).toHaveBeenCalledWith(
      PAIS_ACTIVO_COOKIE,
      'pais-1',
      expect.objectContaining({ path: '/', httpOnly: true })
    );
    expect(redirect).toHaveBeenCalledWith('/app/dashboard', 303);
    expect(res.status).toBe(303);
  });
});
