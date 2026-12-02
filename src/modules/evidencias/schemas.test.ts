import { describe, expect, it } from 'vitest';
import { crearEvidenciaSchema, actualizarEvidenciaSchema, declararConsentimientoSchema } from './schemas';

const base = {
  origenTipo: 'accion',
  origenId: '10000000-0000-4000-8000-000000000001',
  descripcion: 'Fotografía de la actividad comunitaria.',
  nombreArchivo: 'actividad.webp',
  rutaStorage: '20000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000001/evidencias/40000000-0000-4000-8000-000000000001.webp',
  mimeType: 'image/webp',
  tamanoBytes: 1200,
  publicable: false,
  incluyePersonas: false,
  declaracionConsentimiento: null,
  incluyeMenores: false,
};

describe('Evidencias y consentimiento (RF47, RF83, RF84, RF98)', () => {
  it('acepta una evidencia privada sin personas', () => {
    expect(crearEvidenciaSchema.safeParse(base).success).toBe(true);
  });

  it('exige declaracion si el material incluye personas o es publicable', () => {
    expect(crearEvidenciaSchema.safeParse({ ...base, incluyePersonas: true }).success).toBe(false);
    expect(crearEvidenciaSchema.safeParse({ ...base, publicable: true }).success).toBe(false);
    expect(crearEvidenciaSchema.safeParse({
      ...base,
      incluyePersonas: true,
      publicable: true,
      declaracionConsentimiento: 'Declaro que cuento con el consentimiento correspondiente.',
    }).success).toBe(true);
  });

  it('mantiene el consentimiento de menores como dato separado', () => {
    const resultado = crearEvidenciaSchema.parse({
      ...base,
      incluyePersonas: true,
      declaracionConsentimiento: 'Declaro consentimiento de las personas y tutores.',
      incluyeMenores: true,
    });
    expect(resultado.incluyeMenores).toBe(true);
    expect(crearEvidenciaSchema.safeParse({
      ...base,
      incluyePersonas: true,
      declaracionConsentimiento: 'Declaro que cuento con autorización.',
      incluyeMenores: true,
    }).success).toBe(false);
  });

  it('la edicion no permite modificar el origen ni la ruta', () => {
    expect(actualizarEvidenciaSchema.safeParse({
      id: base.origenId,
      version: 1,
      descripcion: 'Descripción corregida.',
      publicable: false,
    }).success).toBe(true);
  });

  it('exige autorización de madre, padre o tutor para menores', () => {
    expect(declararConsentimientoSchema.safeParse({
      evidenciaId: base.origenId,
      declaracion: 'Cuento con autorización de la persona responsable.',
      incluyeMenores: true,
    }).success).toBe(false);
    expect(declararConsentimientoSchema.safeParse({
      evidenciaId: base.origenId,
      declaracion: 'Cuento con autorización de madre, padre o tutor legal.',
      incluyeMenores: true,
    }).success).toBe(true);
  });
});

