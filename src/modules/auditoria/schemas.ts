import { z } from 'zod';

export const filtrosAuditoriaSchema = z.object({
  usuarioId: z.uuid().optional(), paisId: z.uuid().optional(),
  operacion: z.string().trim().max(50).optional(), tabla: z.string().trim().max(100).optional(),
  registroId: z.uuid().optional(), desde: z.string().date().optional(), hasta: z.string().date().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
}).refine((value) => !value.desde || !value.hasta || value.desde <= value.hasta, { message: 'El rango de fechas no es válido.', path: ['hasta'] });

export type FiltrosAuditoria = z.infer<typeof filtrosAuditoriaSchema>;

export const registroAuditoriaSchema = z.object({
  id: z.uuid(), usuarioId: z.uuid().nullable(), usuarioNombre: z.string().nullable(), usuarioCorreo: z.string().nullable(),
  rol: z.string().nullable(), operacion: z.string(), tabla: z.string(), registroId: z.uuid().nullable(), paisId: z.uuid().nullable(),
  paisCodigo: z.string().nullable(), paisNombre: z.string().nullable(), datosAnteriores: z.unknown().nullable(), datosNuevos: z.unknown().nullable(),
  ip: z.string().nullable(), creadoEn: z.string(),
});
export type RegistroAuditoria = z.infer<typeof registroAuditoriaSchema>;
