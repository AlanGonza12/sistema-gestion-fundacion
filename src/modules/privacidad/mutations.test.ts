import { describe, it, expect, vi } from 'vitest';
import { ConflictoEdicionError } from '@/lib/concurrencia';
import {
  crearSolicitudPrivacidad,
  resolverSolicitudPrivacidad,
} from './mutations';

/** Fábrica de cliente Supabase simulado para privacidad. */
function mkPerfiles(activo: boolean, rol = 'coordinador') {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'usr-1', rol, activo },
        error: null,
      }),
      update: vi.fn().mockReturnThis(),
    }),
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { id: 'sol-1', version: 1 }, error: null }),
  };
}

function mkClientCrear(overrides: Record<string, unknown> = {}) {
  const base = mkPerfiles(true);
  return {
    ...base,
    from: vi.fn()
      // primera llamada: validarResponsable consulta perfiles
      .mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'usr-1', rol: 'coordinador', activo: true }, error: null }),
      })
      // segunda llamada: insert en solicitudes_datos_personales
      .mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { id: 'sol-1', version: 1 }, error: null }),
      }),
    ...overrides,
  } as unknown as Parameters<typeof crearSolicitudPrivacidad>[0];
}

const inputCrear = {
  tipo: 'acceso' as const,
  solicitante: 'Juan Pérez',
  datosAfectados: 'nombre, correo',
  detalle: 'Solicita copia de sus datos registrados.',
  paisId: null,
  responsableId: '00000000-0000-0000-0000-000000000001',
};

describe('privacidad/mutations — crearSolicitudPrivacidad', () => {
  it('devuelve id y version al insertar correctamente', async () => {
    const supabase = mkClientCrear();
    const resultado = await crearSolicitudPrivacidad(supabase, inputCrear, 'usr-admin');
    expect(resultado).toMatchObject({ id: 'sol-1', version: 1 });
  });

  it('lanza error de permiso (42501) con mensaje legible', async () => {
    const supabase = mkClientCrear({
      from: vi.fn()
        .mockReturnValueOnce({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'usr-1', rol: 'coordinador', activo: true }, error: null }),
        })
        .mockReturnValueOnce({
          insert: vi.fn().mockReturnThis(),
          select: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } }),
        }),
    });
    await expect(crearSolicitudPrivacidad(supabase, inputCrear, 'usr-admin'))
      .rejects.toThrow('No tienes permiso para gestionar esta solicitud.');
  });

  it('rechaza responsable inactivo antes de llegar a la base', async () => {
    const supabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'usr-1', rol: 'coordinador', activo: false }, error: null }),
      }),
    } as unknown as Parameters<typeof crearSolicitudPrivacidad>[0];

    await expect(crearSolicitudPrivacidad(supabase, inputCrear, 'usr-admin'))
      .rejects.toThrow('La persona responsable debe ser personal interno activo.');
  });

  it('no valida responsable cuando responsableId es null', async () => {
    const supabase = {
      from: vi.fn()
        .mockReturnValueOnce({
          insert: vi.fn().mockReturnThis(),
          select: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: { id: 'sol-2', version: 1 }, error: null }),
        }),
    } as unknown as Parameters<typeof crearSolicitudPrivacidad>[0];
    const resultado = await crearSolicitudPrivacidad(
      supabase,
      { ...inputCrear, responsableId: null },
      'usr-admin',
    );
    expect(resultado.id).toBe('sol-2');
  });
});

describe('privacidad/mutations — resolverSolicitudPrivacidad', () => {
  it('resuelve correctamente y devuelve el id con la nueva versión', async () => {
    const supabase = {
      from: vi.fn()
        // 1. validarResponsable
        .mockReturnValueOnce({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'usr-1', rol: 'coordinador', activo: true }, error: null }),
        })
        // 2. actualizarConVersion -> update exitoso
        .mockReturnValueOnce({
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          select: vi.fn().mockResolvedValue({ data: [{ version: 2 }], error: null }),
        }),
    } as unknown as Parameters<typeof resolverSolicitudPrivacidad>[0];

    const res = await resolverSolicitudPrivacidad(supabase, {
      id: 'sol-1',
      version: 1,
      estado: 'resuelta',
      resolucion: 'Datos entregados.',
      responsableId: '00000000-0000-0000-0000-000000000001',
    });

    expect(res).toEqual({ id: 'sol-1', version: 2 });
  });

  it('propaga ConflictoEdicionError cuando la versión actual en base difiere', async () => {
    const supabase = {
      from: vi.fn()
        // 1. validarResponsable
        .mockReturnValueOnce({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'usr-1', rol: 'coordinador', activo: true }, error: null }),
        })
        // 2. actualizarConVersion -> update retorna 0 filas por versión desactualizada
        .mockReturnValueOnce({
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          select: vi.fn().mockResolvedValue({ data: [], error: null }),
        })
        // 3. actualizarConVersion -> relee la versión actual
        .mockReturnValueOnce({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { version: 5 }, error: null }),
        }),
    } as unknown as Parameters<typeof resolverSolicitudPrivacidad>[0];

    await expect(resolverSolicitudPrivacidad(supabase, {
      id: 'sol-1',
      version: 1,
      estado: 'resuelta',
      resolucion: 'Datos entregados.',
      responsableId: '00000000-0000-0000-0000-000000000001',
    })).rejects.toBeInstanceOf(ConflictoEdicionError);
  });
});
