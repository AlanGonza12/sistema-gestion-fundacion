import { describe, it, expect, vi } from 'vitest';
import { crearActa, actualizarActa } from './mutations';

describe('actas/mutations (HU16, HU17)', () => {
  it('crearActa llama a la RPC crear_acta_completa con los parámetros mapeados', async () => {
    const rpcMock = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { acta_id: 'acta-123', pais_id: 'pais-chile' },
        error: null,
      }),
    });

    const client = { rpc: rpcMock } as any;

    const input = {
      plan_id: 'plan-1',
      accion_id: 'accion-1',
      fecha: '2026-11-11',
      objetivo: 'Revisión semestral',
      notas: 'Todo en orden',
      asistentes_internos: ['u1', 'u2'],
      asistentes_externos: ['Vecino A'],
      compromisos: [
        {
          accion_id: 'accion-1',
          descripcion: 'Entregar informe',
          responsable: 'Juan',
          contacto: 'juan@test.cl',
          fecha_limite: '2026-11-20',
          estado: 'pendiente' as const,
        },
      ],
    };

    const res = await crearActa(client, input);
    expect(res).toEqual({ id: 'acta-123', pais_id: 'pais-chile' });
    expect(rpcMock).toHaveBeenCalledWith('crear_acta_completa', expect.objectContaining({
      p_plan_id: 'plan-1',
      p_accion_id: 'accion-1',
      p_fecha: '2026-11-11',
      p_objetivo: 'Revisión semestral',
    }));
  });

  it('crearActa lanza error descriptivo si la RPC falla', async () => {
    const client = {
      rpc: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'El plan no existe' },
        }),
      }),
    } as any;

    const input = {
      plan_id: 'plan-invalid',
      fecha: '2026-11-11',
      objetivo: 'Revisión',
      asistentes_internos: [],
      asistentes_externos: [],
      compromisos: [],
    };

    await expect(crearActa(client, input)).rejects.toThrow('El plan no existe');
  });

  it('actualizarActa modifica los campos permitidos', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: 'acta-1' },
                error: null,
              }),
            }),
          }),
        }),
      }),
    } as any;

    const res = await actualizarActa(client, {
      id: 'acta-1',
      plan_id: 'plan-1',
      objetivo: 'Nuevo objetivo',
      fecha: '2026-11-15',
    });

    expect(res).toEqual({ id: 'acta-1' });
  });

  it('actualizarActa lanza error cuando la base de datos rechaza la actualización', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: { message: 'db error' },
              }),
            }),
          }),
        }),
      }),
    } as any;

    await expect(actualizarActa(client, {
      id: 'acta-1',
      plan_id: 'plan-1',
      fecha: '2026-11-15',
      objetivo: 'Error',
    })).rejects.toThrow(
      'No se pudo actualizar el Acta'
    );
  });
});
