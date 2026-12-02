import { describe, expect, it } from 'vitest';
import { fechaLocal } from './fechas';
describe('fechaLocal con formato reutilizado', () => {
  it('no cachea el día ni mezcla zonas al cruzar medianoche', () => {
    expect(fechaLocal('UTC', new Date('2026-10-19T23:59:59Z'))).toBe('2026-10-19');
    expect(fechaLocal('UTC', new Date('2026-10-20T00:00:01Z'))).toBe('2026-10-20');
    expect(fechaLocal('America/Santiago', new Date('2026-10-20T00:00:01Z'))).toBe('2026-10-19');
  });
  it('mantiene el rechazo de zonas inválidas', () => {
    expect(() => fechaLocal('zona-inexistente')).toThrow(RangeError);
  });
});
