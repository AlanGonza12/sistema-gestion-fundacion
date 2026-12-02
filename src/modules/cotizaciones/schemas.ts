import { z } from 'zod';

const textoOpcional = (max: number) => z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? null : limpio;
}, z.string().max(max).nullable().optional());

export const estadosCotizacion = ['solicitada', 'en_gestion', 'cotizada', 'cerrada', 'rechazada'] as const;
export const estadoCotizacionSchema = z.enum(estadosCotizacion);

export const solicitudCotizacionSchema = z.object({
  organizacionId: textoOpcional(50).pipe(z.uuid().nullable().optional()),
  paisId: z.uuid('Selecciona un país.'),
  remitenteNombre: z.string().trim().min(1, 'Indica tu nombre.').max(200),
  remitenteEmail: z.string().trim().pipe(z.email('Indica un correo válido.').max(254)).transform((value) => value.toLowerCase()),
  remitenteTelefono: textoOpcional(50),
  producto: z.string().trim().min(1, 'Indica qué necesitas cotizar.').max(200),
  mensaje: z.string().trim().min(1, 'Describe tu solicitud.').max(3000),
  cantidadEstimada: z.preprocess((value) => value === '' || value === null || value === undefined ? null : Number(value),
    z.number().finite().nonnegative('La cantidad no puede ser negativa.').max(1_000_000_000).nullable()),
});

export type SolicitudCotizacionInput = z.input<typeof solicitudCotizacionSchema>;
export type SolicitudCotizacion = z.output<typeof solicitudCotizacionSchema>;

export const productoCotizacionSchema = z.object({
  id: z.uuid(), organizacionId: z.uuid(), organizacionNombre: z.string(),
  paisId: z.uuid(), paisCodigo: z.string(), paisNombre: z.string(), nombre: z.string(),
  descripcion: z.string(), unidad: z.string(), precioReferencial: z.number().nullable(),
});
export type ProductoCotizacion = z.infer<typeof productoCotizacionSchema>;

const itemsCarrito = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}, z.array(z.object({ productoId: z.uuid(), cantidad: z.coerce.number().int().min(1).max(10000) })).min(1, 'Agrega al menos un producto.').max(50));

export const solicitudCarritoSchema = z.object({
  paisId: z.uuid('Selecciona un país.'), items: itemsCarrito,
  remitenteNombre: z.string().trim().min(1, 'Indica tu nombre.').max(200),
  remitenteEmail: z.string().trim().pipe(z.email('Indica un correo válido.').max(254)).transform((value) => value.toLowerCase()),
  remitenteTelefono: textoOpcional(50), mensaje: z.string().trim().min(1, 'Describe tu solicitud.').max(3000),
});
export type SolicitudCarritoInput = z.input<typeof solicitudCarritoSchema>;

export const filtrosCotizacionSchema = z.object({
  estado: estadoCotizacionSchema.optional(),
  paisId: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
});

export const actualizarCotizacionSchema = z.object({
  cotizacionId: z.uuid('Cotización inválida.'),
  estado: estadoCotizacionSchema,
});

export const filtrosBandejaSchema = filtrosCotizacionSchema.extend({
  busqueda: z.string().trim().max(200, 'La búsqueda admite hasta 200 caracteres.').optional(),
  pagina: z.coerce.number().int().min(1, 'La página debe ser mayor que cero.').max(1000000, 'La página solicitada no es válida.').default(1),
});

export const detalleCotizacionSchema = z.object({
  id: z.uuid(), producto: z.string(), organizacion: z.string(), cantidad: z.number().positive(),
});

export const organizacionCotizacionSchema = z.object({
  id: z.uuid(), nombre: z.string(), paisId: z.uuid(),
  paisCodigo: z.string(), paisNombre: z.string(),
});

export const cotizacionAdministrativaSchema = z.object({
  id: z.uuid(), organizacionId: z.uuid().nullable(), organizacionNombre: z.string().nullable(),
  paisId: z.uuid(), paisCodigo: z.string(), paisNombre: z.string(),
  remitenteNombre: z.string(), remitenteEmail: z.string(), remitenteTelefono: z.string().nullable(),
  producto: z.string(), mensaje: z.string(), cantidadEstimada: z.number().nullable(), estado: estadoCotizacionSchema,
  gestionadaPor: z.uuid().nullable(), gestionadaPorNombre: z.string().nullable(),
  creadoEn: z.string(), actualizadoEn: z.string(), eliminadoEn: z.string().nullable(),
});

export type OrganizacionCotizacion = z.infer<typeof organizacionCotizacionSchema>;
export type CotizacionAdministrativa = z.infer<typeof cotizacionAdministrativaSchema>;
