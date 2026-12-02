import { z } from 'zod';

const opcional = (max: number) => z.string().trim().max(max).nullish()
  .transform((valor) => valor || null);

/** RF09: una única validación compartida por formulario, Action y dominio. */
export const solicitudInvitadoSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre completo es obligatorio.').max(200),
  correo: z.string().trim().toLowerCase().max(254).pipe(z.email('Ingresa un correo electrónico válido.')),
  institucion: opcional(200),
  motivo: opcional(2000),
});
export const decisionInvitadoSchema = z.object({
  solicitudId: z.uuid(),
  decision: z.enum(['aprobar', 'rechazar']),
});
export const gestionarAccesoInvitadoSchema = z.object({ solicitudId: z.uuid() });
export const secretoInvitadoSchema = z.string().regex(/^[a-f0-9]{64}$/, 'El enlace no es válido.');
export const consumirEnlaceInvitadoSchema = z.object({ token: secretoInvitadoSchema });
export const estadoSolicitudInvitadoSchema = z.enum(['pendiente', 'aprobada', 'rechazada', 'revocada']);
export const filtrosInvitadosSchema = z.object({
  estado: estadoSolicitudInvitadoSchema.optional(),
  pagina: z.coerce.number().int().min(1).max(100000).default(1),
});
export const consultaInvitadoSchema = z.object({
  categoria: z.enum(['organizaciones', 'planes']).default('organizaciones'),
  paisId: z.uuid(),
  organizacionId: z.uuid().optional(),
  planId: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).max(100000).default(1),
}).superRefine((valor, ctx) => {
  if (valor.categoria !== 'organizaciones' && !valor.organizacionId) {
    ctx.addIssue({ code: 'custom', path: ['organizacionId'], message: 'Selecciona una Organización.' });
  }
});

export const sesionInvitadoSchema = z.object({
  accesoId: z.uuid(), nombre: z.string().min(1).max(200),
  primerUso: z.iso.datetime({ offset: true }), vencimiento: z.iso.datetime({ offset: true }),
});
export const emisionInvitadoSchema = z.object({
  accesoId: z.uuid(), emisionId: z.uuid(), solicitudId: z.uuid(),
  nombre: z.string().min(1).max(200), correo: z.email(),
});
const fechaOpcional = z.iso.datetime({ offset: true }).nullable();
export const solicitudAdministrativaSchema = z.object({
  id: z.uuid(), nombre: z.string(), correo: z.email(), institucion: z.string().nullable(),
  motivo: z.string().nullable(), estado: estadoSolicitudInvitadoSchema,
  creadoEn: z.iso.datetime({ offset: true }), revisadaEn: fechaOpcional,
  revisadaPor: z.uuid().nullable(),
  acceso: z.object({
    id: z.uuid(), primerUso: fechaOpcional, vencimiento: fechaOpcional,
    revocadoEn: fechaOpcional, enviadoEn: fechaOpcional,
    estadoEnvio: z.enum(['pendiente', 'enviado', 'fallido']),
  }).nullable(),
});
export const listadoAdministrativoSchema = z.object({
  solicitudes: z.array(solicitudAdministrativaSchema).max(20), hayMas: z.boolean(),
});
export type SolicitudInvitadoInput = z.input<typeof solicitudInvitadoSchema>;
export type SolicitudInvitado = z.output<typeof solicitudInvitadoSchema>;
export type DecisionInvitado = z.infer<typeof decisionInvitadoSchema>;
export type ConsultaInvitado = z.infer<typeof consultaInvitadoSchema>;
export type SesionInvitado = z.infer<typeof sesionInvitadoSchema>;
export type EmisionInvitado = z.infer<typeof emisionInvitadoSchema>;
export type SolicitudAdministrativa = z.infer<typeof solicitudAdministrativaSchema>;
