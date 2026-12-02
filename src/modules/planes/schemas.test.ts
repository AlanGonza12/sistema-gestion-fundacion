import { describe, expect, it } from 'vitest';
import { crearPlanSchema } from './schemas';

const UUID_1 = '10000000-0000-4000-8000-000000000001';
const UUID_2 = '10000000-0000-4000-8000-000000000002';
const UUID_3 = '10000000-0000-4000-8000-000000000003';
const valido = {
  organizacionId: UUID_1,
  programaId: UUID_2,
  nombre: 'Plan anual',
  situacion: 'Necesidad diagnosticada.',
  objetivoGeneral: 'Fortalecer la gestión.',
  objetivosEspecificos: 'Capacitar al equipo.',
  resultadoEsperado: 'Equipo fortalecido.',
  responsableId: UUID_3,
  fechaInicio: '2026-09-01',
  fechaTermino: '2026-12-01',
};

describe('crearPlanSchema (RF34, RF79)', () => {
  it('acepta un Plan completo', () => {
    expect(crearPlanSchema.safeParse(valido).success).toBe(true);
  });

  it('rechaza un Plan sin Organización', () => {
    expect(crearPlanSchema.safeParse({ ...valido, organizacionId: '' }).success).toBe(false);
  });

  it('rechaza un Plan sin Programa', () => {
    expect(crearPlanSchema.safeParse({ ...valido, programaId: '' }).success).toBe(false);
  });

  it('rechaza una fecha de término anterior al inicio', () => {
    expect(crearPlanSchema.safeParse({ ...valido, fechaTermino: '2026-08-31' }).success).toBe(false);
  });
});
