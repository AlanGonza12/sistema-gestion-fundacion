import { describe, it, expect, vi } from 'vitest';
import { obtenerDiagnosticoActual, listarVersionesDiagnostico } from './queries';

describe('diagnosticos/queries (RF27, RF76)', () => {
  it('obtenerDiagnosticoActual devuelve el diagnóstico vigente', async () => {
    const mock = { id: 'diag-1', mision: 'Misión ejemplo' };
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await obtenerDiagnosticoActual(client, 'org-1');
    expect(res).toEqual(mock);
  });

  it('listarVersionesDiagnostico devuelve el historial ordenado descendentemente', async () => {
    const versiones = [{ id: 'v2' }, { id: 'v1' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: versiones, error: null }),
      }),
    } as any;

    const res = await listarVersionesDiagnostico(client, 'diag-1');
    expect(res).toEqual(versiones);
  });
});
