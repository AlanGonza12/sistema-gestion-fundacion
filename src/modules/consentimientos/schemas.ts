import { z } from 'zod';

const booleano = z.preprocess(
  (value) => value === true || value === 'true' || value === 'on' || value === '1',
  z.boolean()
);

export const declararConsentimientoSchema = z.object({
  evidenciaId: z.uuid(),
  declaracion: z.string().trim().min(10).max(2000),
  incluyeMenores: booleano,
}).superRefine((value, contexto) => {
  if (value.incluyeMenores && !/(madre|padre|tutor)/i.test(value.declaracion)) {
    contexto.addIssue({
      code: 'custom',
      path: ['declaracion'],
      message: 'Para menores declara la autorización de madre, padre o tutor legal',
    });
  }
});

export type DeclararConsentimientoInput = z.infer<typeof declararConsentimientoSchema>;

