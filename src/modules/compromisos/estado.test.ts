import { describe, expect, it } from 'vitest';
import { estaCompromisoVencido } from './estado';
import { ESTADOS_COMPROMISO } from '@/lib/constants';

describe('estaCompromisoVencido (RF82)', () => {
  const HOY = '2026-10-15';

  it('destaca un compromiso pendiente con fecha pasada', () => {
    expect(estaCompromisoVencido(ESTADOS_COMPROMISO.PENDIENTE, '2026-10-10', HOY)).toBe(true);
  });

  it('no destaca un compromiso pendiente con plazo vigente o para hoy', () => {
    expect(estaCompromisoVencido(ESTADOS_COMPROMISO.PENDIENTE, '2026-10-15', HOY)).toBe(false);
    expect(estaCompromisoVencido(ESTADOS_COMPROMISO.PENDIENTE, '2026-10-20', HOY)).toBe(false);
  });

  it('no destaca un compromiso ya cumplido aunque su fecha haya pasado', () => {
    expect(estaCompromisoVencido(ESTADOS_COMPROMISO.CUMPLIDO, '2026-10-10', HOY)).toBe(false);
  });
});