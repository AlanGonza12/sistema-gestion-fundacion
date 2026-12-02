import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { paisesConEscritura, puedeEscribirPais } from './permisos';

/**
 * Fallos de la consulta de permisos (S4-T09, RF18, RNF38).
 *
 * Complementa permisos.test.ts (pareja 3) con los modos de fallo: ante
 * cualquier duda la interfaz debe ocultar la edicion, nunca concederla por
 * defecto. La frontera real sigue siendo RLS (pgTAP 02 y 33).
 */

type Rpc = (fn: string, args: { p_pais_id: string }) => Promise<{ data: unknown; error: unknown }>;

function cliente(rpc: Rpc) {
  return { rpc: vi.fn(rpc) } as unknown as SupabaseClient<Database>;
}

/**
 * Cliente real de supabase-js cuyo fetch falla. Asi se prueba lo que pasa de
 * verdad con la red caida: la libreria convierte el fallo en `error` y no
 * rechaza la promesa, y permisos.ts debe negar a partir de ese `error`.
 */
function clienteSinRed(fallo: Error) {
  return createClient<Database>('http://127.0.0.1:1', 'clave-anonima-de-prueba', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async () => {
        throw fallo;
      },
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('puedeEscribirPais ante fallos', () => {
  it('error de PostgREST: niega', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = cliente(async () => ({ data: true, error: { message: 'JWT expired' } }));
    expect(await puedeEscribirPais(c, 'cl')).toBe(false);
  });

  it('red caida con el cliente real: niega', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = clienteSinRed(new TypeError('fetch failed'));
    await expect(puedeEscribirPais(c, 'cl')).resolves.toBe(false);
  });

  it('tiempo agotado con el cliente real: niega', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = clienteSinRed(new DOMException('The operation was aborted', 'AbortError'));
    await expect(puedeEscribirPais(c, 'cl')).resolves.toBe(false);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['texto "true"', 'true'],
    ['numero 1', 1],
    ['objeto', { puede: true }],
  ])('respuesta sin error pero %s: niega (solo true literal concede)', async (_caso, data) => {
    const c = cliente(async () => ({ data, error: null }));
    expect(await puedeEscribirPais(c, 'cl')).toBe(false);
  });
});

describe('paisesConEscritura ante fallos', () => {
  it('un pais con error queda fuera sin afectar a los demas', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = cliente(async (_fn, { p_pais_id }) =>
      p_pais_id === 'ar' ? { data: null, error: { message: 'caida' } } : { data: true, error: null }
    );
    expect([...(await paisesConEscritura(c, ['cl', 'ar', 'uy']))].sort()).toEqual(['cl', 'uy']);
  });

  it('con la red caida no concede ningun pais ni rompe el listado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = clienteSinRed(new TypeError('fetch failed'));
    await expect(paisesConEscritura(c, ['cl', 'ar'])).resolves.toEqual(new Set());
  });
});
