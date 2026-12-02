import { describe, expect, it } from 'vitest';
import { consultarLotes } from './lotes';

describe('consultarLotes', () => {
  it('limita a cuatro peticiones y conserva todos los resultados en orden', async () => {
    let activas = 0, maximo = 0;
    const lotes = Array.from({ length: 22 }, (_, i) => [i]);
    const resultado = await consultarLotes(lotes, async ([i]) => {
      maximo = Math.max(maximo, ++activas);
      await new Promise(resolve => setTimeout(resolve, i % 4));
      activas--;
      return [i];
    });
    expect(maximo).toBe(4);
    expect(resultado).toEqual(lotes.flat());
  });
  it('propaga el error sin devolver un informe parcial ni iniciar más lotes', async () => {
    const iniciados: number[] = [];
    await expect(consultarLotes(Array.from({ length: 22 }, (_, i) => [i]), async ([i]) => {
      iniciados.push(i);
      if (i === 0) throw new Error('RLS/SQL');
      await new Promise(resolve => setTimeout(resolve, 5));
      return [i];
    })).rejects.toThrow('RLS/SQL');
    expect(iniciados.length).toBeLessThanOrEqual(4);
  });
  it('no ejecuta consultas sin lotes', async () => {
    expect(await consultarLotes([], async () => { throw new Error('inesperado'); })).toEqual([]);
  });
});
