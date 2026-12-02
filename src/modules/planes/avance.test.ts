import { describe, expect, it } from 'vitest';
import { calcularAvancePlan } from './avance';

describe('calcularAvancePlan (RF36)', () => {
  it('devuelve 0 % sin acciones', () => {
    expect(calcularAvancePlan([])).toBe(0);
  });

  it('devuelve 100 % cuando todas están cumplidas', () => {
    expect(calcularAvancePlan(['cumplida', 'cumplida'])).toBe(100);
  });

  it('excluye las acciones canceladas del denominador', () => {
    expect(calcularAvancePlan(['cumplida', 'cancelada', 'en_desarrollo'])).toBe(50);
  });

  it('devuelve 0 % si solo existen acciones canceladas', () => {
    expect(calcularAvancePlan(['cancelada'])).toBe(0);
  });
});
