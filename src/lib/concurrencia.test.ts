import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { actualizarConVersion, ConflictoEdicionError } from './concurrencia';

type Respuesta = { data: unknown; error: unknown };

/** Cliente falso: `actualizar` es lo que devuelve el UPDATE; `releer`, la lectura posterior. */
function clienteFalso(actualizar: Respuesta, releer: Respuesta = { data: null, error: null }) {
  const llamadas: { eq: [string, unknown][] } = { eq: [] };
  const cliente = {
    from: () => ({
      update: () => {
        const cadena = {
          eq: (columna: string, valor: unknown) => {
            llamadas.eq.push([columna, valor]);
            return cadena;
          },
          select: () => Promise.resolve(actualizar),
        };
        return cadena;
      },
      select: () => ({
        eq: () => ({ maybeSingle: () => Promise.resolve(releer) }),
      }),
    }),
  };
  return { cliente: cliente as unknown as SupabaseClient<Database>, llamadas };
}

describe('actualizarConVersion (RNF22)', () => {
  it('guarda condicionado a la version leida y devuelve la nueva', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [{ version: 4 }], error: null });
    const version = await actualizarConVersion(cliente, 'compromisos', 'c1', 3, { descripcion: 'x' });
    expect(version).toBe(4);
    expect(llamadas.eq).toEqual([
      ['id', 'c1'],
      ['version', 3],
    ]);
  });

  it('advierte con ConflictoEdicionError si otro guardo antes', async () => {
    const { cliente } = clienteFalso({ data: [], error: null }, { data: { version: 5 }, error: null });
    const intento = actualizarConVersion(cliente, 'compromisos', 'c1', 3, {});
    await expect(intento).rejects.toBeInstanceOf(ConflictoEdicionError);
    await expect(intento).rejects.toMatchObject({ versionActual: 5 });
  });

  it('no confunde un permiso denegado con un conflicto', async () => {
    // RLS deja el UPDATE en 0 filas sin error y la version de la fila no cambio.
    const { cliente } = clienteFalso({ data: [], error: null }, { data: { version: 3 }, error: null });
    const intento = actualizarConVersion(cliente, 'acciones', 'a1', 3, {});
    await expect(intento).rejects.not.toBeInstanceOf(ConflictoEdicionError);
    await expect(intento).rejects.toThrow('No tiene permiso');
  });

  it('informa que el registro ya no existe si la relectura no lo encuentra', async () => {
    const { cliente } = clienteFalso({ data: [], error: null }, { data: null, error: null });
    await expect(actualizarConVersion(cliente, 'planes', 'p1', 1, {})).rejects.toThrow('ya no existe');
  });

  it('propaga el error de la base de datos', async () => {
    const fallo = { code: '42501', message: 'denegado' };
    const { cliente } = clienteFalso({ data: null, error: fallo });
    await expect(actualizarConVersion(cliente, 'organizaciones', 'o1', 1, {})).rejects.toBe(fallo);
  });
});
