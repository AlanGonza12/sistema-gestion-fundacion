import { describe, expect, it } from 'vitest';
import { extenderCoberturaSchema, otorgarCoberturaSchema } from './schemas';

const base = {
  coordinadorId: '10000000-0000-4000-8000-000000000001',
  paisId: '00000000-0000-4000-8000-000000000002',
  motivo: 'Ausencia del titular',
  desde: '2026-09-21',
  hasta: '2026-09-25',
};

describe('coberturas temporales', () => {
  it('exige identificadores, motivo y fechas inclusivas validas', () => {
    expect(otorgarCoberturaSchema.safeParse(base).success).toBe(true);
    expect(otorgarCoberturaSchema.safeParse({ ...base, hasta: base.desde }).success).toBe(true);
    expect(otorgarCoberturaSchema.safeParse({ ...base, hasta: '2026-09-20' }).success).toBe(false);
    expect(otorgarCoberturaSchema.safeParse({ ...base, motivo: '' }).success).toBe(false);
  });

  it('la extension recibe solo el identificador y la nueva fecha', () => {
    expect(extenderCoberturaSchema.safeParse({ id: base.coordinadorId, hasta: '2026-09-30' }).success).toBe(true);
  });
});
