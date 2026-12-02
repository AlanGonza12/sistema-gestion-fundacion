import { describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import {
  crearOrganizacion,
  actualizarOrganizacion,
  archivarOrganizacion,
  reactivarOrganizacion,
  MENSAJE_SIN_PERMISO,
  MENSAJE_HISTORICA,
} from './mutations';

/** UUID de prueba fijo */
const ID = '30000000-0000-4000-8000-000000000001';

/** Input mínimo válido para crear */
const inputCrear = {
  nombre: 'Fundación Ejemplo',
  representante: 'Juan Pérez',
  telefono: { numero: '+56912345678', tipo: 'movil', titular: 'organizacion' },
  correo: { posee: false },
  redesSociales: { posee: false },
  paisId: '00000000-0000-4000-8000-000000000001',
  region: 'Metropolitana',
  comuna: 'Santiago',
  direccion: 'Calle 123',
  tipo: 'centro_comunitario',
  publicoObjetivo: 'Familias vulnerables',
  beneficiariosAtendidos: 100,
  descripcion: 'Organización de ayuda comunitaria',
} as unknown as Parameters<typeof crearOrganizacion>[1];

// ─── helpers ────────────────────────────────────────────────────────────────

function mkClienteCrud(overrides: {
  insertData?: unknown;
  insertError?: unknown;
  updateData?: unknown;
  updateError?: unknown;
} = {}) {
  return {
    from: vi.fn().mockReturnValue({
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: overrides.insertData ?? { id: ID },
        error: overrides.insertError ?? null,
      }),
    }),
  } as unknown as SupabaseClient<Database>;
}

function mkClienteUpdate(overrides: {
  selectData?: unknown;
  selectError?: unknown;
} = {}) {
  return {
    from: vi.fn().mockReturnValue({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({
        data: overrides.selectData ?? [{ id: ID }],
        error: overrides.selectError ?? null,
      }),
    }),
  } as unknown as SupabaseClient<Database>;
}

// ─── crearOrganizacion ───────────────────────────────────────────────────────

describe('organizaciones/mutations — crearOrganizacion', () => {
  it('devuelve el id cuando la inserción tiene éxito', async () => {
    const supabase = mkClienteCrud({ insertData: { id: ID } });
    const res = await crearOrganizacion(supabase, inputCrear);
    expect(res).toEqual({ id: ID });
  });

  it('lanza MENSAJE_SIN_PERMISO cuando el error es 42501', async () => {
    const supabase = mkClienteCrud({ insertData: null, insertError: { code: '42501', message: 'rls' } });
    await expect(crearOrganizacion(supabase, inputCrear)).rejects.toThrow(MENSAJE_SIN_PERMISO);
  });

  it('lanza MENSAJE_HISTORICA cuando el error es P0001', async () => {
    const supabase = mkClienteCrud({ insertData: null, insertError: { code: 'P0001', message: 'trigger' } });
    await expect(crearOrganizacion(supabase, inputCrear)).rejects.toThrow(MENSAJE_HISTORICA);
  });

  it('lanza mensaje genérico para otros códigos de error', async () => {
    const supabase = mkClienteCrud({ insertData: null, insertError: { code: '99999', message: 'desconocido' } });
    await expect(crearOrganizacion(supabase, inputCrear)).rejects.toThrow('No se pudo inscribir la Organización.');
  });
});

// ─── archivarOrganizacion ────────────────────────────────────────────────────

describe('organizaciones/mutations — archivarOrganizacion', () => {
  it('resuelve sin error cuando hay filas afectadas', async () => {
    const supabase = mkClienteUpdate({ selectData: [{ id: ID }] });
    await expect(archivarOrganizacion(supabase, ID)).resolves.toBeUndefined();
  });

  it('lanza MENSAJE_SIN_PERMISO cuando no hay filas afectadas (RLS silencioso)', async () => {
    const supabase = mkClienteUpdate({ selectData: [] });
    await expect(archivarOrganizacion(supabase, ID)).rejects.toThrow(MENSAJE_SIN_PERMISO);
  });

  it('lanza MENSAJE_SIN_PERMISO cuando el error es 42501', async () => {
    const supabase = mkClienteUpdate({ selectData: null, selectError: { code: '42501', message: 'rls' } });
    await expect(archivarOrganizacion(supabase, ID)).rejects.toThrow(MENSAJE_SIN_PERMISO);
  });

  it('lanza MENSAJE_HISTORICA cuando el trigger devuelve P0001', async () => {
    const supabase = mkClienteUpdate({ selectData: null, selectError: { code: 'P0001', message: 'trigger' } });
    await expect(archivarOrganizacion(supabase, ID)).rejects.toThrow(MENSAJE_HISTORICA);
  });

  it('lanza mensaje genérico para errores desconocidos', async () => {
    const supabase = mkClienteUpdate({ selectData: null, selectError: { code: '00000', message: 'falla' } });
    await expect(archivarOrganizacion(supabase, ID)).rejects.toThrow('No se pudo archivar la Organización.');
  });
});

// ─── reactivarOrganizacion ───────────────────────────────────────────────────

describe('organizaciones/mutations — reactivarOrganizacion', () => {
  it('resuelve sin error cuando hay filas afectadas', async () => {
    const supabase = mkClienteUpdate({ selectData: [{ id: ID }] });
    await expect(reactivarOrganizacion(supabase, ID)).resolves.toBeUndefined();
  });

  it('lanza MENSAJE_SIN_PERMISO cuando no hay filas (la org no era histórica)', async () => {
    const supabase = mkClienteUpdate({ selectData: [] });
    await expect(reactivarOrganizacion(supabase, ID)).rejects.toThrow(MENSAJE_SIN_PERMISO);
  });

  it('lanza error de permiso 42501 al reactivar', async () => {
    const supabase = mkClienteUpdate({ selectData: null, selectError: { code: '42501', message: 'rls' } });
    await expect(reactivarOrganizacion(supabase, ID)).rejects.toThrow(MENSAJE_SIN_PERMISO);
  });
});

// ─── actualizarOrganizacion ──────────────────────────────────────────────────

describe('organizaciones/mutations — actualizarOrganizacion', () => {
  it('lanza error de base con código cuando actualizarConVersion falla con PostgrestError', async () => {
    const errorConCodigo = { code: '42501', message: 'rls' };
    const clienteErrorSelect = {
      from: () => ({
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => Promise.resolve({ data: null, error: errorConCodigo }),
            }),
          }),
        }),
        select: () => ({
          eq: () => ({ maybeSingle: () => Promise.resolve({ data: { version: 1 }, error: null }) }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      actualizarOrganizacion(clienteErrorSelect, { id: ID, version: 2, nombre: 'Test' })
    ).rejects.toThrow();
  });

  it('propaga errores desconocidos que no tienen código ni son ConflictoEdicionError', async () => {
    const errorSinCodigo = new Error('Falla de red inesperada');
    // Generamos un cliente que fuerza que actualizarConVersion tire algo sin código
    const clienteRaro = {
      from: () => ({
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => Promise.reject(errorSinCodigo),
            }),
          }),
        }),
        select: () => ({
          eq: () => ({ maybeSingle: () => Promise.resolve({ data: { version: 1 }, error: null }) }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      actualizarOrganizacion(clienteRaro, { id: ID, version: 2, nombre: 'Test' })
    ).rejects.toThrow('Falla de red inesperada');
  });

  it('actualiza exitosamente cuando tipo es "otra" y se pasa tipoOtro', async () => {
    let cambiosRecibidos: unknown = null;
    const clienteExitoso = {
      from: () => ({
        update: (c: unknown) => {
          cambiosRecibidos = c;
          return {
            eq: () => ({
              eq: () => ({
                select: () => Promise.resolve({ data: [{ version: 2 }], error: null }),
              }),
            }),
          };
        },
      }),
    } as unknown as SupabaseClient<Database>;

    await actualizarOrganizacion(clienteExitoso, {
      id: ID,
      version: 1,
      tipo: 'otra',
      tipoOtro: 'Comité Barrial',
    });

    expect(cambiosRecibidos).toMatchObject({
      tipo: 'otra',
      tipo_otro: 'Comité Barrial',
    });
  });

  it('actualiza exitosamente dejando tipo_otro en null cuando cambia a tipo predefinido', async () => {
    let cambiosRecibidos: unknown = null;
    const clienteExitoso = {
      from: () => ({
        update: (c: unknown) => {
          cambiosRecibidos = c;
          return {
            eq: () => ({
              eq: () => ({
                select: () => Promise.resolve({ data: [{ version: 2 }], error: null }),
              }),
            }),
          };
        },
      }),
    } as unknown as SupabaseClient<Database>;

    await actualizarOrganizacion(clienteExitoso, {
      id: ID,
      version: 1,
      tipo: 'centro_comunitario',
    });

    expect(cambiosRecibidos).toMatchObject({
      tipo: 'centro_comunitario',
      tipo_otro: null,
    });
  });
});
