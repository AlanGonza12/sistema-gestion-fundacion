import { z } from 'zod';
import {
  ESTADOS_DOCUMENTO,
  FORMATOS_ACEPTADOS,
  LIMITES_ARCHIVO,
  PERSONALIDAD_JURIDICA,
} from '@/lib/constants';

/**
 * Expediente legal de una Organización.
 *
 * Requerimientos:
 * - RF29: situación jurídica.
 * - RF30: documentos legales únicamente PDF y máximo 10 MB.
 * - RF31: estados Pendiente, No aplica y Cargado.
 * - RF32: se puede guardar aunque existan documentos pendientes.
 *
 * IMPORTANTE:
 * `CARGADO` nunca lo selecciona manualmente la persona.
 * Ese estado se asigna después de confirmar que existe un archivo
 * efectivamente subido al Storage.
 */

/* ------------------------------------------------------------------ */
/* Tipos de documentos legales                                         */
/* ------------------------------------------------------------------ */

/**
 * Los tres documentos definidos por RF30 y por el enum
 * `public.tipo_documento_legal` de PostgreSQL.
 */
export const TIPOS_DOCUMENTO_LEGAL = {
  IDENTIDAD_REPRESENTANTE: 'identidad_representante',
  IDENTIFICACION_LEGAL: 'identificacion_legal',
  ESTATUTOS: 'estatutos',
} as const;

export const tipoDocumentoLegalSchema = z.enum([
  TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE,
  TIPOS_DOCUMENTO_LEGAL.IDENTIFICACION_LEGAL,
  TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
]);

/* ------------------------------------------------------------------ */
/* Personalidad jurídica                                               */
/* ------------------------------------------------------------------ */

export const personalidadJuridicaSchema = z.enum(
  [
    PERSONALIDAD_JURIDICA.SI,
    PERSONALIDAD_JURIDICA.NO,
    PERSONALIDAD_JURIDICA.EN_PROCESO,
  ],
  {
    error: 'Seleccione la situación de personalidad jurídica.',
  }
);

/* ------------------------------------------------------------------ */
/* Campos opcionales                                                   */
/* ------------------------------------------------------------------ */

/**
 * Los inputs HTML entregan cadena vacía cuando un campo opcional
 * no fue completado. La convertimos a `undefined` para no almacenar
 * cadenas vacías innecesariamente.
 */
function opcionalTexto(valor: unknown): unknown {
  if (typeof valor !== 'string') return valor;

  const limpio = valor.trim();

  return limpio === '' ? undefined : limpio;
}

const textoOpcional = z.preprocess(
  opcionalTexto,
  z.string().trim().optional()
);

/**
 * Las fechas llegan desde <input type="date"> como YYYY-MM-DD.
 *
 * RF29 no obliga a registrar estas fechas cuando no correspondan,
 * por lo que también aceptamos el campo vacío.
 */
const fechaOpcional = z.preprocess(
  opcionalTexto,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida.')
    .optional()
);

/* ------------------------------------------------------------------ */
/* Expediente legal                                                    */
/* ------------------------------------------------------------------ */

export const expedienteLegalSchema = z.object({
  organizacionId: z.uuid('La Organización no es válida.'),

  // RF29: único dato obligatorio de la situación jurídica.
  personalidadJuridica: personalidadJuridicaSchema,

  // RF29: antecedentes adicionales cuando correspondan.
  tipoPersonalidad: textoOpcional,
  numeroRegistro: textoOpcional,
  fechaConstitucion: fechaOpcional,
  vigenciaDirectiva: fechaOpcional,
});

export type ExpedienteLegalInput = z.infer<
  typeof expedienteLegalSchema
>;

/* ------------------------------------------------------------------ */
/* Estados de documentos                                               */
/* ------------------------------------------------------------------ */

/**
 * Los tres estados válidos del sistema (RF31).
 *
 * Este esquema sirve para representar información que ya viene de
 * PostgreSQL, incluyendo `cargado`.
 */
export const estadoDocumentoSchema = z.enum([
  ESTADOS_DOCUMENTO.PENDIENTE,
  ESTADOS_DOCUMENTO.NO_APLICA,
  ESTADOS_DOCUMENTO.CARGADO,
]);

/**
 * Estados que una persona puede seleccionar manualmente.
 *
 * RF32:
 * `CARGADO` NO se permite aquí porque debe derivarse de la existencia
 * real del PDF asociado.
 */
export const estadoDocumentoManualSchema = z.enum(
  [
    ESTADOS_DOCUMENTO.PENDIENTE,
    ESTADOS_DOCUMENTO.NO_APLICA,
  ],
  {
    error: 'Seleccione Pendiente o No aplica.',
  }
);

/**
 * Cambio manual de estado de uno de los tres documentos.
 *
 * Se identifica por Organización + tipo porque cada expediente
 * admite una única fila por tipo de documento.
 */
export const actualizarEstadoDocumentoSchema = z.object({
  organizacionId: z.uuid('La Organización no es válida.'),
  tipo: tipoDocumentoLegalSchema,
  estado: estadoDocumentoManualSchema,
});

export type ActualizarEstadoDocumentoInput = z.infer<
  typeof actualizarEstadoDocumentoSchema
>;

/* ------------------------------------------------------------------ */
/* Validación de archivos                                              */
/* ------------------------------------------------------------------ */

export const MENSAJE_ARCHIVO_LEGAL_INVALIDO =
  'Solo se permiten archivos PDF de hasta 10 MB.';

/**
 * Metadatos de un archivo legal.
 *
 * Este esquema puede ejecutarse tanto en cliente como en servidor,
 * lo que nos servirá después para el endpoint que crea la URL firmada.
 */
export const metadatosArchivoLegalSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, 'El archivo debe tener un nombre.'),

    tipoMime: z.string(),

    tamanoBytes: z
      .number()
      .int()
      .positive('El archivo está vacío.'),
  })
  .superRefine((archivo, contexto) => {
    const esPdf =
      FORMATOS_ACEPTADOS.DOCUMENTO_LEGAL.includes(
        archivo.tipoMime as (typeof FORMATOS_ACEPTADOS.DOCUMENTO_LEGAL)[number]
      ) &&
      archivo.nombre.toLowerCase().endsWith('.pdf');

    if (!esPdf) {
      contexto.addIssue({
        code: 'custom',
        path: ['tipoMime'],
        message: MENSAJE_ARCHIVO_LEGAL_INVALIDO,
      });
    }

    if (
      archivo.tamanoBytes >
      LIMITES_ARCHIVO.DOCUMENTO_LEGAL_MAX_BYTES
    ) {
      contexto.addIssue({
        code: 'custom',
        path: ['tamanoBytes'],
        message: MENSAJE_ARCHIVO_LEGAL_INVALIDO,
      });
    }
  });

export type MetadatosArchivoLegal = z.infer<
  typeof metadatosArchivoLegalSchema
>;

/**
 * Validación directa de un `File` seleccionado en el navegador.
 *
 * Permite rechazar inmediatamente un JPG, PNG, DOCX o un PDF
 * superior a 10 MB antes de intentar subirlo.
 */
export const archivoLegalSchema = z
  .custom<File>(
    (valor) =>
      typeof File !== 'undefined' &&
      valor instanceof File,
    'Seleccione un archivo válido.'
  )
  .superRefine((archivo, contexto) => {
    if (!archivo) return;

    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: archivo.name,
      tipoMime: archivo.type,
      tamanoBytes: archivo.size,
    });

    if (!resultado.success) {
      contexto.addIssue({
        code: 'custom',
        message: MENSAJE_ARCHIVO_LEGAL_INVALIDO,
      });
    }
  });

/* ------------------------------------------------------------------ */
/* Solicitud de subida                                                 */
/* ------------------------------------------------------------------ */

/**
 * Datos que enviaremos más adelante al endpoint que crea la URL
 * firmada de Supabase Storage.
 *
 * El archivo binario NO viaja por Astro: solamente estos metadatos.
 */
export const solicitarSubidaDocumentoLegalSchema = z.object({
  organizacionId: z.uuid('La Organización no es válida.'),
  tipo: tipoDocumentoLegalSchema,
  archivo: metadatosArchivoLegalSchema,
});

export type SolicitarSubidaDocumentoLegalInput = z.infer<
  typeof solicitarSubidaDocumentoLegalSchema
>;

/* ------------------------------------------------------------------ */
/* Descarga                                                            */
/* ------------------------------------------------------------------ */

/**
 * La descarga se hará desde el servidor para poder registrar RF77
 * antes de entregar la URL firmada.
 */
export const descargarDocumentoLegalSchema = z.object({
  documentoId: z.uuid('El documento no es válido.'),
});

export type DescargarDocumentoLegalInput = z.infer<
  typeof descargarDocumentoLegalSchema
>;