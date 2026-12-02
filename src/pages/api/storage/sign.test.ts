import { describe, it, expect, vi } from 'vitest';
import { POST } from './sign';

vi.mock('@/modules/evidencias/storage', () => ({
  firmarSubida: vi.fn().mockResolvedValue({ token: 'signed-upload' }),
  firmarDescarga: vi.fn().mockResolvedValue({ url: 'https://download' }),
  verificarIntegridad: vi.fn().mockResolvedValue(true),
  limpiarSubidaFallida: vi.fn().mockResolvedValue(true),
}));

describe('api/storage/sign (RNF18, RNF21, RNF36)', () => {
  it('retorna 401 si no hay usuario en sesión', async () => {
    const res = await (POST as Function)({
      locals: { user: null },
      request: new Request('https://test/api/storage/sign', { method: 'POST' }),
    });
    expect(res.status).toBe(401);
  });

  it('procesa operacion subida correctamente', async () => {
    const request = new Request('https://test/api/storage/sign', {
      method: 'POST',
      body: JSON.stringify({
        operacion: 'subida',
        origenTipo: 'plan',
        origenId: 'p1',
        uuid: 'uuid-1',
        extension: 'jpg',
      }),
    });

    const res = await (POST as Function)({
      locals: { user: { id: 'u1' }, supabase: {} },
      request,
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ token: 'signed-upload' });
  });

  it('rechaza subida si faltan parámetros con 400', async () => {
    const request = new Request('https://test/api/storage/sign', {
      method: 'POST',
      body: JSON.stringify({
        operacion: 'subida',
        origenTipo: 'plan',
      }),
    });

    const res = await (POST as Function)({
      locals: { user: { id: 'u1' }, supabase: {} },
      request,
    });

    expect(res.status).toBe(400);
  });

  it('procesa operacion descarga correctamente', async () => {
    const request = new Request('https://test/api/storage/sign', {
      method: 'POST',
      body: JSON.stringify({
        operacion: 'descarga',
        evidenciaId: 'ev-1',
      }),
    });

    const res = await (POST as Function)({
      locals: { user: { id: 'u1' }, supabase: {} },
      request,
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ url: 'https://download' });
  });

  it('procesa operacion verificar correctamente', async () => {
    const request = new Request('https://test/api/storage/sign', {
      method: 'POST',
      body: JSON.stringify({
        operacion: 'verificar',
        ruta: 'path/to/file.png',
        tamano: 1024,
      }),
    });

    const res = await (POST as Function)({
      locals: { user: { id: 'u1' }, supabase: {} },
      request,
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });

  it('procesa operacion limpiar correctamente', async () => {
    const request = new Request('https://test/api/storage/sign', {
      method: 'POST',
      body: JSON.stringify({
        operacion: 'limpiar',
        ruta: 'path/to/failed.png',
      }),
    });

    const res = await (POST as Function)({
      locals: { user: { id: 'u1' }, supabase: {} },
      request,
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });

  it('devuelve 400 en operación no reconocida', async () => {
    const request = new Request('https://test/api/storage/sign', {
      method: 'POST',
      body: JSON.stringify({
        operacion: 'desconocida',
      }),
    });

    const res = await (POST as Function)({
      locals: { user: { id: 'u1' }, supabase: {} },
      request,
    });

    expect(res.status).toBe(400);
  });
});
