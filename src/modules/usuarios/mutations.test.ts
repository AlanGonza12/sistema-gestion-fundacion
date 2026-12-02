import { describe, it, expect, vi } from 'vitest';
import {
  crearCoordinador,
  modificarCoordinador,
  cambiarEstadoUsuario,
} from './mutations';

/** Fábrica de un cliente Supabase simulado con la forma que necesita cada función. */
function mkClient(overrides: Record<string, unknown> = {}) {
  return {
    rpc: vi.fn().mockResolvedValue({ data: 'nuevo-uuid', error: null }),
    from: vi.fn().mockReturnValue({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'u1', activo: true, rol: 'coordinador', nombre: 'Ana' }, error: null }),
      single: vi.fn().mockResolvedValue({ data: { id: 'u1', activo: true, rol: 'coordinador', nombre: 'Ana' }, error: null }),
    }),
    ...overrides,
  } as unknown as Parameters<typeof crearCoordinador>[0];
}

describe('usuarios/mutations — crearCoordinador (RF03)', () => {
  it('invoca la RPC crear_coordinador con los parámetros correctos', async () => {
    const supabase = mkClient();
    const resultado = await crearCoordinador(supabase, {
      correo: 'ana@ejemplo.cl',
      nombre: 'Ana López',
      paisId: '00000000-0000-0000-0000-000000000001',
      password: 'clave1234',
    });
    expect(resultado).toEqual({ id: 'nuevo-uuid' });
    expect(supabase.rpc).toHaveBeenCalledWith('crear_coordinador', expect.objectContaining({
      p_correo: 'ana@ejemplo.cl',
    }));
  });

  it('lanza el mensaje de error de base de datos al duplicar correo (23505)', async () => {
    const supabase = mkClient({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate' } }),
    });
    await expect(crearCoordinador(supabase, {
      correo: 'dup@dup.com',
      nombre: 'Dup',
      paisId: '00000000-0000-0000-0000-000000000001',
      password: 'clave1234',
    })).rejects.toThrow('Ya existe una cuenta con ese correo');
  });

  it('lanza el mensaje de permiso denegado (42501)', async () => {
    const supabase = mkClient({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'forbidden' } }),
    });
    await expect(crearCoordinador(supabase, {
      correo: 'x@x.cl',
      nombre: 'X',
      paisId: '00000000-0000-0000-0000-000000000001',
      password: 'clave1234',
    })).rejects.toThrow('Solo el Administrador puede gestionar cuentas');
  });
});

describe('usuarios/mutations — modificarCoordinador (RF03)', () => {
  it('devuelve el perfil actualizado cuando el cliente responde sin error', async () => {
    const supabase = mkClient();
    const perfil = await modificarCoordinador(supabase, {
      id: 'u1',
      nombre: 'Ana López',
      paisId: '00000000-0000-0000-0000-000000000002',
    });
    expect(perfil.nombre).toBe('Ana');
  });

  it('lanza error cuando la cuenta no existe o no es Coordinador', async () => {
    const supabase = mkClient({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    });
    await expect(modificarCoordinador(supabase, {
      id: 'inexistente',
      nombre: 'X',
      paisId: '00000000-0000-0000-0000-000000000001',
    })).rejects.toThrow('La cuenta no existe o no es de un Coordinador');
  });
});

describe('usuarios/mutations — cambiarEstadoUsuario (RF03, RNF26)', () => {
  it.each([false, true])('guarda y devuelve el estado activo=%s solicitado', async (activo) => {
    const update = vi.fn().mockReturnThis();
    const supabase = mkClient({
      from: vi.fn().mockReturnValue({
        update,
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'u1', activo }, error: null }),
      }),
    });
    const resultado = await cambiarEstadoUsuario(supabase, { id: 'u1', activo });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ activo }));
    expect(resultado).toMatchObject({ id: 'u1', activo });
  });

  it('lanza error cuando la cuenta no existe (data null)', async () => {
    const supabase = mkClient({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    });
    await expect(cambiarEstadoUsuario(supabase, { id: 'x', activo: true }))
      .rejects.toThrow('La cuenta no existe');
  });

  it('lanza error cuando la base responde con código de protección del último Admin (23514)', async () => {
    const supabase = mkClient({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { code: '23514', message: 'check' } }),
      }),
    });
    await expect(cambiarEstadoUsuario(supabase, { id: 'u1', activo: false }))
      .rejects.toThrow('No se puede desactivar la última cuenta de Administrador');
  });
});
