import { describe, it, expect, vi } from 'vitest';
import { cambiarProgramaPlan, crearPlan } from './mutations';

vi.mock('@/modules/auth/permisos', () => ({
  puedeEscribirPais: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/concurrencia', () => ({
  actualizarConVersion: vi.fn().mockResolvedValue(2),
}));

describe('planes/mutations (RF34-RF35, RF103)', () => {
  it('cambiarProgramaPlan verifica permisos y programa activo antes de actualizar', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'plan-1', pais_id: 'pais-1' },
              error: null,
            }),
          };
        }
        if (tabla === 'programas') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'prog-1', estado: 'activo' },
              error: null,
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await cambiarProgramaPlan(client, {
      id: 'plan-1',
      version: 1,
      programaId: 'prog-1',
    });

    expect(res).toBe(2);
  });

  it('cambiarProgramaPlan rechaza si el programa no está activo', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'plan-1', pais_id: 'pais-1' },
              error: null,
            }),
          };
        }
        if (tabla === 'programas') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'prog-1', estado: 'inactivo' },
              error: null,
            }),
          };
        }
        return {};
      }),
    } as any;

    await expect(
      cambiarProgramaPlan(client, { id: 'plan-1', version: 1, programaId: 'prog-1' })
    ).rejects.toThrow('Selecciona un Programa activo.');
  });

  it('crearPlan valida organizacion, programa y coordinador activo del mismo pais', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'organizaciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'org-1', pais_id: 'pais-1', estado: 'activa' },
              error: null,
            }),
          };
        }
        if (tabla === 'programas') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'prog-1', estado: 'activo' },
              error: null,
            }),
          };
        }
        if (tabla === 'perfiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'u1', pais_id: 'pais-1', rol: 'coordinador', activo: true },
              error: null,
            }),
          };
        }
        if (tabla === 'planes') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'plan-creado' }, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await crearPlan(client, {
      organizacionId: 'org-1',
      programaId: 'prog-1',
      nombre: 'Plan 2026',
      situacion: 'Situacion',
      objetivoGeneral: 'Obj general',
      objetivosEspecificos: 'Esp 1',
      resultadoEsperado: 'Resultados',
      responsableId: 'u1',
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-12-31',
    });

    expect(res).toBe('plan-creado');
  });

  it('crearPlan rechaza si el coordinador pertenece a otro país', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'organizaciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'org-1', pais_id: 'pais-chile', estado: 'activa' },
              error: null,
            }),
          };
        }
        if (tabla === 'programas') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'prog-1', estado: 'activo' },
              error: null,
            }),
          };
        }
        if (tabla === 'perfiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'u1', pais_id: 'pais-argentina', rol: 'coordinador', activo: true },
              error: null,
            }),
          };
        }
        return {};
      }),
    } as any;

    await expect(
      crearPlan(client, {
        organizacionId: 'org-1',
        programaId: 'prog-1',
        nombre: 'Plan 2026',
        situacion: 'Situacion',
        objetivoGeneral: 'Obj general',
        objetivosEspecificos: 'Esp 1',
        resultadoEsperado: 'Resultados',
        responsableId: 'u1',
        fechaInicio: '2026-01-01',
        fechaTermino: '2026-12-31',
      })
    ).rejects.toThrow('El responsable debe ser un Coordinador activo del país de la Organización');
  });
});
