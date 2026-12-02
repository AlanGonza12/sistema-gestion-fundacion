import { z } from 'zod';

const booleanoFormulario = z.preprocess(
  (value) => value === true || value === 'true' || value === 'on' || value === '1',
  z.boolean()
);

const texto = (etiqueta: string, maximo: number) =>
  z.string().trim().min(1, `${etiqueta} es obligatorio`).max(maximo);

export const origenEvidenciaSchema = z.enum(['accion', 'acta', 'plan', 'donacion']);

export const consentimientoSchema = z.object({
  declaracion: texto('La declaración de consentimiento', 2000),
  incluyeMenores: booleanoFormulario,
});

export const crearEvidenciaSchema = z.object({
  origenTipo: origenEvidenciaSchema,
  origenId: z.uuid('El origen de la Evidencia no es válido'),
  descripcion: texto('La descripción', 2000),
  nombreArchivo: texto('El nombre del archivo', 255),
  rutaStorage: z.string().trim().regex(
    /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/evidencias\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i,
    'La ruta del archivo no cumple el contrato de Storage'
  ),
  mimeType: z.string().trim().min(1).max(120),
  tamanoBytes: z.coerce.number().int().positive('El tamaño del archivo no es válido'),
  publicable: booleanoFormulario,
  incluyePersonas: booleanoFormulario,
  declaracionConsentimiento: z.preprocess(
    (value) => value === '' || value === undefined ? null : value,
    z.string().trim().max(2000).nullable()
  ),
  incluyeMenores: booleanoFormulario,
}).superRefine((value, contexto) => {
  if ((value.incluyePersonas || value.publicable) && !value.declaracionConsentimiento) {
    contexto.addIssue({
      code: 'custom',
      path: ['declaracionConsentimiento'],
      message: 'Declara el consentimiento cuando el material incluye personas o será público',
    });
  }
  if (value.incluyeMenores && !value.declaracionConsentimiento?.match(/(madre|padre|tutor)/i)) {
    contexto.addIssue({
      code: 'custom',
      path: ['declaracionConsentimiento'],
      message: 'Para menores declara la autorización de madre, padre o tutor legal',
    });
  }
});

export const actualizarEvidenciaSchema = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().positive('La versión no es válida'),
  descripcion: texto('La descripción', 2000),
  publicable: booleanoFormulario,
});

export const declararConsentimientoSchema = z.object({
  evidenciaId: z.uuid(),
  declaracion: texto('La declaración de consentimiento', 2000),
  incluyeMenores: booleanoFormulario,
}).superRefine((value, contexto) => {
  if (value.incluyeMenores && !/(madre|padre|tutor)/i.test(value.declaracion)) {
    contexto.addIssue({
      code: 'custom',
      path: ['declaracion'],
      message: 'Para menores declara la autorización de madre, padre o tutor legal',
    });
  }
});

export const idEvidenciaSchema = z.object({ id: z.uuid() });

export type CrearEvidenciaInput = z.infer<typeof crearEvidenciaSchema>;
export type ActualizarEvidenciaInput = z.infer<typeof actualizarEvidenciaSchema>;
export type DeclararConsentimientoInput = z.infer<typeof declararConsentimientoSchema>;

