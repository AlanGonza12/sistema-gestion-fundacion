import { z } from 'zod';
import type { Database } from '@/types/database.types';

export type Programa = Database['public']['Tables']['programas']['Row'];
export type EstadoPrograma = Database['public']['Enums']['estado_programa'];

const texto = (etiqueta: string, maximo: number) =>
  z.string().trim().min(2, `${etiqueta} es obligatorio`).max(maximo, `${etiqueta} es demasiado extenso`);

export const lineaProgramaSchema = z.object({
  id: z.uuid('La línea no es válida').optional(),
  nombre: texto('El nombre de la línea', 140),
  resultadoEsperado: texto('El resultado esperado de la línea', 600),
  orden: z.coerce.number().int().min(1).max(100),
});

function leerLineas(valor: unknown): unknown {
  if (typeof valor !== 'string') return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return valor;
  }
}

const imagenProgramaSchema = z
  .custom<File | undefined>((valor) => valor === undefined || valor instanceof File, 'La imagen no es válida')
  .refine((archivo) => !archivo || archivo.size === 0 || archivo.type === 'image/webp', 'La imagen debe convertirse a WebP')
  .refine((archivo) => !archivo || archivo.size <= 614_400, 'La imagen debe pesar menos de 600 KB')
  .transform((archivo) => (archivo?.size ? archivo : undefined));

const camposPrograma = {
  nombre: texto('El nombre', 160),
  objetivoGeneral: texto('El objetivo general', 1500),
  objetivosEspecificos: texto('Los objetivos específicos', 3000),
  descripcion: texto('La descripción', 3000),
  resultadosEsperados: texto('Los resultados esperados', 3000),
  referenciasOdsEsg: z.string().trim().max(3000).default(''),
  lineas: z.preprocess(
    leerLineas,
    z.array(lineaProgramaSchema).min(1, 'Debe registrar al menos una línea de acción').max(50)
  ),
  imagen: imagenProgramaSchema.optional(),
};

export const crearProgramaSchema = z.object(camposPrograma);
export const actualizarProgramaSchema = z.object({
  id: z.uuid('El Programa no es válido'),
  ...camposPrograma,
});

export const cambiarEstadoProgramaSchema = z.object({
  id: z.uuid('El Programa no es válido'),
  estado: z.enum(['activo', 'cerrado']),
});

export type CrearProgramaInput = z.infer<typeof crearProgramaSchema>;
export type ActualizarProgramaInput = z.infer<typeof actualizarProgramaSchema>;
export type CambiarEstadoProgramaInput = z.infer<typeof cambiarEstadoProgramaSchema>;
export type LineaProgramaInput = z.infer<typeof lineaProgramaSchema>;
