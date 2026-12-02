import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { organizacionUpdateSchema } from './schemas';
import { listarOrganizaciones } from './queries';
import {
  actualizarOrganizacion,
  archivarOrganizacion,
  MENSAJE_SIN_PERMISO,
  reactivarOrganizacion,
} from './mutations';
import { ConflictoEdicionError } from '@/lib/concurrencia';

const ID = '30000000-0000-4000-8000-000000000001';

/**
 * Cliente falso que registra cada llamada del constructor de consultas y
 * resuelve con la respuesta indicada.
 */
function clienteFalso(respuesta: { data: unknown; error: unknown } | Record<string, { data: unknown; error: unknown }>) {
  const llamadas: [string, unknown[]][] = [];
  
  const fromSpy = vi.fn((tabla: string) => {
    const consulta: Record<string, unknown> = {};
    for (const metodo of ['select', 'eq', 'is', 'ilike', 'in', 'order', 'update']) {
      consulta[metodo] = (...args: unknown[]) => {
        llamadas.push([metodo, args]);
        return consulta;
      };
    }
    const res = 'data' in respuesta ? respuesta : (respuesta[tabla] || { data: [], error: null });
    consulta.then = (resolver: (v: unknown) => unknown) => Promise.resolve(res).then(resolver);
    return consulta;
  });

  const cliente = { from: fromSpy } as unknown as SupabaseClient<Database>;
  return { cliente, llamadas, fromSpy };
}

describe('correo «No posee» reemplazable después (RF23)', () => {
  it('la edición acepta reemplazar la marca por el dato real', () => {
    const r = organizacionUpdateSchema.safeParse({
      id: ID,
      version: 1,
      correo: { posee: true, direccion: 'contacto@aromos.cl', titular: 'organizacion' },
    });
    expect(r.success).toBe(true);
  });

  it('y sigue exigiendo el titular del correo', () => {
    const r = organizacionUpdateSchema.safeParse({ id: ID, version: 1, correo: { posee: true, direccion: 'a@b.cl' } });
    expect(r.success).toBe(false);
  });
});

describe('búsqueda por nombre (RF20)', () => {
  it('«MAIPÚ» se busca como «maipu» contra la columna normalizada', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [], error: null });
    await listarOrganizaciones(cliente, { q: '  MAIPÚ ' });
    expect(llamadas).toContainEqual(['ilike', ['nombre_normalizado', '%maipu%']]);
  });

  it('escapa los comodines de LIKE que escribe la persona', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [], error: null });
    await listarOrganizaciones(cliente, { q: '50%_' });
    expect(llamadas).toContainEqual(['ilike', ['nombre_normalizado', '%50\\%\\_%']]);
  });

  it('el listado activo excluye las históricas y las eliminadas (HU10)', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [], error: null });
    await listarOrganizaciones(cliente);
    expect(llamadas).toContainEqual(['eq', ['estado', 'activa']]);
    expect(llamadas).toContainEqual(['is', ['eliminado_en', null]]);
  });
});

describe('archivo histórico sin permiso (RF26)', () => {
  it('archivar sin filas afectadas informa el rechazo en vez de fingir éxito', async () => {
    const { cliente } = clienteFalso({ data: [], error: null });
    await expect(archivarOrganizacion(cliente, ID)).rejects.toThrow(MENSAJE_SIN_PERMISO);
  });

  it('reactivar solo actúa sobre una histórica', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [{ id: ID }], error: null });
    await reactivarOrganizacion(cliente, ID);
    expect(llamadas).toContainEqual(['eq', ['estado', 'historica']]);
  });
});

describe('edición con control de concurrencia (RNF22)', () => {
  /** Cliente cuyo UPDATE no afecta filas y cuya relectura devuelve `versionActual`. */
  function clienteConUpdateVacio(versionActual: number) {
    const cadena: Record<string, unknown> = {};
    cadena.eq = () => cadena;
    cadena.select = () => Promise.resolve({ data: [], error: null });
    return {
      from: () => ({
        update: () => cadena,
        select: () => ({
          eq: () => ({ maybeSingle: () => Promise.resolve({ data: { version: versionActual }, error: null }) }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;
  }

  it('la edición exige la versión que se leyó', () => {
    expect(organizacionUpdateSchema.safeParse({ id: ID, nombre: 'Nuevo' }).success).toBe(false);
    expect(organizacionUpdateSchema.safeParse({ id: ID, version: 0, nombre: 'Nuevo' }).success).toBe(false);
    expect(organizacionUpdateSchema.safeParse({ id: ID, version: 2, nombre: 'Nuevo' }).success).toBe(true);
  });

  it('si otra persona guardó antes, el segundo recibe el conflicto y no sobrescribe', async () => {
    await expect(
      actualizarOrganizacion(clienteConUpdateVacio(5), { id: ID, version: 3, nombre: 'Mío' })
    ).rejects.toBeInstanceOf(ConflictoEdicionError);
  });

  it('un permiso denegado sigue siendo un error de permiso, no un conflicto', async () => {
    await expect(
      actualizarOrganizacion(clienteConUpdateVacio(3), { id: ID, version: 3, nombre: 'Mío' })
    ).rejects.not.toBeInstanceOf(ConflictoEdicionError);
  });
});

describe('filtro por Programa mediante Planes (S3-T05)', () => {
  it('consulta los Programas a través de planes.organizacion_id sin tabla puente', async () => {
    const { cliente, fromSpy } = clienteFalso({
      planes: { data: [{ organizacion_id: ID }], error: null },
      organizaciones: { data: [{ id: ID, nombre: 'Org 1' }], error: null },
    });
    
    await listarOrganizaciones(cliente, { programaId: 'prog-1' });
    
    expect(fromSpy).toHaveBeenCalledWith('planes');
  });

  it('Organización sin Planes devuelve lista vacía sin consultar organizaciones', async () => {
    const { cliente, fromSpy } = clienteFalso({
      planes: { data: [], error: null },
      organizaciones: { data: [{ id: ID, nombre: 'Org 1' }], error: null },
    });
    
    const resultado = await listarOrganizaciones(cliente, { programaId: 'prog-1' });
    
    expect(resultado).toEqual([]);
    expect(fromSpy).toHaveBeenCalledWith('planes');
  });

  it('varios Planes del mismo Programa no duplican Organizaciones', async () => {
    const { cliente, llamadas } = clienteFalso({
      planes: { 
        data: [{ organizacion_id: ID }, { organizacion_id: ID }], 
        error: null 
      },
      organizaciones: { data: [{ id: ID, nombre: 'Org 1' }], error: null },
    });
    
    await listarOrganizaciones(cliente, { programaId: 'prog-1' });
    
    expect(llamadas).toContainEqual(['in', ['id', [ID]]]);
  });

  it('combina país, programa y búsqueda por nombre conservando condiciones', async () => {
    const { cliente, llamadas } = clienteFalso({
      planes: { data: [{ organizacion_id: ID }], error: null },
      organizaciones: { data: [{ id: ID, nombre: 'Org 1' }], error: null },
    });
    
    await listarOrganizaciones(cliente, { paisId: 'CL', programaId: 'prog-1', q: 'Niños' });
    
    expect(llamadas).toContainEqual(['eq', ['pais_id', 'CL']]);
    expect(llamadas).toContainEqual(['ilike', ['nombre_normalizado', '%ninos%']]);
    expect(llamadas).toContainEqual(['in', ['id', [ID]]]);
  });

  it('diferencia errores de lectura de una lista vacía', async () => {
    const errorFalso = new Error('Permiso denegado por RLS');
    const { cliente } = clienteFalso({
      planes: { data: null, error: errorFalso },
      organizaciones: { data: [], error: null },
    });
    
    await expect(listarOrganizaciones(cliente, { programaId: 'prog-1' })).rejects.toThrow('Permiso denegado por RLS');
  });
});
