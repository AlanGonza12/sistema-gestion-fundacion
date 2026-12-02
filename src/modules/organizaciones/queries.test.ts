import { describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import {
  listarOrganizaciones,
  listarOrganizacionesHistoricas,
  buscarOrganizacionesPorNombre,
  obtenerOrganizacion,
  obtenerFichaOrganizacion,
  contarOrganizacionesPorPais,
} from './queries';

const ID = '30000000-0000-4000-8000-000000000001';

/** Crea un cliente cuyo `then` resuelve con `respuesta`. */
function mkClient(respuesta: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'is', 'ilike', 'in', 'order', 'update']) {
    chain[m] = vi.fn().mockReturnValue(chain);
  }
  chain['single'] = vi.fn().mockResolvedValue(respuesta);
  chain['maybeSingle'] = vi.fn().mockResolvedValue(respuesta);
  chain['then'] = (resolver: (v: unknown) => unknown) =>
    Promise.resolve(respuesta).then(resolver);
  return { from: vi.fn().mockReturnValue(chain) } as unknown as SupabaseClient<Database>;
}

// ─── listarOrganizaciones ────────────────────────────────────────────────────

describe('organizaciones/queries — listarOrganizaciones', () => {
  it('devuelve la lista cuando la consulta tiene éxito', async () => {
    const data = [{ id: ID, nombre: 'Org A' }];
    const supabase = mkClient({ data, error: null });
    const res = await listarOrganizaciones(supabase);
    expect(res).toEqual(data);
  });

  it('lanza el error cuando la consulta falla', async () => {
    const errorFalso = new Error('RLS denegado');
    const supabase = mkClient({ data: null, error: errorFalso });
    await expect(listarOrganizaciones(supabase)).rejects.toThrow('RLS denegado');
  });

  it('aplica filtro por paisId cuando se proporciona', async () => {
    const chain: Record<string, unknown> = {};
    const llamadas: [string, unknown[]][] = [];
    for (const m of ['select', 'eq', 'is', 'ilike', 'in', 'order']) {
      chain[m] = (...args: unknown[]) => { llamadas.push([m, args]); return chain; };
    }
    chain['then'] = (resolver: (v: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolver);
    const supabase = { from: vi.fn().mockReturnValue(chain) } as unknown as SupabaseClient<Database>;

    await listarOrganizaciones(supabase, { paisId: 'CL' });
    expect(llamadas).toContainEqual(['eq', ['pais_id', 'CL']]);
  });
});

// ─── listarOrganizacionesHistoricas ──────────────────────────────────────────

describe('organizaciones/queries — listarOrganizacionesHistoricas', () => {
  it('devuelve históricas correctamente', async () => {
    const data = [{ id: ID, nombre: 'Org Histórica', estado: 'historica' }];
    const supabase = mkClient({ data, error: null });
    const res = await listarOrganizacionesHistoricas(supabase);
    expect(res).toEqual(data);
  });

  it('lanza el error cuando la consulta falla', async () => {
    const errorFalso = new Error('Falla de BD');
    const supabase = mkClient({ data: null, error: errorFalso });
    await expect(listarOrganizacionesHistoricas(supabase)).rejects.toThrow('Falla de BD');
  });

  it('aplica filtro por paisId cuando se proporciona', async () => {
    const chain: Record<string, unknown> = {};
    const llamadas: [string, unknown[]][] = [];
    for (const m of ['select', 'eq', 'is', 'order']) {
      chain[m] = (...args: unknown[]) => { llamadas.push([m, args]); return chain; };
    }
    chain['then'] = (resolver: (v: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolver);
    const supabase = { from: vi.fn().mockReturnValue(chain) } as unknown as SupabaseClient<Database>;

    await listarOrganizacionesHistoricas(supabase, { paisId: 'AR' });
    expect(llamadas).toContainEqual(['eq', ['pais_id', 'AR']]);
  });

  it('no aplica filtro por paisId cuando es nulo', async () => {
    const chain: Record<string, unknown> = {};
    const llamadas: [string, unknown[]][] = [];
    for (const m of ['select', 'eq', 'is', 'order']) {
      chain[m] = (...args: unknown[]) => { llamadas.push([m, args]); return chain; };
    }
    chain['then'] = (resolver: (v: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolver);
    const supabase = { from: vi.fn().mockReturnValue(chain) } as unknown as SupabaseClient<Database>;

    await listarOrganizacionesHistoricas(supabase, { paisId: null });
    // pais_id NO debe aparecer en las llamadas a eq cuando paisId es null
    expect(llamadas).not.toContainEqual(expect.arrayContaining(['eq', expect.arrayContaining(['pais_id'])]));
  });
});

// ─── buscarOrganizacionesPorNombre ───────────────────────────────────────────

describe('organizaciones/queries — buscarOrganizacionesPorNombre', () => {
  it('devuelve resultados cuando la búsqueda tiene éxito', async () => {
    const data = [{ id: ID, nombre: 'Fundación' }];
    const supabase = mkClient({ data, error: null });
    const res = await buscarOrganizacionesPorNombre(supabase, 'fundacion');
    expect(res).toEqual(data);
  });

  it('lanza el error cuando la consulta falla', async () => {
    const errorFalso = new Error('Tiempo de espera agotado');
    const supabase = mkClient({ data: null, error: errorFalso });
    await expect(buscarOrganizacionesPorNombre(supabase, 'test')).rejects.toThrow('Tiempo de espera agotado');
  });

  it('normaliza texto con tildes antes de buscar (MAIPÚ → maipu)', async () => {
    const chain: Record<string, unknown> = {};
    const llamadas: [string, unknown[]][] = [];
    for (const m of ['select', 'eq', 'is', 'ilike', 'order']) {
      chain[m] = (...args: unknown[]) => { llamadas.push([m, args]); return chain; };
    }
    chain['then'] = (resolver: (v: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolver);
    const supabase = { from: vi.fn().mockReturnValue(chain) } as unknown as SupabaseClient<Database>;

    await buscarOrganizacionesPorNombre(supabase, '  MAIPÚ ');
    expect(llamadas).toContainEqual(['ilike', ['nombre_normalizado', '%maipu%']]);
  });
});

// ─── obtenerOrganizacion ─────────────────────────────────────────────────────

describe('organizaciones/queries — obtenerOrganizacion', () => {
  it('devuelve la organización cuando existe', async () => {
    const data = { id: ID, nombre: 'Org Test' };
    const supabase = mkClient({ data, error: null });
    const res = await obtenerOrganizacion(supabase, ID);
    expect(res).toEqual(data);
  });

  it('lanza el error cuando la consulta falla', async () => {
    const errorFalso = new Error('No encontrado');
    const supabase = mkClient({ data: null, error: errorFalso });
    await expect(obtenerOrganizacion(supabase, ID)).rejects.toThrow('No encontrado');
  });
});

// ─── obtenerFichaOrganizacion ────────────────────────────────────────────────

describe('organizaciones/queries — obtenerFichaOrganizacion', () => {
  it('devuelve la ficha cuando existe', async () => {
    const data = { id: ID, nombre: 'Org Test', pais: { id: 'CL', nombre: 'Chile' } };
    const supabase = mkClient({ data, error: null });
    const res = await obtenerFichaOrganizacion(supabase, ID);
    expect(res).toEqual(data);
  });

  it('devuelve null cuando la organización no existe', async () => {
    const supabase = mkClient({ data: null, error: null });
    const res = await obtenerFichaOrganizacion(supabase, 'no-existe');
    expect(res).toBeNull();
  });

  it('lanza el error cuando la consulta falla', async () => {
    const errorFalso = new Error('Permiso denegado');
    const supabase = mkClient({ data: null, error: errorFalso });
    await expect(obtenerFichaOrganizacion(supabase, ID)).rejects.toThrow('Permiso denegado');
  });
});

// ─── contarOrganizacionesPorPais ─────────────────────────────────────────────

describe('organizaciones/queries — contarOrganizacionesPorPais', () => {
  it('devuelve conteos correctos cuando ambas consultas tienen éxito', async () => {
    // Usamos mocks paralelos en lugar del helper (más fácil de controlar Promise.all)
    let callIndex = 0;
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockImplementation(() => {
        const index = callIndex++;
        return {
          then: (resolver: (v: unknown) => unknown) =>
            Promise.resolve({ count: index === 0 ? 5 : 3, error: null }).then(resolver),
        };
      }),
    });

    const supabase = { from: mockFrom } as unknown as SupabaseClient<Database>;
    const res = await contarOrganizacionesPorPais(supabase);
    expect(res.activas).toBe(5);
    expect(res.historicas).toBe(3);
    expect(res.total).toBe(8);
  });

  it('devuelve 0 cuando count es null (sin registros)', async () => {
    let callIndex = 0;
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockImplementation(() => {
        callIndex++;
        return {
          then: (resolver: (v: unknown) => unknown) =>
            Promise.resolve({ count: null, error: null }).then(resolver),
        };
      }),
    });

    const supabase = { from: mockFrom } as unknown as SupabaseClient<Database>;
    const res = await contarOrganizacionesPorPais(supabase);
    expect(res.activas).toBe(0);
    expect(res.historicas).toBe(0);
    expect(res.total).toBe(0);
  });

  it('lanza el error de activas cuando falla la primera consulta', async () => {
    const errorActivas = new Error('RLS en activas');
    let callIndex = 0;
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockImplementation(() => {
        const index = callIndex++;
        return {
          then: (resolver: (v: unknown) => unknown) =>
            Promise.resolve({
              count: null,
              error: index === 0 ? errorActivas : null,
            }).then(resolver),
        };
      }),
    });

    const supabase = { from: mockFrom } as unknown as SupabaseClient<Database>;
    await expect(contarOrganizacionesPorPais(supabase)).rejects.toThrow('RLS en activas');
  });

  it('lanza el error de históricas cuando falla la segunda consulta', async () => {
    const errorHistoricas = new Error('RLS en históricas');
    let callIndex = 0;
    const mockFrom = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockImplementation(() => {
        const index = callIndex++;
        return {
          then: (resolver: (v: unknown) => unknown) =>
            Promise.resolve({
              count: null,
              error: index === 1 ? errorHistoricas : null,
            }).then(resolver),
        };
      }),
    });

    const supabase = { from: mockFrom } as unknown as SupabaseClient<Database>;
    await expect(contarOrganizacionesPorPais(supabase)).rejects.toThrow('RLS en históricas');
  });

  it('aplica filtro por paisId cuando se proporciona', async () => {
    const llamadas: [string, unknown[]][] = [];
    let callIndex = 0;
    const chain: Record<string, unknown> = {};
    chain.select = (...args: unknown[]) => { llamadas.push(['select', args]); return chain; };
    chain.eq = (...args: unknown[]) => { llamadas.push(['eq', args]); return chain; };
    chain.is = (...args: unknown[]) => {
      llamadas.push(['is', args]);
      callIndex++;
      return {
        eq: (...eqArgs: unknown[]) => {
          llamadas.push(['eq', eqArgs]);
          return {
            then: (resolver: (v: unknown) => unknown) =>
              Promise.resolve({ count: 0, error: null }).then(resolver),
          };
        },
        then: (resolver: (v: unknown) => unknown) =>
          Promise.resolve({ count: 0, error: null }).then(resolver),
      };
    };

    const supabase = { from: vi.fn().mockReturnValue(chain) } as unknown as SupabaseClient<Database>;
    await contarOrganizacionesPorPais(supabase, 'CL');
    // Debe haberse incluido 'pais_id' en las llamadas eq
    expect(llamadas).toContainEqual(['eq', ['pais_id', 'CL']]);
  });
});
