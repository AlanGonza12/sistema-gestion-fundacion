import { describe, it, expect, vi } from 'vitest';
import {
  listarAccionesDeOrganizacion,
  listarActasDeOrganizacion,
  listarCompromisosDeOrganizacion,
} from './antecedentes';

describe('organizaciones/antecedentes (RF19, RF21, RF37, RF42, RF43, RF45)', () => {
  it('listarAccionesDeOrganizacion devuelve arreglo vacío si la organización no tiene planes', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    } as any;

    const res = await listarAccionesDeOrganizacion(client, 'org-sin-planes');
    expect(res).toEqual([]);
  });

  it('listarAccionesDeOrganizacion lanza error cuando idsPlanes falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockResolvedValue({ data: null, error: { message: 'DB error en planes' } }),
      }),
    } as any;

    await expect(listarAccionesDeOrganizacion(client, 'org-1'))
      .rejects.toThrow('No se pudieron cargar los antecedentes de la Organización');
  });

  it('listarAccionesDeOrganizacion lanza error cuando la consulta de acciones falla', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: [{ id: 'p1' }], error: null }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: null, error: { message: 'Error en acciones' } }),
          };
        }
        return {};
      }),
    } as any;

    await expect(listarAccionesDeOrganizacion(client, 'org-1'))
      .rejects.toThrow('No se pudieron cargar las Acciones de la Organización');
  });

  it('listarActasDeOrganizacion devuelve vacío si no hay planes', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    } as any;

    const res = await listarActasDeOrganizacion(client, 'org-sin-planes');
    expect(res).toEqual([]);
  });

  it('listarActasDeOrganizacion lanza error cuando la consulta de actas falla', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: [{ id: 'p1' }], error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: null, error: { message: 'Error actas' } }),
            }),
          };
        }
        return {};
      }),
    } as any;

    await expect(listarActasDeOrganizacion(client, 'org-1'))
      .rejects.toThrow('No se pudieron cargar las Actas de la Organización');
  });

  it('listarCompromisosDeOrganizacion devuelve vacío si no hay planes', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    } as any;

    const res = await listarCompromisosDeOrganizacion(client, 'org-sin-planes');
    expect(res).toEqual([]);
  });

  it('listarCompromisosDeOrganizacion devuelve vacío cuando actas y acciones están vacías', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: [{ id: 'p1' }], error: null }),
          };
        }
        // Tanto actas como acciones sin resultados → origenes vacío → retorna []
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
      }),
    } as any;

    const res = await listarCompromisosDeOrganizacion(client, 'org-1');
    expect(res).toEqual([]);
  });

  it('listarCompromisosDeOrganizacion incluye origenes cuando solo hay acciones con id', async () => {
    const planesMock = [{ id: 'p1' }];
    const compromisosMock = [{ id: 'c1', accion_id: 'acc-1' }];

    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: planesMock, error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [{ id: 'acc-1' }], error: null }),
          };
        }
        if (tabla === 'compromisos') {
          return {
            select: vi.fn().mockReturnThis(),
            or: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: compromisosMock, error: null }),
          };
        }
        return {};
      }),
    } as any;

    const res = await listarCompromisosDeOrganizacion(client, 'org-1');
    expect(res).toEqual(compromisosMock);
  });

  it('listarCompromisosDeOrganizacion lanza error cuando la consulta de origenes falla', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: [{ id: 'p1' }], error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: null, error: { message: 'Error en actas-origenes' } }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        return {};
      }),
    } as any;

    await expect(listarCompromisosDeOrganizacion(client, 'org-1'))
      .rejects.toThrow('No se pudieron cargar los Compromisos de la Organización');
  });

  it('listarCompromisosDeOrganizacion lanza error cuando la consulta final falla', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: [{ id: 'p1' }], error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [{ id: 'acta-1' }], error: null }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        if (tabla === 'compromisos') {
          return {
            select: vi.fn().mockReturnThis(),
            or: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: null, error: { message: 'Error compromisos' } }),
          };
        }
        return {};
      }),
    } as any;

    await expect(listarCompromisosDeOrganizacion(client, 'org-1'))
      .rejects.toThrow('No se pudieron cargar los Compromisos de la Organización');
  });

  it('listarAccionesDeOrganizacion devuelve acciones ordenadas por fecha de término', async () => {
    const planesMock = [{ id: 'p1' }];
    const accionesMock = [
      {
        id: 'acc-1',
        plan_id: 'p1',
        estado: 'en_progreso',
        fecha_termino: '2026-12-01',
        pais: { zona_horaria: 'America/Santiago' },
      },
    ];

    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: planesMock, error: null }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: accionesMock, error: null }),
          };
        }
        return {};
      }),
    } as any;

    const res = await listarAccionesDeOrganizacion(client, 'org-1');
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('acc-1');
  });

  it('listarActasDeOrganizacion devuelve actas ordenadas por fecha descendente', async () => {
    const planesMock = [{ id: 'p1' }];
    const actasMock = [{ id: 'acta-1', plan_id: 'p1', fecha: '2026-11-01' }];

    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: planesMock, error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: actasMock, error: null }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await listarActasDeOrganizacion(client, 'org-1');
    expect(res).toEqual(actasMock);
  });

  it('listarCompromisosDeOrganizacion devuelve compromisos de actas y acciones de sus planes', async () => {
    const planesMock = [{ id: 'p1' }];
    const compromisosMock = [{ id: 'c1', acta_id: 'acta-1' }];

    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'planes') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: planesMock, error: null }),
          };
        }
        if (tabla === 'actas') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [{ id: 'acta-1' }], error: null }),
          };
        }
        if (tabla === 'acciones') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        if (tabla === 'compromisos') {
          return {
            select: vi.fn().mockReturnThis(),
            or: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: compromisosMock, error: null }),
          };
        }
        return {};
      }),
    } as any;

    const res = await listarCompromisosDeOrganizacion(client, 'org-1');
    expect(res).toEqual(compromisosMock);
  });
});
