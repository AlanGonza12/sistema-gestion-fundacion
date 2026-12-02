import { describe, expect, it } from 'vitest';
import { paginasVisibles } from './paginacion';
describe('Enlaces numerados de páginas', () => {
  it('muestra todas cuando son pocas', () => {
    expect(paginasVisibles(2, 4)).toEqual([1, 2, 3, 4]);
  });
  it('muestra primera, vecinas y última al inicio, centro y final', () => {
    expect(paginasVisibles(1, 24)).toEqual([1, 2, 3, 4, 5, 'separador', 24]);
    expect(paginasVisibles(12, 24)).toEqual([1, 'separador', 11, 12, 13, 'separador', 24]);
    expect(paginasVisibles(24, 24)).toEqual([1, 'separador', 20, 21, 22, 23, 24]);
  });
  it('conserva página actual, extremos y enlaces únicos en toda la ventana', () => {
    for (let actual = 1; actual <= 100; actual++) {
      const paginas = paginasVisibles(actual, 100);
      const numeros = paginas.filter(p => typeof p === 'number');
      expect(numeros).toContain(actual);
      expect(numeros[0]).toBe(1);
      expect(numeros.at(-1)).toBe(100);
      expect(new Set(numeros).size).toBe(numeros.length);
      expect(paginas.length).toBeLessThanOrEqual(7);
    }
  });
});
