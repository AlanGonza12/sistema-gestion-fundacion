import { describe, it, expect } from 'vitest';
import { declararConsentimientoSchema } from './schemas';

describe('consentimientos/schemas (RF48, RF78)', () => {
  const uuidValido = '11111111-1111-4111-8111-111111111111';

  it('valida consentimiento regular sin menores', () => {
    const res = declararConsentimientoSchema.safeParse({
      evidenciaId: uuidValido,
      declaracion: 'Consentimiento informado firmado en asamblea.',
      incluyeMenores: false,
    });
    expect(res.success).toBe(true);
  });

  it('exige mención a madre, padre o tutor si incluyeMenores es verdadero', () => {
    const sinTutor = declararConsentimientoSchema.safeParse({
      evidenciaId: uuidValido,
      declaracion: 'Consentimiento para fotos comunitarias.',
      incluyeMenores: true,
    });
    expect(sinTutor.success).toBe(false);

    const conTutor = declararConsentimientoSchema.safeParse({
      evidenciaId: uuidValido,
      declaracion: 'Autorización concedida por el tutor legal del menor.',
      incluyeMenores: true,
    });
    expect(conTutor.success).toBe(true);
  });
});
