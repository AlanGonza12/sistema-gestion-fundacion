import { z } from 'zod';

const texto = (etiqueta: string, maximo: number) =>
  z.string().trim().min(1, `${etiqueta} es obligatorio`).max(maximo);

const uuidOpcional = z.preprocess(
  (value) => value === '' || value === undefined ? null : value,
  z.uuid().nullable(),
);

export const tipoSolicitudPrivacidadSchema = z.enum(['acceso', 'rectificacion', 'eliminacion']);
export const estadoSolicitudPrivacidadSchema = z.enum(['en_revision', 'resuelta', 'rechazada']);

export const crearSolicitudPrivacidadSchema = z.object({
  tipo: tipoSolicitudPrivacidadSchema,
  solicitante: texto('La persona solicitante', 180),
  datosAfectados: texto('Los datos afectados', 2000),
  detalle: texto('El detalle de la solicitud', 4000),
  paisId: uuidOpcional,
  responsableId: uuidOpcional,
});

export const resolverSolicitudPrivacidadSchema = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().positive('La versión no es válida'),
  estado: estadoSolicitudPrivacidadSchema,
  resolucion: texto('La resolución', 4000),
  responsableId: z.uuid(),
});

export type CrearSolicitudPrivacidadInput = z.infer<typeof crearSolicitudPrivacidadSchema>;
export type ResolverSolicitudPrivacidadInput = z.infer<typeof resolverSolicitudPrivacidadSchema>;
