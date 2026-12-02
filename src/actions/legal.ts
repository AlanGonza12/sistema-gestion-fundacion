import { ActionError, defineAction } from 'astro:actions';
import { z } from 'zod';
import { firmarDocumentoPrivado } from '@/lib/storage-privado';

import {
  actualizarEstadoDocumentoSchema,
  descargarDocumentoLegalSchema,
  expedienteLegalSchema,
  metadatosArchivoLegalSchema,
  solicitarSubidaDocumentoLegalSchema,
  tipoDocumentoLegalSchema,
} from '@/modules/legal/schemas';

import {
  actualizarEstadoDocumentoLegal,
  crearRutaDocumentoLegal,
  guardarExpedienteLegal,
  marcarDocumentoCargado,
  obtenerContextoSubidaLegal,
} from '@/modules/legal/mutations';

/**
 * Actions del expediente legal.
 *
 * Esta capa:
 * - exige sesión;
 * - valida la entrada;
 * - delega la lógica de datos en src/modules/legal;
 * - crea URLs firmadas de Storage.
 *
 * Nunca utiliza service_role.
 */

const BUCKET_LEGAL = 'legal';


/**
 * Confirmación posterior a la subida.
 *
 * rutaStorage fue generada previamente por el servidor.
 * Antes de marcar el documento como CARGADO volvemos a comprobar:
 *
 * - que la ruta pertenezca a la Organización;
 * - que el objeto realmente exista;
 * - que siga siendo PDF;
 * - que no supere 10 MB.
 */
const confirmarSubidaDocumentoLegalSchema = z.object({
  organizacionId: z.uuid('La Organización no es válida.'),
  tipo: tipoDocumentoLegalSchema,
  rutaStorage: z.string().trim().min(1, 'La ruta del archivo es obligatoria.'),
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function exigirSesion(user: unknown): void {
  if (!user) {
    throw new ActionError({
      code: 'UNAUTHORIZED',
      message: 'Sesión requerida.',
    });
  }
}

/**
 * Convierte errores internos a ActionError sin revelar detalles
 * innecesarios de infraestructura al navegador.
 */
function lanzarError(
  error: unknown,
  mensaje = 'No se pudo completar la operación.'
): never {
  console.error('[legal]', error);

  if (error instanceof ActionError) {
    throw error;
  }

  throw new ActionError({
    code: 'INTERNAL_SERVER_ERROR',
    message: mensaje,
  });
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export const legalActions = {
  /**
   * RF29 / RF32
   *
   * Crea o actualiza los antecedentes jurídicos.
   * También garantiza que existan los tres documentos base.
   */
  guardar: defineAction({
    accept: 'json',
    input: expedienteLegalSchema,

    handler: async (input, context) => {
      const { supabase, user } = context.locals;

      exigirSesion(user);

      try {
        const expediente = await guardarExpedienteLegal(
          supabase,
          input
        );

        return {
          ok: true,
          expedienteId: expediente.id,
        };
      } catch (error) {
        lanzarError(
          error,
          'No se pudo guardar el expediente legal.'
        );
      }
    },
  }),

  /**
   * RF31 / RF32
   *
   * Cambio manual únicamente entre:
   *
   * - Pendiente
   * - No aplica
   *
   * Cargado no entra por esta action porque el schema lo impide.
   */
  actualizarEstado: defineAction({
    accept: 'json',
    input: actualizarEstadoDocumentoSchema,

    handler: async (input, context) => {
      const { supabase, user } = context.locals;

      exigirSesion(user);

      try {
        const documento =
          await actualizarEstadoDocumentoLegal(
            supabase,
            input
          );

        return {
          ok: true,
          documento,
        };
      } catch (error) {
        lanzarError(
          error,
          'No se pudo actualizar el estado del documento.'
        );
      }
    },
  }),

  /**
   * RF30
   *
   * Paso 1 de la subida.
   *
   * El navegador NO envía aquí los bytes del PDF.
   * Envía únicamente sus metadatos.
   *
   * El servidor:
   *
   * 1. valida PDF y tamaño;
   * 2. resuelve país y expediente desde PostgreSQL;
   * 3. genera una ruta privada;
   * 4. crea un token de subida firmado.
   */
  solicitarSubida: defineAction({
    accept: 'json',
    input: solicitarSubidaDocumentoLegalSchema,

    handler: async (input, context) => {
      const { supabase, user } = context.locals;

      exigirSesion(user);

      try {
        const {
          paisId,
          expedienteId,
        } = await obtenerContextoSubidaLegal(
          supabase,
          input.organizacionId
        );

        const rutaStorage = crearRutaDocumentoLegal({
          paisId,
          organizacionId: input.organizacionId,
          expedienteId,
          tipo: input.tipo,
        });

        const {
          data,
          error,
        } = await supabase.storage
          .from(BUCKET_LEGAL)
          .createSignedUploadUrl(rutaStorage);

        if (error) throw error;

        return {
          rutaStorage,
          path: data.path,
          token: data.token,
        };
      } catch (error) {
        lanzarError(
          error,
          'No se pudo preparar la carga del documento.'
        );
      }
    },
  }),

  /**
   * RF30 / RF32
   *
   * Paso 2 de la subida.
   *
   * Se ejecuta únicamente DESPUÉS de que el navegador haya utilizado
   * uploadToSignedUrl().
   *
   * No confiamos simplemente en que el navegador diga:
   * "el archivo ya está".
   *
   * Verificamos que el objeto exista realmente en Storage.
   */
  confirmarSubida: defineAction({
    accept: 'json',
    input: confirmarSubidaDocumentoLegalSchema,

    handler: async (input, context) => {
      const { supabase, user } = context.locals;

      exigirSesion(user);

      try {
        const {
          paisId,
          expedienteId,
        } = await obtenerContextoSubidaLegal(
          supabase,
          input.organizacionId
        );

        /*
         * La ruta permitida debe haber sido generada por nuestro servidor.
         *
         * Formato:
         *
         * paisId/
         * organizacionId/
         * expedienteId/
         * tipo/
         * uuid.pdf
         */
        const prefijoEsperado = [
          paisId,
          input.organizacionId,
          expedienteId,
          input.tipo,
          '',
        ].join('/');

        if (!input.rutaStorage.startsWith(prefijoEsperado)) {
          throw new ActionError({
            code: 'FORBIDDEN',
            message: 'La ruta del documento no es válida.',
          });
        }

        const partes = input.rutaStorage.split('/');
        const nombreArchivo = partes.pop();

        if (!nombreArchivo) {
          throw new ActionError({
            code: 'BAD_REQUEST',
            message: 'La ruta del documento no es válida.',
          });
        }

        const carpeta = partes.join('/');

        /*
         * Consultamos Storage para demostrar que el objeto existe
         * efectivamente antes de cambiar el estado a CARGADO.
         */
        const {
          data: archivos,
          error: storageError,
        } = await supabase.storage
          .from(BUCKET_LEGAL)
          .list(carpeta, {
            limit: 10,
            search: nombreArchivo,
          });

        if (storageError) throw storageError;

        const archivo = archivos?.find(
          (item) => item.name === nombreArchivo
        );

        if (!archivo) {
          throw new ActionError({
            code: 'BAD_REQUEST',
            message:
              'El archivo todavía no existe en el almacenamiento.',
          });
        }

        /*
         * Storage conserva metadatos del objeto.
         * Los validamos nuevamente porque la validación del navegador
         * nunca es suficiente como frontera de seguridad.
         */
        const metadata = archivo.metadata as
          | {
              mimetype?: unknown;
              size?: unknown;
            }
          | null;

        const tamano =
          typeof metadata?.size === 'number'
            ? metadata.size
            : Number(metadata?.size ?? 0);

        const tipoMime =
          typeof metadata?.mimetype === 'string'
            ? metadata.mimetype
            : '';

        const validacionArchivo =
          metadatosArchivoLegalSchema.safeParse({
            nombre: nombreArchivo,
            tipoMime,
            tamanoBytes: tamano,
          });

        if (!validacionArchivo.success) {
          throw new ActionError({
            code: 'BAD_REQUEST',
            message:
              'Solo se permiten archivos PDF de hasta 10 MB.',
          });
        }

        /*
         * Ahora sí existe un PDF válido:
         *
         * ruta_storage = ruta
         * estado       = cargado
         */
        const documento = await marcarDocumentoCargado(
          supabase,
          {
            organizacionId: input.organizacionId,
            tipo: input.tipo,
            rutaStorage: input.rutaStorage,
          }
        );

        return {
          ok: true,
          documento,
        };
      } catch (error) {
        lanzarError(
          error,
          'No se pudo confirmar la carga del documento.'
        );
      }
    },
  }),

  /**
   * RF77
   *
   * La descarga pasa primero por PostgreSQL.
   *
   * preparar_descarga_documento_legal():
   *
   * - verifica permisos;
   * - comprueba que el documento esté cargado;
   * - registra usuario + descarga en auditoría;
   * - devuelve la ruta privada.
   *
   * Solo después generamos una URL firmada temporal.
   */
  descargar: defineAction({
    accept: 'json',
    input: descargarDocumentoLegalSchema,

    handler: async (input, context) => {
      const { supabase, user } = context.locals;

      exigirSesion(user);

      try {
        const { signedUrl } = await firmarDocumentoPrivado(supabase, 'legal', input.documentoId);
        return { url: signedUrl };
      } catch (error) {
        lanzarError(
          error,
          'No se pudo preparar la descarga del documento.'
        );
      }
    },
  }),
};
