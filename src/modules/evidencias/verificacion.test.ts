import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { verificarIntegridad } from './verificacion';

describe('evidencias/verificacion (RNF21)', () => {
  const fetchOriginal = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  it('retorna true cuando el endpoint /api/storage/sign responde 200', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue('{"ok":true}'),
    } as any);

    const res = await verificarIntegridad({} as any, 'path/file.png', 1024);
    expect(res).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/storage/sign', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ operacion: 'verificar', ruta: 'path/file.png', tamano: 1024 }),
    }));
  });

  it('lanza error con detalle si la verificación falla con status no-ok', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      text: vi.fn().mockResolvedValue('Fallo de integridad'),
    } as any);

    await expect(
      verificarIntegridad({} as any, 'path/file.png', 1024)
    ).rejects.toThrow('Fallo de integridad');
  });
});
