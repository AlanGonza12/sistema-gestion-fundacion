import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { paisesConEscritura, puedeEscribirPais } from './permisos';

type Respuesta = { data: unknown; error: unknown };

function clienteFalso(responder: (paisId: string) => Respuesta) {
  const rpc = vi.fn(async (_fn: string, args: { p_pais_id: string }) => responder(args.p_pais_id));
  return { cliente: { rpc } as unknown as SupabaseClient<Database>, rpc };
}

describe('puedeEscribirPais', () => {
  it('consulta la misma funcion que usan las politicas RLS', async () => {
    const { cliente, rpc } = clienteFalso(() => ({ data: true, error: null }));
    await puedeEscribirPais(cliente, 'cl');
    expect(rpc).toHaveBeenCalledWith('puede_escribir_pais', { p_pais_id: 'cl' });
  });

  it('refleja la respuesta de la base de datos', async () => {
    const { cliente } = clienteFalso((id) => ({ data: id === 'cl', error: null }));
    expect(await puedeEscribirPais(cliente, 'cl')).toBe(true);
    expect(await puedeEscribirPais(cliente, 'ar')).toBe(false);
  });

  it('ante un error oculta la edicion', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cliente } = clienteFalso(() => ({ data: null, error: { message: 'caida' } }));
    expect(await puedeEscribirPais(cliente, 'cl')).toBe(false);
  });
});

describe('paisesConEscritura', () => {
  it('consulta una vez por pais distinto y devuelve solo los habilitados', async () => {
    const { cliente, rpc } = clienteFalso((id) => ({ data: id !== 'ar', error: null }));
    const resultado = await paisesConEscritura(cliente, ['cl', 'ar', 'cl', 'uy', 'ar']);
    expect(rpc).toHaveBeenCalledTimes(3);
    expect([...resultado].sort()).toEqual(['cl', 'uy']);
  });

  it('sin paises no consulta nada', async () => {
    const { cliente, rpc } = clienteFalso(() => ({ data: true, error: null }));
    expect((await paisesConEscritura(cliente, [])).size).toBe(0);
    expect(rpc).not.toHaveBeenCalled();
  });
});
