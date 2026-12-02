import { describe, expect, it, vi } from 'vitest';
import {
  programaDisponibleParaPlan,
  listarProgramas,
  obtenerPrograma,
} from './queries';

describe('programas/queries (RF13-RF15)', () => {
  it('ofrece un Programa activo', () => {
    expect(programaDisponibleParaPlan({ estado: 'activo', eliminado_en: null })).toBe(true);
  });

  it('no ofrece un Programa cerrado para planes nuevos', () => {
    expect(programaDisponibleParaPlan({ estado: 'cerrado', eliminado_en: null })).toBe(false);
  });

  it('listarProgramas devuelve programas con sus lineas vigentes ordenadas', async () => {
    const rawProgramas = [
      {
        id: 'prog-1',
        nombre: 'Educación',
        lineas_accion: [
          { id: 'l2', orden: 2, nombre: 'B', eliminado_en: null },
          { id: 'l1', orden: 1, nombre: 'A', eliminado_en: null },
          { id: 'l3', orden: 3, nombre: 'C', eliminado_en: '2026-01-01' },
        ],
      },
    ];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: rawProgramas, error: null }),
      }),
    } as any;

    const res = await listarProgramas(client);
    expect(res).toHaveLength(1);
    expect(res[0].lineas).toEqual([
      { id: 'l1', orden: 1, nombre: 'A', eliminado_en: null },
      { id: 'l2', orden: 2, nombre: 'B', eliminado_en: null },
    ]);
  });

  it('obtenerPrograma devuelve null si no existe', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as any;

    const res = await obtenerPrograma(client, 'no-existe');
    expect(res).toBeNull();
  });

  it('obtenerPrograma devuelve programa con lineas vigentes', async () => {
    const rawPrograma = {
      id: 'prog-1',
      nombre: 'Salud',
      lineas_accion: [{ id: 'l1', orden: 1, nombre: 'Clínica', eliminado_en: null }],
    };

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: rawPrograma, error: null }),
      }),
    } as any;

    const res = await obtenerPrograma(client, 'prog-1');
    expect(res).not.toBeNull();
    expect(res?.nombre).toBe('Salud');
    expect(res?.lineas).toHaveLength(1);
  });

  it('listarProgramas lanza error cuando la consulta falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: null, error: { message: 'DB error' } }),
      }),
    } as any;

    await expect(listarProgramas(client)).rejects.toThrow('No se pudieron cargar los Programas');
  });

  it('obtenerPrograma lanza error cuando la consulta falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: 'DB error' } }),
      }),
    } as any;

    await expect(obtenerPrograma(client, 'prog-1')).rejects.toThrow('No se pudo cargar el Programa');
  });

  it('programaDisponibleParaPlan rechaza un Programa eliminado aunque esté activo', () => {
    expect(programaDisponibleParaPlan({ estado: 'activo', eliminado_en: '2026-01-01' })).toBe(false);
  });

  it('listarProgramas ordena lineas con mismo orden por nombre', async () => {
    const rawProgramas = [
      {
        id: 'prog-2',
        nombre: 'Cultura',
        lineas_accion: [
          { id: 'l2', orden: 1, nombre: 'Z primera', eliminado_en: null },
          { id: 'l1', orden: 1, nombre: 'A segunda', eliminado_en: null },
        ],
      },
    ];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: rawProgramas, error: null }),
      }),
    } as any;

    const res = await listarProgramas(client);
    expect(res[0].lineas[0].nombre).toBe('A segunda');
    expect(res[0].lineas[1].nombre).toBe('Z primera');
  });
});
