import { z } from 'zod';

const id = (etiqueta: string) => z.uuid(`${etiqueta} no es válido`);
const texto = (etiqueta: string, maximo: number) =>
  z.string().trim().min(2, `${etiqueta} es obligatorio`).max(maximo, `${etiqueta} es demasiado extenso`);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida');

export const crearPlanSchema = z
  .object({
    organizacionId: id('La Organización'),
    programaId: id('El Programa'),
    nombre: texto('El nombre', 180),
    situacion: texto('La situación o necesidad', 3000),
    objetivoGeneral: texto('El objetivo general', 1500),
    objetivosEspecificos: texto('Los objetivos específicos', 3000),
    resultadoEsperado: texto('El resultado esperado', 3000),
    responsableId: id('El responsable'),
    fechaInicio: fecha,
    fechaTermino: fecha,
  })
  .superRefine((datos, contexto) => {
    if (datos.fechaTermino < datos.fechaInicio) {
      contexto.addIssue({
        code: 'custom',
        path: ['fechaTermino'],
        message: 'La fecha de término no puede ser anterior a la fecha de inicio',
      });
    }
  });

export type CrearPlanInput = z.infer<typeof crearPlanSchema>;

export const cambiarProgramaPlanSchema = z.object({
  id: id('El Plan'), programaId: id('El Programa'), version: z.coerce.number().int().positive(),
});
export type CambiarProgramaPlanInput = z.infer<typeof cambiarProgramaPlanSchema>;
