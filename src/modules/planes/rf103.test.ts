import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { actualizarConVersion, ConflictoEdicionError } from '@/lib/concurrencia';
import { puedeEscribirPais } from '@/modules/auth/permisos';
import { cambiarProgramaPlan } from './mutations';
import { cambiarProgramaPlanSchema } from './schemas';
vi.mock('@/lib/concurrencia', async original => ({
  ...await original<typeof import('@/lib/concurrencia')>(), actualizarConVersion: vi.fn(),
}));
vi.mock('@/modules/auth/permisos', () => ({ puedeEscribirPais: vi.fn() }));
const input = { id: 'plan', programaId: 'destino', version: 3 };
function cliente(estado = 'activo', existe = true) {
  return { from: vi.fn((tabla: string) => {
    const q = { select: vi.fn(() => q), eq: vi.fn(() => q), is: vi.fn(() => q),
      maybeSingle: vi.fn(async () => ({ error: null, data: tabla === 'planes'
        ? existe ? { id: 'plan', pais_id: 'CL' } : null : { id: 'destino', estado } })) };
    return q;
  }) } as unknown as SupabaseClient<Database>;
}
beforeEach(() => {
  vi.mocked(puedeEscribirPais).mockReset().mockResolvedValue(true);
  vi.mocked(actualizarConVersion).mockReset().mockResolvedValue(4);
});
describe('RF103: cambio explícito del Programa del Plan', () => {
  it('guarda únicamente programa_id y condiciona la escritura a la versión leída', async () => {
    const db = cliente();
    await expect(cambiarProgramaPlan(db, input)).resolves.toBe(4);
    expect(actualizarConVersion).toHaveBeenCalledWith(db, 'planes', 'plan', 3, { programa_id: 'destino' });
  });
  it('explica el rechazo de integridad sin retirar referencias automáticamente', async () => {
    vi.mocked(actualizarConVersion).mockRejectedValue({ code: '23514' });
    await expect(cambiarProgramaPlan(cliente(), input)).rejects.toThrow('Quita esas referencias explícitamente');
    expect(actualizarConVersion).toHaveBeenCalledTimes(1);
  });
  it('no escribe sin permiso territorial', async () => {
    vi.mocked(puedeEscribirPais).mockResolvedValue(false);
    await expect(cambiarProgramaPlan(cliente(), input)).rejects.toThrow('permiso');
    expect(actualizarConVersion).not.toHaveBeenCalled();
  });
  it('rechaza el Plan inexistente antes de buscar autorización', async () => {
    await expect(cambiarProgramaPlan(cliente('activo', false), input)).rejects.toThrow('no existe');
    expect(puedeEscribirPais).not.toHaveBeenCalled();
  });
  it('no permite cambiar a un Programa cerrado', async () => {
    await expect(cambiarProgramaPlan(cliente('cerrado'), input)).rejects.toThrow('Programa activo');
    expect(actualizarConVersion).not.toHaveBeenCalled();
  });
  it('conserva el conflicto de edición y no lo convierte en un error de integridad', async () => {
    vi.mocked(actualizarConVersion).mockRejectedValue(new ConflictoEdicionError(5));
    await expect(cambiarProgramaPlan(cliente(), input)).rejects.toBeInstanceOf(ConflictoEdicionError);
  });
  it('el contrato de Action requiere IDs y versión positiva', () => {
    expect(cambiarProgramaPlanSchema.safeParse(input).success).toBe(false);
    expect(cambiarProgramaPlanSchema.safeParse({ id: '84000000-0000-4000-8000-000000000001',
      programaId: '84000000-0000-4000-8000-000000000002', version: '3' }).success).toBe(true);
  });
});
