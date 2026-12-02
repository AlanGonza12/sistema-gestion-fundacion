import { describe, expect, it } from 'vitest';
import { agruparValorizaciones } from './monedas';
describe('Valorizaciones sin mezcla de monedas', () => {
  it('separa CLP, ARS, cero real y dato pendiente, sin copiar campos personales', () => {
    expect(agruparValorizaciones([
      {moneda: 'CLP', valorEstimado: 100}, {moneda: 'ARS', valorEstimado: 100},
      {moneda: 'CLP', valorEstimado: 25}, {moneda: 'UYU', valorEstimado: null},
      {moneda: 'USD', valorEstimado: 0}, {moneda: null, valorEstimado: null},
    ])).toEqual([
      {moneda: null, total: null, conValor: 0, sinValor: 1},
      {moneda: 'ARS', total: 100, conValor: 1, sinValor: 0},
      {moneda: 'CLP', total: 125, conValor: 2, sinValor: 0},
      {moneda: 'USD', total: 0, conValor: 1, sinValor: 0},
      {moneda: 'UYU', total: null, conValor: 0, sinValor: 1},
    ]);
  });
  it('rechaza cantidades no finitas y no usa una etiqueta de moneda arbitraria', () => {
    expect(() => agruparValorizaciones([{moneda: 'CLP', valorEstimado: NaN}])).toThrow();
    expect(agruparValorizaciones([{moneda: 'DATO PERSONAL', valorEstimado: 2}])[0].moneda).toBeNull();
  });
});
