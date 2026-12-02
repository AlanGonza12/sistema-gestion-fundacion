import { z } from 'zod';
import { ESTADOS_DONACION, TIPOS_DONACION } from '@/lib/constants';

// SCRUM-44 · RF52–RF55/RNF28. Fuente unica para formulario y servidor.
const texto = (label: string, max: number) => z.string().trim().min(1, `${label} es obligatorio`).max(max);
const vacioANull = (value: unknown) => value === undefined || value === null || value === '' || (typeof value === 'string' && !value.trim()) ? null : value;
const numeroOpcional = z.preprocess((value) => {
  const normalizado = vacioANull(value);
  return typeof normalizado === 'string' ? Number(normalizado) : normalizado;
}, z.number().nonnegative('No se admiten cantidades negativas').nullable());
const textoOpcional = (max: number) => z.preprocess(vacioANull, z.string().trim().min(1).max(max).nullable());
const uuidOpcional = z.preprocess(vacioANull, z.uuid().nullable());

export const tipoDonacionSchema = z.enum(TIPOS_DONACION);
export const estadoDonacionSchema = z.enum(ESTADOS_DONACION);

export const donacionSchema = z.object({
  organizacionId: z.uuid('La Organización no es válida'),
  programaId: uuidOpcional,
  fecha: z.iso.date('La fecha no es válida'),
  donante: texto('El donante', 180),
  tipoDonante: texto('El tipo de donante', 80),
  origen: texto('El origen del donante', 300),
  tipo: tipoDonacionSchema,
  descripcion: texto('La descripción', 2000),
  cantidad: numeroOpcional,
  unidad: textoOpcional(80),
  valorEstimado: numeroOpcional,
  moneda: z.preprocess(vacioANull, z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Indica el código de moneda de tres letras').nullable()),
  metodoValorizacion: textoOpcional(300),
  estado: estadoDonacionSchema,
}).superRefine((value, context) => {
  if (value.cantidad !== null && value.unidad === null) {
    context.addIssue({ code: 'custom', path: ['unidad'], message: 'Indica la unidad de la cantidad' });
  }
  if (value.valorEstimado !== null) {
    if (value.moneda === null) context.addIssue({ code: 'custom', path: ['moneda'], message: 'Indica la moneda de la valorización' });
    if (value.metodoValorizacion === null) context.addIssue({ code: 'custom', path: ['metodoValorizacion'], message: 'Indica el método de valorización' });
  }
});

export type DonacionInput = z.infer<typeof donacionSchema>;

export const actualizarDonacionSchema = donacionSchema.safeExtend({
  id: z.uuid(),
  version: z.number().int().positive(),
});
export type ActualizarDonacionInput = z.infer<typeof actualizarDonacionSchema>;

export const TIPOS_RESPALDO = ['comprobante', 'acta_entrega', 'certificado', 'fotografia'] as const;
export const asociarRespaldoSchema = z.object({
  donacionId: z.uuid(),
  evidenciaId: z.uuid(),
  tipoRespaldo: z.enum(TIPOS_RESPALDO),
});
export type AsociarRespaldoInput = z.infer<typeof asociarRespaldoSchema>;

export const filtrosDonacionesSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  estado: estadoDonacionSchema.optional().catch(undefined),
  tipo: tipoDonacionSchema.optional().catch(undefined),
  programaId: z.uuid().optional().catch(undefined),
  organizacionId: z.uuid().optional().catch(undefined),
  paisId: z.uuid().optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100000).default(1).catch(1),
});
export type FiltrosDonaciones = z.input<typeof filtrosDonacionesSchema>;
