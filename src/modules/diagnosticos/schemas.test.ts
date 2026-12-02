import { describe, expect, it } from 'vitest';
import { diagnosticoSchema } from './schemas';

/**
 * Diagnostico (RF27, RF28 · RNF28 · HU11). Casos de las pruebas del
 * sprint 2 en docs/proyecto/fases.md.
 */
const ORG = '30000000-0000-4000-8000-000000000001';
const minimo = { organizacionId: ORG, espacioFisico: true };

describe('diagnosticoSchema · campos obligatorios', () => {
  it('solo la existencia de espacio físico es obligatoria', () => {
    expect(diagnosticoSchema.safeParse(minimo).success).toBe(true);
    expect(diagnosticoSchema.safeParse({ organizacionId: ORG }).success).toBe(false);
  });

  it('espacio físico admite "No" como respuesta válida', () => {
    expect(diagnosticoSchema.safeParse({ ...minimo, espacioFisico: false }).success).toBe(true);
  });
});

describe('diagnosticoSchema · límites de texto', () => {
  it('los textos admiten hasta 500 caracteres', () => {
    for (const campo of ['mision', 'vision', 'infraestructura', 'espaciosDisponibles', 'recursosExistentes', 'danosDetectados', 'necesidadesPrioritarias']) {
      expect(diagnosticoSchema.safeParse({ ...minimo, [campo]: 'a'.repeat(500) }).success, campo).toBe(true);
      expect(diagnosticoSchema.safeParse({ ...minimo, [campo]: 'a'.repeat(501) }).success, campo).toBe(false);
    }
  });

  it('las observaciones admiten hasta 1000 caracteres', () => {
    expect(diagnosticoSchema.safeParse({ ...minimo, observaciones: 'a'.repeat(1000) }).success).toBe(true);
    expect(diagnosticoSchema.safeParse({ ...minimo, observaciones: 'a'.repeat(1001) }).success).toBe(false);
  });
});

describe('diagnosticoSchema · raciones con periodicidad (RF28, RNF28)', () => {
  it('acepta un entero positivo con periodicidad diaria, semanal o mensual', () => {
    for (const periodicidad of ['diaria', 'semanal', 'mensual']) {
      expect(diagnosticoSchema.safeParse({ ...minimo, raciones: 120, periodicidad }).success, periodicidad).toBe(true);
    }
  });

  it('exige la periodicidad cuando hay raciones', () => {
    const r = diagnosticoSchema.safeParse({ ...minimo, raciones: 120 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(['periodicidad']);
  });

  it('rechaza negativos, cero, decimales y texto', () => {
    for (const raciones of [-5, 0, 2.5, '120']) {
      expect(diagnosticoSchema.safeParse({ ...minimo, raciones, periodicidad: 'diaria' }).success, String(raciones)).toBe(false);
    }
  });

  it('rechaza una periodicidad fuera de las tres admitidas', () => {
    expect(diagnosticoSchema.safeParse({ ...minimo, raciones: 10, periodicidad: 'anual' }).success).toBe(false);
  });
});
