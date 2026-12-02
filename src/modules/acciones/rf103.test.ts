import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { actualizarConVersion, ConflictoEdicionError } from '@/lib/concurrencia';
import { actualizarAccion, crearAccion } from './mutations';

vi.mock('@/lib/concurrencia', async (original) => ({
  ...await original<typeof import('@/lib/concurrencia')>(), actualizarConVersion: vi.fn(),
}));
const input = { id: 'accion', version: 2, nombre: 'Nombre corregido', lineaAccionId: 'historica',
  responsableId: 'coordinador', fechaInicio: '2026-10-01', fechaTermino: '2026-12-01',
  estado: 'no_iniciada' as const };
function cliente(linea: unknown = { id: 'historica', programa_id: 'programa', eliminado_en: '2026-10-01' }) {
  const filas: Record<string, unknown> = {
    acciones: { id: 'accion', pais_id: 'CL', plan_id: 'plan', linea_accion_id: 'historica' },
    perfiles: { id: 'coordinador', pais_id: 'CL', rol: 'coordinador', activo: true },
    planes: { id: 'plan', pais_id: 'CL', programa_id: 'programa' }, lineas_accion: linea,
  };
  return { from: vi.fn((tabla: string) => {
    const q = { select: vi.fn(() => q), eq: vi.fn(() => q), is: vi.fn(() => q),
      maybeSingle: vi.fn(async () => ({ data: filas[tabla], error: null })) };
    return q;
  }) } as unknown as SupabaseClient<Database>;
}
beforeEach(() => { vi.mocked(actualizarConVersion).mockReset().mockResolvedValue(3); });
describe('RF103 en el módulo de Acciones', () => {
  it('conserva una línea archivada al editar otros campos de su antecedente', async () => {
    await expect(actualizarAccion(cliente(), input)).resolves.toBe(3);
    expect(actualizarConVersion).toHaveBeenCalledWith(expect.anything(), 'acciones', 'accion', 2,
      expect.objectContaining({ linea_accion_id: 'historica', nombre: input.nombre }));
  });
  it('no convierte la excepción histórica en permiso para asignar otra archivada', async () => {
    await expect(actualizarAccion(cliente(), { ...input, lineaAccionId: 'otra' })).rejects.toThrow('archivada');
    expect(actualizarConVersion).not.toHaveBeenCalled();
  });
  it('crear nunca acepta una línea archivada', async () => {
    await expect(crearAccion(cliente(), { ...input, planId: 'plan' })).rejects.toThrow('archivada');
  });
  it.each([null, { programa_id: 'ajeno', eliminado_en: null }])('rechaza una línea inexistente o ajena: %j', async (linea) => {
    await expect(actualizarAccion(cliente(linea), input)).rejects.toThrow();
    expect(actualizarConVersion).not.toHaveBeenCalled();
  });
  it('permite quitar una referencia archivada de forma explícita', async () => {
    await expect(actualizarAccion(cliente(), { ...input, lineaAccionId: null })).resolves.toBe(3);
    expect(actualizarConVersion).toHaveBeenCalledWith(expect.anything(), 'acciones', 'accion', 2,
      expect.objectContaining({ linea_accion_id: null }));
  });
  it('mantiene el conflicto de versión, sin reintentar una escritura obsoleta', async () => {
    vi.mocked(actualizarConVersion).mockRejectedValue(new ConflictoEdicionError(4));
    await expect(actualizarAccion(cliente({ programa_id: 'programa', eliminado_en: null }), input))
      .rejects.toBeInstanceOf(ConflictoEdicionError);
    expect(actualizarConVersion).toHaveBeenCalledTimes(1);
  });
});
