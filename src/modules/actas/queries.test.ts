import { describe, it, expect, vi } from 'vitest';
import {
  listarActas,
  obtenerActa,
  listarUsuariosInternosActa,
  listarAsistentesActa,
} from './queries';

describe('actas/queries (HU16, RF41, RF42)', () => {
  it('listarActas devuelve la lista ordenada de actas del plan', async () => {
    const actasMock = [
      { id: 'acta-1', plan_id: 'plan-1', objetivo: 'Reunión 1' },
      { id: 'acta-2', plan_id: 'plan-1', objetivo: 'Reunión 2' },
    ];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: actasMock, error: null }),
        }),
      }),
    } as any;

    const res = await listarActas(client, 'plan-1');
    expect(res).toEqual(actasMock);
  });

  it('listarActas lanza error cuando la base falla', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: null, error: { message: 'db error' } }),
        }),
      }),
    } as any;

    await expect(listarActas(client, 'plan-1')).rejects.toThrow('No se pudieron cargar las Actas');
  });

  it('obtenerActa devuelve el acta por ID', async () => {
    const actaMock = { id: 'acta-1', objetivo: 'Reunión' };
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: actaMock, error: null }),
      }),
    } as any;

    const res = await obtenerActa(client, 'acta-1');
    expect(res).toEqual(actaMock);
  });

  it('obtenerActa lanza error cuando falla la consulta', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: 'db error' } }),
      }),
    } as any;

    await expect(obtenerActa(client, 'acta-1')).rejects.toThrow('No se pudo cargar el Acta');
  });

  it('listarUsuariosInternosActa devuelve la lista de usuarios activos de la RPC', async () => {
    const usuarios = [{ id: 'u1', nombre: 'Ana', correo: 'ana@fge.cl' }];
    const client = {
      rpc: vi.fn().mockResolvedValue({ data: usuarios, error: null }),
    } as any;

    const res = await listarUsuariosInternosActa(client);
    expect(res).toEqual(usuarios);
    expect(client.rpc).toHaveBeenCalledWith('listar_usuarios_internos_acta');
  });

  it('listarUsuariosInternosActa lanza error descriptivo si la RPC falla', async () => {
    const client = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'rpc error' } }),
    } as any;

    await expect(listarUsuariosInternosActa(client)).rejects.toThrow('No se pudieron cargar los usuarios disponibles');
  });

  it('listarAsistentesActa combina asistentes internos y externos adecuadamente', async () => {
    const asistentesDb = [
      { id: 'asist-1', perfil_id: 'u1', nombre_externo: null },
      { id: 'asist-2', perfil_id: null, nombre_externo: 'Vecino Externo' },
    ];
    const usuariosInternos = [{ id: 'u1', nombre: 'Ana Gómez', correo: 'ana@fge.cl' }];

    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: asistentesDb, error: null }),
      }),
      rpc: vi.fn().mockResolvedValue({ data: usuariosInternos, error: null }),
    } as any;

    const res = await listarAsistentesActa(client, 'acta-1');
    expect(res).toEqual([
      { id: 'asist-1', tipo: 'interno', nombre: 'Ana Gómez', correo: 'ana@fge.cl' },
      { id: 'asist-2', tipo: 'externo', nombre: 'Vecino Externo', correo: null },
    ]);
  });

  it('listarAsistentesActa lanza error si falla la consulta de asistentes', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: null, error: { message: 'db error' } }),
      }),
      rpc: vi.fn(),
    } as any;

    await expect(listarAsistentesActa(client, 'acta-1')).rejects.toThrow('No se pudieron cargar los asistentes del Acta');
  });
});
