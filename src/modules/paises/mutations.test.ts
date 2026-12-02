import { describe, it, expect, vi } from 'vitest';
import { crearPais, modificarPais, cambiarEstadoPais } from './mutations';

describe('paises/mutations (RF04, RNF26)', () => {
  it('crearPais inserta y devuelve el nuevo país', async () => {
    const nuevo = { id: 'p1', nombre: 'Uruguay', codigo: 'UY' };
    const client = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: nuevo, error: null }),
          }),
        }),
      }),
    } as any;

    const res = await crearPais(client, {
      nombre: 'Uruguay',
      codigo: 'UY',
      codigoTelefonico: '+598',
      zonaHoraria: 'America/Montevideo',
    });

    expect(res).toEqual(nuevo);
  });

  it('crearPais maneja código duplicado (23505)', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: null, error: { code: '23505' } }),
          }),
        }),
      }),
    } as any;

    await expect(
      crearPais(client, {
        nombre: 'Uruguay',
        codigo: 'UY',
        codigoTelefonico: '+598',
        zonaHoraria: 'America/Montevideo',
      })
    ).rejects.toThrow('Ya existe un país con ese código ISO');
  });

  it('crearPais maneja falta de permisos (42501)', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } }),
          }),
        }),
      }),
    } as any;

    await expect(
      crearPais(client, {
        nombre: 'Uruguay',
        codigo: 'UY',
        codigoTelefonico: '+598',
        zonaHoraria: 'America/Montevideo',
      })
    ).rejects.toThrow('Solo el Administrador puede registrar países');
  });

  it('modificarPais actualiza datos del país', async () => {
    const actualizado = { id: 'p1', nombre: 'Chile Actualizado' };
    const client = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: actualizado, error: null }),
            }),
          }),
        }),
      }),
    } as any;

    const res = await modificarPais(client, {
      id: 'p1',
      nombre: 'Chile Actualizado',
      codigoTelefonico: '+56',
      zonaHoraria: 'America/Santiago',
    });

    expect(res).toEqual(actualizado);
  });

  it('cambiarEstadoPais activa o desactiva el país', async () => {
    const desactivado = { id: 'p1', activo: false };
    const client = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: desactivado, error: null }),
            }),
          }),
        }),
      }),
    } as any;

    const res = await cambiarEstadoPais(client, { id: 'p1', activo: false });
    expect(res).toEqual(desactivado);
  });
});
