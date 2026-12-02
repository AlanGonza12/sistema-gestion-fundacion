import { describe, it, expect, vi } from 'vitest';
import {
  crearPrograma,
  actualizarPrograma,
  cambiarEstadoPrograma,
} from './mutations';

/** Fábrica de cliente Supabase simulado para programas. */
function mkClient(overrides: Record<string, unknown> = {}) {
  return {
    rpc: vi.fn().mockResolvedValue({ data: 'prog-uuid-01', error: null }),
    storage: {
      from: vi.fn().mockReturnValue({
        upload: vi.fn().mockResolvedValue({ error: null }),
        getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: 'https://cdn.example.com/img.webp' } }),
        remove: vi.fn().mockResolvedValue({ error: null }),
      }),
    },
    from: vi.fn().mockReturnValue({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: 'prog-uuid-01', estado: 'activo' }, error: null }),
    }),
    ...overrides,
  } as unknown as Parameters<typeof crearPrograma>[0];
}

const inputBase = {
  nombre: 'Programa Salud',
  objetivoGeneral: 'Mejorar la salud comunitaria',
  objetivosEspecificos: 'Reducir enfermedades crónicas',
  descripcion: 'Programa de intervención sanitaria',
  resultadosEsperados: 'Reducción del 20% en incidencia',
  referenciasOdsEsg: 'ODS 3',
  lineas: [
    { nombre: 'Línea Preventiva', resultadoEsperado: 'Menos urgencias', orden: 1 },
  ],
};

describe('programas/mutations — crearPrograma (RF13-RF15)', () => {
  it('invoca guardar_programa vía RPC y devuelve el id generado', async () => {
    const supabase = mkClient();
    const id = await crearPrograma(supabase, inputBase);
    expect(typeof id).toBe('string');
    expect(supabase.rpc).toHaveBeenCalledWith('guardar_programa', expect.objectContaining({
      p_nombre: 'Programa Salud',
    }));
  });

  it('lanza error legible cuando el nombre está duplicado (23505)', async () => {
    const supabase = mkClient({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '23505', message: 'dup' } }),
    });
    await expect(crearPrograma(supabase, inputBase))
      .rejects.toThrow('Ya existe un Programa con ese nombre');
  });

  it('lanza error genérico cuando la RPC falla sin código reconocido', async () => {
    const supabase = mkClient({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '99999', message: 'falla interna' } }),
    });
    await expect(crearPrograma(supabase, inputBase))
      .rejects.toThrow('falla interna');
  });

  it('lanza error genérico cuando RPC devuelve data null sin error (caso inesperado)', async () => {
    const supabase = mkClient({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    });
    await expect(crearPrograma(supabase, inputBase))
      .rejects.toThrow('No se pudo guardar el Programa');
  });

  it('sube imagen y limpia el storage si RPC falla después de subir', async () => {
    const removeMock = vi.fn().mockResolvedValue({ error: null });
    const storageFrom = vi.fn().mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: null }),
      getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: 'https://cdn.example.com/img.webp' } }),
      remove: removeMock,
    });

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '99999', message: 'RPC fallida' } }),
      storage: { from: storageFrom },
      from: vi.fn(),
    } as unknown as Parameters<typeof crearPrograma>[0];

    const bytes = new Uint8Array(100);
    const imagen = new File([bytes], 'foto.webp', { type: 'image/webp' });
    await expect(crearPrograma(supabase, { ...inputBase, imagen }))
      .rejects.toThrow('RPC fallida');

    // La imagen debe haberse limpiado del storage
    expect(removeMock).toHaveBeenCalled();
  });

  it('lanza error cuando el upload al storage falla', async () => {
    const storageFrom = vi.fn().mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: { message: 'Upload bloqueado' } }),
      getPublicUrl: vi.fn(),
      remove: vi.fn(),
    });

    const supabase = {
      rpc: vi.fn(),
      storage: { from: storageFrom },
      from: vi.fn(),
    } as unknown as Parameters<typeof crearPrograma>[0];

    const bytes = new Uint8Array(100);
    const imagen = new File([bytes], 'foto.webp', { type: 'image/webp' });
    await expect(crearPrograma(supabase, { ...inputBase, imagen }))
      .rejects.toThrow('No se pudo guardar la imagen del Programa');
  });
});

describe('programas/mutations — actualizarPrograma (RF71)', () => {
  it('invoca guardar_programa con el id del programa existente', async () => {
    const supabase = mkClient();
    const id = await actualizarPrograma(supabase, { ...inputBase, id: 'prog-uuid-01' });
    expect(id).toBe('prog-uuid-01');
    expect(supabase.rpc).toHaveBeenCalledWith('guardar_programa', expect.objectContaining({
      p_id: 'prog-uuid-01',
    }));
  });
});

describe('programas/mutations — cambiarEstadoPrograma (RF73)', () => {
  it.each(['activo', 'cerrado'] as const)('guarda y devuelve el estado solicitado %s', async (estado) => {
    const update = vi.fn().mockReturnThis();
    const supabase = mkClient({
      from: vi.fn().mockReturnValue({
        update,
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { id: 'prog-uuid-01', estado }, error: null }),
      }),
    });
    const resultado = await cambiarEstadoPrograma(supabase, { id: 'prog-uuid-01', estado });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ estado }));
    expect(resultado).toEqual({ id: 'prog-uuid-01', estado });
  });

  it('lanza error cuando la base falla al actualizar el estado', async () => {
    const supabase = mkClient({
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: 'rls denegado' } }),
      }),
    });
    await expect(cambiarEstadoPrograma(supabase, { id: 'x', estado: 'cerrado' }))
      .rejects.toThrow('No se pudo cambiar el estado del Programa');
  });
});
