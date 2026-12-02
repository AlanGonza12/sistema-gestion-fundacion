import { describe, it, expect, vi } from 'vitest';
import { obtenerPlan, obtenerOrganizacionParaPlanes, listarPlanes, listarOpcionesPlan, obtenerMetricasPlanes } from './queries';

describe('planes/queries (RF34-RF36)', () => {
  it('obtenerPlan devuelve null cuando no existe', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as any;

    const res = await obtenerPlan(client, 'no-existe');
    expect(res).toBeNull();
  });

  it('obtenerPlan devuelve el plan con cálculo de avance y responsable resuelto', async () => {
    const planCrudo = {
      id: 'plan-1',
      nombre: 'Plan de Desarrollo',
      responsable_id: 'u1',
      acciones: [
        { id: 'acc-1', estado: 'cumplida', eliminado_en: null },
        { id: 'acc-2', estado: 'pendiente', eliminado_en: null },
      ],
    };

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: planCrudo, error: null }),
      }),
      rpc: vi.fn().mockResolvedValue({
        data: [{ id: 'u1', nombre: 'Laura Coordinadora' }],
        error: null,
      }),
    } as any;

    const res = await obtenerPlan(client, 'plan-1');
    expect(res).not.toBeNull();
    expect(res?.avance).toBe(50);
    expect(res?.responsable?.nombre).toBe('Laura Coordinadora');
  });

  it('obtenerOrganizacionParaPlanes devuelve los datos de la organizacion', async () => {
    const org = { id: 'org-1', nombre: 'Comedor Los Aromos', pais_id: 'p1' };
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: org, error: null }),
      }),
    } as any;

    const res = await obtenerOrganizacionParaPlanes(client, 'org-1');
    expect(res).toEqual(org);
  });
});

/* ------------------------------------------------------------------ */
/* listarPlanes                                                        */
/* ------------------------------------------------------------------ */

function mkClientPlanes(planes: unknown[], rpcData: unknown[] = []) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      then: (cb: (v: unknown) => unknown) =>
        Promise.resolve({ data: planes, error: null }).then(cb),
    }),
    rpc: vi.fn().mockResolvedValue({ data: rpcData, error: null }),
  } as any;
}

describe('listarPlanes', () => {
  it('devuelve lista vacía cuando no hay planes', async () => {
    const client = mkClientPlanes([]);
    const res = await listarPlanes(client);
    expect(res).toEqual([]);
  });

  it('calcula avance 0 cuando no hay acciones', async () => {
    const plan = {
      id: 'p1', nombre: 'Plan Vacío', responsable_id: 'u1',
      organizacion: { id: 'o1', nombre: 'Org' },
      programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
      responsable: { id: 'u1', nombre: 'Coord' },
      acciones: [],
    };
    const client = mkClientPlanes([plan]);
    const [res] = await listarPlanes(client);
    expect(res.avance).toBe(0);
    expect(res.acciones).toHaveLength(0);
  });

  it('excluye acciones eliminadas del cálculo de avance', async () => {
    const plan = {
      id: 'p1', nombre: 'Plan Mixto', responsable_id: 'u1',
      organizacion: { id: 'o1', nombre: 'Org' },
      programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
      responsable: { id: 'u1', nombre: 'Coord' },
      acciones: [
        { estado: 'cumplida', eliminado_en: null },
        { estado: 'cumplida', eliminado_en: '2026-01-01T00:00:00Z' }, // debe ignorarse
        { estado: 'pendiente', eliminado_en: null },
      ],
    };
    const client = mkClientPlanes([plan]);
    const [res] = await listarPlanes(client);
    // 1 cumplida / 2 vigentes = 50%
    expect(res.avance).toBe(50);
    expect(res.acciones).toHaveLength(2);
  });

  it('usa nombre de responsable del RPC cuando el join no lo incluye', async () => {
    const plan = {
      id: 'p2', nombre: 'Plan RPC', responsable_id: 'u2',
      organizacion: { id: 'o1', nombre: 'Org' },
      programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
      responsable: null, // join devuelve null (perfil inaccesible por RLS)
      acciones: [],
    };
    const client = mkClientPlanes([plan], [{ id: 'u2', nombre: 'Responsable RPC' }]);
    const [res] = await listarPlanes(client);
    expect(res.responsable.nombre).toBe('Responsable RPC');
  });

  it('usa "Responsable no disponible" cuando el RPC tampoco tiene el nombre', async () => {
    const plan = {
      id: 'p3', nombre: 'Plan Sin Responsable', responsable_id: 'u-desconocido',
      organizacion: { id: 'o1', nombre: 'Org' },
      programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
      responsable: null,
      acciones: [],
    };
    const client = mkClientPlanes([plan], []); // RPC devuelve lista vacía
    const [res] = await listarPlanes(client);
    expect(res.responsable.nombre).toBe('Responsable no disponible');
  });

  it('no llama al RPC si no hay planes (evita consulta vacía innecesaria)', async () => {
    const client = mkClientPlanes([]);
    await listarPlanes(client);
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it('lanza error cuando Supabase falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        then: (cb: (v: unknown) => unknown) =>
          Promise.resolve({ data: null, error: { message: 'DB error' } }).then(cb),
      }),
      rpc: vi.fn(),
    } as any;
    await expect(listarPlanes(client)).rejects.toThrow('No se pudieron cargar los Planes');
  });
});

/* ------------------------------------------------------------------ */
/* listarOpcionesPlan                                                  */
/* ------------------------------------------------------------------ */

describe('listarOpcionesPlan', () => {
  it('devuelve estructuras vacías cuando no hay organizaciones', async () => {
    const client = {
      from: vi.fn().mockImplementation((tabla: string) => {
        const builder: any = {};
        for (const m of ['select', 'eq', 'is', 'order']) builder[m] = () => builder;
        builder.then = (cb: (v: unknown) => unknown) => {
          const data = tabla === 'perfiles'
            ? [{ id: 'u1', nombre: 'Coord', pais_id: 'CL' }]
            : [];
          return Promise.resolve({ data, error: null }).then(cb);
        };
        return builder;
      }),
    } as any;

    const res = await listarOpcionesPlan(client, null);
    expect(res.organizaciones).toEqual([]);
    expect(res.responsables).toHaveLength(1);
  });

  it('lanza error cuando Supabase falla en organizaciones o responsables', async () => {
    const client = {
      from: vi.fn().mockImplementation(() => {
        const builder: any = {};
        for (const m of ['select', 'eq', 'is', 'order']) builder[m] = () => builder;
        builder.then = (cb: (v: unknown) => unknown) =>
          Promise.resolve({ data: null, error: { message: 'error' } }).then(cb);
        return builder;
      }),
    } as any;
    await expect(listarOpcionesPlan(client, null))
      .rejects.toThrow('No se pudieron cargar las opciones del Plan');
  });
});

/* ------------------------------------------------------------------ */
/* obtenerMetricasPlanes                                               */
/* ------------------------------------------------------------------ */

describe('obtenerMetricasPlanes', () => {
  it('devuelve métricas en cero cuando no hay planes', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        then: (cb: (v: unknown) => unknown) =>
          Promise.resolve({ data: [], error: null }).then(cb),
      }),
    } as any;

    const res = await obtenerMetricasPlanes(client);
    expect(res.planesActivos).toBe(0);
    expect(res.planesHistoricos).toBe(0);
    expect(res.totalPlanes).toBe(0);
    expect(res.porcentajeAvance).toBe(0);
    expect(res.planes).toEqual([]);
  });

  it('distingue planes activos (organización activa) de históricos', async () => {
    const planes = [
      {
        id: 'p1', nombre: 'P1', pais_id: 'CL',
        organizacion: { id: 'o1', nombre: 'Org Activa', estado: 'activa' },
        programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
        responsable: { id: 'u1', nombre: 'Coord' },
        acciones: [
          { id: 'a1', estado: 'cumplida', eliminado_en: null },
          { id: 'a2', estado: 'cumplida', eliminado_en: null },
        ],
      },
      {
        id: 'p2', nombre: 'P2', pais_id: 'CL',
        organizacion: { id: 'o2', nombre: 'Org Histórica', estado: 'historica' },
        programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
        responsable: null,
        acciones: [],
      },
    ];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        then: (cb: (v: unknown) => unknown) =>
          Promise.resolve({ data: planes, error: null }).then(cb),
      }),
    } as any;

    const res = await obtenerMetricasPlanes(client);
    expect(res.planesActivos).toBe(1);
    expect(res.planesHistoricos).toBe(1);
    // Plan activo con 2/2 cumplidas = 100%
    expect(res.porcentajeAvance).toBe(100);
  });

  it('lanza error cuando Supabase falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        then: (cb: (v: unknown) => unknown) =>
          Promise.resolve({ data: null, error: { message: 'error' } }).then(cb),
      }),
    } as any;
    await expect(obtenerMetricasPlanes(client))
      .rejects.toThrow('No se pudieron cargar las métricas de Planes');
  });

  it('filtra acciones eliminadas al calcular el avance global', async () => {
    const planes = [
      {
        id: 'p1', nombre: 'P1', pais_id: 'CL',
        organizacion: { id: 'o1', nombre: 'Org', estado: 'activa' },
        programa: { id: 'pr1', nombre: 'Prog', estado: 'activo' },
        responsable: null,
        acciones: [
          { id: 'a1', estado: 'cumplida', eliminado_en: null },
          { id: 'a2', estado: 'cumplida', eliminado_en: '2026-01-01T00:00:00Z' }, // eliminada
          { id: 'a3', estado: 'no_iniciada', eliminado_en: null },
        ],
      },
    ];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        then: (cb: (v: unknown) => unknown) =>
          Promise.resolve({ data: planes, error: null }).then(cb),
      }),
    } as any;

    const res = await obtenerMetricasPlanes(client);
    // 1 cumplida / 2 vigentes = 50%
    expect(res.porcentajeAvance).toBe(50);
    expect(res.planes[0].totalAcciones).toBe(2);
  });
});
