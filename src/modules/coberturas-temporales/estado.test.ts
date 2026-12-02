import { describe, expect, it } from 'vitest';
import { calcularEstadoCobertura, coberturaModificable, fechaLocal } from './estado';

const base = { desde: '2026-09-10', hasta: '2026-09-20', hasta_anterior: null, revocada_en: null };

describe('calcularEstadoCobertura (RF06, RF07, RF66)', () => {
  it('es vigente entre desde y hasta, ambos inclusive', () => {
    expect(calcularEstadoCobertura(base, '2026-09-10')).toBe('vigente');
    expect(calcularEstadoCobertura(base, '2026-09-15')).toBe('vigente');
    expect(calcularEstadoCobertura(base, '2026-09-20')).toBe('vigente');
  });

  it('caduca sola al dia siguiente de hasta, sin intervencion manual (RF07)', () => {
    expect(calcularEstadoCobertura(base, '2026-09-21')).toBe('caducada');
  });

  it('todavia no rige antes de desde', () => {
    expect(calcularEstadoCobertura(base, '2026-09-09')).toBe('programada');
  });

  it('una extension conserva el termino anterior y sigue vigente (RF66)', () => {
    const extendida = { ...base, hasta: '2026-09-30', hasta_anterior: '2026-09-20' };
    expect(calcularEstadoCobertura(extendida, '2026-09-25')).toBe('extendida');
    expect(calcularEstadoCobertura(extendida, '2026-10-01')).toBe('caducada');
  });

  it('la revocacion anticipada manda sobre las fechas (RF66)', () => {
    const revocada = { ...base, revocada_en: '2026-09-12T10:00:00Z' };
    expect(calcularEstadoCobertura(revocada, '2026-09-15')).toBe('revocada');
  });
});

describe('coberturaModificable', () => {
  it('solo se extiende o revoca lo que no ha caducado ni fue revocado', () => {
    expect(coberturaModificable(base, '2026-09-15')).toBe(true);
    expect(coberturaModificable(base, '2026-09-05')).toBe(true);
    expect(coberturaModificable(base, '2026-09-21')).toBe(false);
    expect(coberturaModificable({ ...base, revocada_en: '2026-09-12T10:00:00Z' }, '2026-09-15')).toBe(false);
  });
});

describe('fechaLocal (RF07, RNF30)', () => {
  it('el mismo instante es otro dia segun el pais', () => {
    // 02:30 UTC del 21 de septiembre: aun es 20 en Santiago (UTC-3).
    const instante = new Date('2026-09-21T02:30:00Z');
    expect(fechaLocal('America/Santiago', instante)).toBe('2026-09-20');
    expect(fechaLocal('UTC', instante)).toBe('2026-09-21');
  });
});
