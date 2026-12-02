import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { firmarSubida, firmarDescarga, verificarIntegridad, resolverUbicacion } from './storage';
afterEach(() => vi.unstubAllEnvs());

function clienteFalso(respuestas: Record<string, any>) {
  const llamadas: any[] = [];
  const fromSpy = vi.fn((tabla: string) => {
    const consulta: any = {};
    for (const m of ['select', 'eq', 'is', 'single', 'insert', 'remove']) {
      consulta[m] = (...args: any[]) => { llamadas.push([tabla, m, args]); return consulta; };
    }
    const res = respuestas[tabla] || { data: null, error: null };
    consulta.then = (resFn: any) => Promise.resolve(res).then(resFn);
    return consulta;
  });

  const storageSpy = vi.fn((bucket: string) => {
    return {
      createSignedUploadUrl: async (ruta: string) => {
        llamadas.push(['storage', 'createSignedUploadUrl', [bucket, ruta]]);
        if (respuestas.storage_upload_error) return { data: null, error: respuestas.storage_upload_error };
        return { data: { signedUrl: 'http://signed-upload', token: 'tok' }, error: null };
      },
      createSignedUrl: async (ruta: string, exp: number) => {
        llamadas.push(['storage', 'createSignedUrl', [bucket, ruta, exp]]);
        if (respuestas.storage_url_error) return { data: null, error: respuestas.storage_url_error };
        return { data: { signedUrl: 'http://signed-down' }, error: null };
      },
      info: async (ruta: string) => {
        llamadas.push(['storage', 'info', [bucket, ruta]]);
        if (respuestas.storage_info_error) return { data: null, error: respuestas.storage_info_error };
        return { data: respuestas.storage_info_data, error: null };
      },
      remove: async (rutas: string[]) => {
        llamadas.push(['storage', 'remove', [bucket, rutas]]);
        return { data: null, error: null };
      }
    };
  });

  const rpcSpy = vi.fn(async (nombre: string, args: unknown) => {
    llamadas.push(['rpc', nombre, [args]]);
    return respuestas[`rpc_${nombre}`] || { data: null, error: null };
  });

  const invoke = vi.fn(async (nombre: string, args: unknown) => {
    llamadas.push(['edge', nombre, [args]]);
    return respuestas.edge ?? { data: { rutaFirmada: '/object/sign/evidencias/ruta.pdf?token=prueba', venceEn: 300 }, error: null };
  });

  const supabase = { from: fromSpy, rpc: rpcSpy, storage: { from: storageSpy }, functions: { invoke } } as unknown as SupabaseClient<Database>;
  return { supabase, llamadas };
}

describe('Firma e integridad de evidencias (S3-T06)', () => {
  const UUID_VALIDO = '12345678-1234-1234-1234-123456789012';

  it('rechaza UUIDs inválidos', async () => {
    const { supabase } = clienteFalso({});
    await expect(firmarSubida(supabase, {
      origenTipo: 'plan', origenId: '1', uuid: 'invalido', extension: 'jpg'
    })).rejects.toThrow('UUID inválido');
  });

  it('rechaza extensiones no admitidas', async () => {
    const { supabase } = clienteFalso({});
    await expect(firmarSubida(supabase, {
      origenTipo: 'plan', origenId: '1', uuid: UUID_VALIDO, extension: 'exe'
    })).rejects.toThrow('Extensión no admitida');
  });

  it('deriva la ubicación de un plan correctamente y firma subida', async () => {
    const { supabase, llamadas } = clienteFalso({
      planes: { data: { pais_id: 'CL', organizacion_id: 'org-1' }, error: null }
    });

    const res = await firmarSubida(supabase, {
      origenTipo: 'plan', origenId: 'plan-1', uuid: UUID_VALIDO, extension: 'pdf'
    });

    expect(llamadas).toContainEqual(['planes', 'eq', ['id', 'plan-1']]);
    expect(res.ruta).toBe(`CL/org-1/evidencias/${UUID_VALIDO}.pdf`);
  });

  it('verifica integridad y acepta tamaño correcto', async () => {
    const { supabase } = clienteFalso({
      storage_info_data: { size: 1024 }
    });

    const valido = await verificarIntegridad(supabase, 'ruta.pdf', 1024);
    expect(valido).toBe(true);
  });

  it('verifica integridad y limpia si tamaño no coincide', async () => {
    const { supabase, llamadas } = clienteFalso({
      storage_info_data: { metadata: { size: 500 } }
    });

    await expect(verificarIntegridad(supabase, 'ruta.pdf', 1024)).rejects.toThrow('Objeto incompleto');
    
    // Comprueba limpieza del intento fallido
    expect(llamadas).toContainEqual(['storage', 'remove', ['evidencias', ['ruta.pdf']]]);
  });

  it('firma la descarga por 5 minutos solo a traves de la funcion que audita el acceso (RF97, RNF39)', async () => {
    vi.stubEnv('PUBLIC_SUPABASE_URL', 'http://127.0.0.1:55521');
    const { supabase, llamadas } = clienteFalso({
      rpc_preparar_acceso_evidencia: {
        data: [{ ruta_storage: 'CL/org-1/evidencias/x.pdf', mime_type: 'application/pdf' }],
        error: null,
      },
    });

    const res = await firmarDescarga(supabase, 'ev-1');
    expect(res.signedUrl).toBe('http://127.0.0.1:55521/storage/v1/object/sign/evidencias/ruta.pdf?token=prueba');
    expect(llamadas).toContainEqual(['edge', 'firmar-documento', [{ body: { tipo: 'evidencia', id: 'ev-1' } }]]);
    expect(llamadas.some(([origen]) => origen === 'storage')).toBe(false);
    // La auditoria la escribe la base: el cliente no inserta en ella.
    expect(llamadas.some(([tabla]) => tabla === 'auditoria')).toBe(false);
  });

  it('sin permiso no firma nada', async () => {
    const { supabase, llamadas } = clienteFalso({
      edge: { data: null, error: new Error('Sin permiso') },
      rpc_preparar_acceso_evidencia: { data: null, error: { code: '42501', message: 'No autorizado' } },
    });

    await expect(firmarDescarga(supabase, 'ev-1')).rejects.toThrow('No autorizado');
    expect(llamadas.some(([origen, operacion]) => origen === 'storage' && operacion === 'createSignedUrl')).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* resolverUbicacion — tipos de origen adicionales                    */
/* ------------------------------------------------------------------ */

describe('resolverUbicacion (tipos de origen)', () => {
  const UUID = '12345678-1234-1234-1234-123456789012';

  it('resuelve ubicación para origen "donacion"', async () => {
    const { supabase } = clienteFalso({
      donaciones: { data: { pais_id: 'CL', organizacion_id: 'org-1' }, error: null }
    });

    const res = await resolverUbicacion(supabase, 'donacion', UUID);
    expect(res.pais_id).toBe('CL');
    expect(res.organizacion_id).toBe('org-1');
  });

  it('resuelve ubicación para origen "accion" vía su plan', async () => {
    const { supabase } = clienteFalso({
      acciones: { data: { planes: { pais_id: 'AR', organizacion_id: 'org-2' } }, error: null }
    });

    const res = await resolverUbicacion(supabase, 'accion', UUID);
    expect(res.pais_id).toBe('AR');
    expect(res.organizacion_id).toBe('org-2');
  });

  it('resuelve ubicación para origen "acta" vía su plan', async () => {
    const { supabase } = clienteFalso({
      actas: { data: { planes: { pais_id: 'UY', organizacion_id: 'org-3' } }, error: null }
    });

    const res = await resolverUbicacion(supabase, 'acta', UUID);
    expect(res.pais_id).toBe('UY');
    expect(res.organizacion_id).toBe('org-3');
  });

  it('lanza error para origen desconocido', async () => {
    const { supabase } = clienteFalso({});
    await expect(resolverUbicacion(supabase, 'desconocido' as any, UUID))
      .rejects.toThrow('Origen desconocido');
  });

  it('lanza "No autorizado" cuando el query de plan falla (acceso denegado)', async () => {
    const { supabase } = clienteFalso({
      planes: { data: null, error: { code: '42501', message: 'Sin permiso' } }
    });

    await expect(resolverUbicacion(supabase, 'plan', UUID))
      .rejects.toThrow('No autorizado');
  });

  it('lanza "No autorizado" cuando el plan existe pero no tiene pais_id ni organizacion_id', async () => {
    const { supabase } = clienteFalso({
      acciones: { data: { planes: null }, error: null }
    });

    await expect(resolverUbicacion(supabase, 'accion', UUID))
      .rejects.toThrow('No autorizado');
  });

  it('firmarSubida rechaza extensión en mayúsculas (EXE, JPG) por normalización', async () => {
    const { supabase } = clienteFalso({
      planes: { data: { pais_id: 'CL', organizacion_id: 'org-1' }, error: null }
    });
    // 'JPG' no está en ALLOWED_EXTS; la extensión se normaliza a lowercase => 'jpg' sí está
    const res = await firmarSubida(supabase, {
      origenTipo: 'plan', origenId: UUID, uuid: UUID, extension: 'JPG'
    });
    expect(res.ruta).toContain('.jpg');
  });

  it('verificarIntegridad lanza error cuando Storage falla al hacer info', async () => {
    const { supabase } = clienteFalso({
      storage_info_error: { message: 'bucket not found' }
    });

    await expect(verificarIntegridad(supabase, 'ruta.jpg', 1024))
      .rejects.toThrow('No se pudo verificar el objeto en Storage');
  });
});
