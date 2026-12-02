import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { verificarArchivoRespaldo } from './storage';

function clienteArchivo(data: unknown, error: unknown = null) {
  const info = vi.fn().mockResolvedValue({ data, error });
  const from = vi.fn().mockReturnValue({ info });
  return { cliente: { storage: { from } } as unknown as SupabaseClient<Database>, from, info };
}
describe('verificación del objeto privado existente', () => {
  it('comprueba tamaño y MIME en Storage, sin emitir enlaces ni descargar el binario', async () => {
    const { cliente, from, info } = clienteArchivo({ size: 100, contentType: 'application/pdf' });
    await verificarArchivoRespaldo(cliente, 'ruta', { tamanoBytes: 100, mimeType: 'application/pdf' });
    expect(from).toHaveBeenCalledWith('evidencias');
    expect(info).toHaveBeenCalledWith('ruta');
  });
  it.each([null, { size: 99, contentType: 'application/pdf' }, { size: 100, contentType: 'image/png' }])('rechaza archivo inexistente o distinto a metadatos', async (data) => {
    await expect(verificarArchivoRespaldo(clienteArchivo(data).cliente, 'ruta', { tamanoBytes: 100, mimeType: 'application/pdf' })).rejects.toThrow('no está completa');
  });
  it('respeta un rechazo de RLS o indisponibilidad del servicio', async () => {
    await expect(verificarArchivoRespaldo(clienteArchivo(null, { status: 403 }).cliente, 'ruta', { tamanoBytes: 100, mimeType: 'application/pdf' })).rejects.toThrow('conserva sus datos');
  });
});
