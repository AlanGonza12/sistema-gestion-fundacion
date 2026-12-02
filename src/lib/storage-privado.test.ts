import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { firmarDocumentoPrivado } from './storage-privado';
import { crearHandler } from '../../supabase/functions/firmar-documento/handler';

const id = '10000000-0000-4000-8000-000000000001';
const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status });
const solicitud = (body: unknown = { tipo: 'evidencia', id }, token = 'jwt-usuario') => new Request('https://edge.test', {
  method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body),
});
const handler = (transporte: typeof fetch) => crearHandler({ url: 'https://supabase.test', anonKey: 'publica', serviceKey: 'privada', transporte });
afterEach(() => vi.unstubAllEnvs());

describe('S6-T09: firma privada con autorización y auditoría', () => {
  it.each([['evidencia', 'evidencias', 'preparar_acceso_evidencia', 300], ['legal', 'legal', 'preparar_descarga_documento_legal', 60]] as const)(
    '%s valida Auth, audita con JWT real y luego firma con privilegio limitado a Edge', async (tipo, bucket, rpc, ttl) => {
      const transporte = vi.fn().mockResolvedValueOnce(respuesta({ id }))
        .mockResolvedValueOnce(respuesta([{ ruta_storage: 'pais/org/archivo.pdf' }]))
        .mockResolvedValueOnce(respuesta({ signedURL: `/object/sign/${bucket}/pais/org/archivo.pdf?token=x` }));
      const r = await handler(transporte)(solicitud({ tipo, id }));
      expect(r.status).toBe(200);
      expect(transporte.mock.calls[0][0]).toBe('https://supabase.test/auth/v1/user');
      expect(transporte.mock.calls[1][0]).toBe(`https://supabase.test/rest/v1/rpc/${rpc}`);
      expect(transporte.mock.calls[1][1].headers.Authorization).toBe('Bearer jwt-usuario');
      expect(transporte.mock.calls[1][1].headers.apikey).toBe('publica');
      expect(transporte.mock.calls[2][1].headers.Authorization).toBe('Bearer privada');
      expect(JSON.parse(transporte.mock.calls[2][1].body)).toEqual({ expiresIn: ttl });
      expect(await r.json()).toEqual({ rutaFirmada: `/object/sign/${bucket}/pais/org/archivo.pdf?token=x`, venceEn: ttl });
      expect(r.headers.get('Cache-Control')).toContain('no-store');
    });
  it.each([401, 500])('Auth %s no llega al RPC ni a Storage', async status => {
    const transporte = vi.fn().mockResolvedValue(respuesta({}, status));
    const r = await handler(transporte)(solicitud());
    expect(r.status).toBe(status === 401 ? 401 : 503);
    expect(transporte).toHaveBeenCalledTimes(1);
  });
  it.each([403, 500])('RPC %s no llega a Storage ni expone datos', async status => {
    const transporte = vi.fn().mockResolvedValueOnce(respuesta({ id })).mockResolvedValueOnce(respuesta({ secreto: 'privada' }, status));
    const r = await handler(transporte)(solicitud());
    expect(r.status).toBe(status === 403 ? 403 : 503);
    expect(transporte).toHaveBeenCalledTimes(2);
    expect(await r.text()).not.toContain('privada');
  });
  it.each([{ tipo: 'evidencia', id, expiresIn: 900 }, { tipo: 'legal', id, bucket: 'otro' }, { tipo: 'otro', id }, { tipo: 'evidencia', id: 'no' }, null])(
    'rechaza identidad de archivo manipulada %o', async body => {
      const transporte = vi.fn();
      expect((await handler(transporte)(solicitud(body))).status).toBe(400);
      expect(transporte).not.toHaveBeenCalled();
    });
  it('anónimo y método no autorizado no llaman servicios', async () => {
    const transporte = vi.fn();
    expect((await handler(transporte)(solicitud(undefined, ''))).status).toBe(401);
    expect((await handler(transporte)(new Request('https://edge.test'))).status).toBe(405);
    expect(transporte).not.toHaveBeenCalled();
  });
  it('fallo de red no expone la clave privilegiada', async () => {
    const r = await handler(vi.fn().mockRejectedValue(new Error('privada')))(solicitud());
    expect(r.status).toBe(503); expect(await r.text()).not.toContain('privada');
  });
  it('el cliente servidor conserva TTL legal y construye la URL en Supabase', async () => {
    vi.stubEnv('PUBLIC_SUPABASE_URL', 'https://supabase.test');
    const invoke = vi.fn().mockResolvedValue({ data: { rutaFirmada: '/object/sign/legal/ruta.pdf?token=x', venceEn: 60 }, error: null });
    const r = await firmarDocumentoPrivado({ functions: { invoke } } as unknown as SupabaseClient, 'legal', id);
    expect(r.signedUrl).toBe('https://supabase.test/storage/v1/object/sign/legal/ruta.pdf?token=x&download=');
  });
  it.each([
    { rutaFirmada: 'https://ajeno.test/privado?token=x', venceEn: 300 },
    { rutaFirmada: '/object/sign/evidencias/../../legal/archivo?token=x', venceEn: 300 },
    { rutaFirmada: '/object/sign/evidencias/archivo', venceEn: 300 },
    { rutaFirmada: '/object/sign/evidencias/archivo?token=x', venceEn: 301 },
  ])('rechaza firma manipulada %o', async data => {
    vi.stubEnv('PUBLIC_SUPABASE_URL', 'https://supabase.test');
    const cliente = { functions: { invoke: vi.fn().mockResolvedValue({ data, error: null }) } } as unknown as SupabaseClient;
    await expect(firmarDocumentoPrivado(cliente, 'evidencia', id)).rejects.toThrow();
  });
});
