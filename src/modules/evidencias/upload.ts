import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

import {
  ErrorCompresion,
  procesarArchivoEvidencia,
  type ArchivoProcesado,
  type ProgresoCompresion,
} from '@/lib/compresion';

// En el navegador se verifica a traves del servidor: ver verificacion.ts.
import {
  verificarIntegridad,
} from './verificacion';

type Client =
  SupabaseClient<Database>;

type OrigenEvidencia =
  Database['public']['Enums']['origen_evidencia'];

/* ------------------------------------------------------------------ */
/* Tipos públicos                                                     */
/* ------------------------------------------------------------------ */

export type EtapaCargaEvidencia =
  | 'procesando'
  | 'limpiando'
  | 'firmando'
  | 'subiendo'
  | 'verificando'
  | 'reintentando'
  | 'completado';

export type ProgresoCargaEvidencia = {
  etapa: EtapaCargaEvidencia;

  /**
   * Porcentaje global 0–100 considerando procesamiento,
   * subida y verificación.
   */
  porcentaje: number;

  intento: number;

  bytesCargados?: number;
  bytesTotales?: number;

  progresoCompresion?: ProgresoCompresion;
};

export type CodigoErrorCargaEvidencia =
  | 'CANCELADO'
  | 'PROCESAMIENTO_FALLIDO'
  | 'FIRMA_FALLIDA'
  | 'SUBIDA_FALLIDA'
  | 'RED_INTERRUMPIDA'
  | 'INTEGRIDAD_FALLIDA'
  | 'LIMPIEZA_FALLIDA'
  | 'DISPOSITIVO_INCOMPATIBLE'
  | 'ESTADO_INVALIDO';

export class ErrorCargaEvidencia extends Error {
  readonly codigo: CodigoErrorCargaEvidencia;
  readonly reintentable: boolean;
  readonly limpiezaPendiente: boolean;
  readonly causa?: unknown;

  constructor(
    codigo: CodigoErrorCargaEvidencia,
    mensaje: string,
    opciones: {
      reintentable?: boolean;
      limpiezaPendiente?: boolean;
      causa?: unknown;
    } = {}
  ) {
    super(mensaje);

    this.name =
      'ErrorCargaEvidencia';

    this.codigo =
      codigo;

    this.reintentable =
      opciones.reintentable ??
      false;

    this.limpiezaPendiente =
      opciones.limpiezaPendiente ??
      false;

    this.causa =
      opciones.causa;
  }
}

export type EntradaCargaEvidencia = {
  origenTipo: OrigenEvidencia;
  origenId: string;
  archivo: File;
};

export type OpcionesCargaEvidencia = {
  onProgress?: (
    progreso: ProgresoCargaEvidencia
  ) => void;

  /**
   * Permite que un componente superior cancele también
   * la carga mediante AbortController.
   */
  signal?: AbortSignal;
};

export type ResultadoCargaEvidencia = {
  uuid: string;
  ruta: string;

  archivo: File;

  tipo:
    ArchivoProcesado['tipo'];

  nombreOriginal: string;
  mimeOriginal: string;
  tamanoOriginal: number;

  mimeFinal: string;
  tamanoFinal: number;

  ancho?: number;
  alto?: number;
  duracionSegundos?: number;

  intentos: number;

  /**
   * Solo se retorna true después de verificar Storage.
   *
   * El registro en public.evidencias debe crearse después
   * de obtener este resultado.
   */
  integridadVerificada: true;
};

export type SesionCargaEvidencia = {
  subir:
    () => Promise<ResultadoCargaEvidencia>;

  reintentar:
    () => Promise<ResultadoCargaEvidencia>;

  cancelar:
    () => void;

  obtenerArchivoProcesado:
    () => ArchivoProcesado | null;

  obtenerIntentos:
    () => number;
};

/* ------------------------------------------------------------------ */
/* Contrato HTTP con /api/storage/sign                               */
/* ------------------------------------------------------------------ */

type FirmaSubida = {
  ruta: string;
  signedUrl: string;
  token: string;
};

type RespuestaErrorApi = {
  error?: string;
};

async function leerDetalleError(
  response: Response
): Promise<string> {
  const texto =
    await response.text();

  if (!texto) {
    return `HTTP ${response.status}`;
  }

  try {
    const json =
      JSON.parse(
        texto
      ) as RespuestaErrorApi;

    return (
      json.error ??
      texto
    );
  } catch {
    return texto;
  }
}

async function solicitarFirma(
  entrada: {
    origenTipo: OrigenEvidencia;
    origenId: string;
    uuid: string;
    extension: string;
  },
  signal: AbortSignal
): Promise<FirmaSubida> {
  let response: Response;

  try {
    response =
      await fetch(
        '/api/storage/sign',
        {
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json',
          },

          credentials:
            'same-origin',

          signal,

          body:
            JSON.stringify({
              operacion:
                'subida',

              origenTipo:
                entrada.origenTipo,

              origenId:
                entrada.origenId,

              uuid:
                entrada.uuid,

              extension:
                entrada.extension,
            }),
        }
      );
  } catch (error) {
    if (
      signal.aborted
    ) {
      throw new ErrorCargaEvidencia(
        'CANCELADO',
        'La carga fue cancelada.',
        {
          causa:
            error,
        }
      );
    }

    throw new ErrorCargaEvidencia(
      'RED_INTERRUMPIDA',
      'No fue posible solicitar autorización para subir el archivo.',
      {
        reintentable:
          true,

        causa:
          error,
      }
    );
  }

  if (!response.ok) {
    const detalle =
      await leerDetalleError(
        response
      );

    throw new ErrorCargaEvidencia(
      'FIRMA_FALLIDA',
      `No fue posible autorizar la carga: ${detalle}`,
      {
        reintentable:
          response.status >= 500,
      }
    );
  }

  const data =
    (await response.json()) as Partial<FirmaSubida>;

  if (
    !data.ruta ||
    !data.signedUrl ||
    !data.token
  ) {
    throw new ErrorCargaEvidencia(
      'FIRMA_FALLIDA',
      'El servidor no entregó una autorización de carga válida.'
    );
  }

  return {
    ruta:
      data.ruta,

    signedUrl:
      data.signedUrl,

    token:
      data.token,
  };
}

async function solicitarLimpieza(
  ruta: string
): Promise<void> {
  let response: Response;

  try {
    /*
     * No utilizamos el AbortSignal de la carga.
     *
     * Incluso si el usuario cancela, necesitamos intentar
     * eliminar cualquier objeto parcial que haya quedado.
     */
    response =
      await fetch(
        '/api/storage/sign',
        {
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json',
          },

          credentials:
            'same-origin',

          body:
            JSON.stringify({
              operacion:
                'limpiar',

              ruta,
            }),
        }
      );
  } catch (error) {
    throw new ErrorCargaEvidencia(
      'LIMPIEZA_FALLIDA',
      'No fue posible limpiar el intento de carga incompleto.',
      {
        reintentable:
          true,

        limpiezaPendiente:
          true,

        causa:
          error,
      }
    );
  }

  if (!response.ok) {
    const detalle =
      await leerDetalleError(
        response
      );

    throw new ErrorCargaEvidencia(
      'LIMPIEZA_FALLIDA',
      `No fue posible limpiar el intento incompleto: ${detalle}`,
      {
        reintentable:
          true,

        limpiezaPendiente:
          true,
      }
    );
  }
}

/* ------------------------------------------------------------------ */
/* Subida XHR con progreso                                            */
/* ------------------------------------------------------------------ */

type OpcionesXhr = {
  onProgress: (
    cargados: number,
    total: number
  ) => void;

  onCreate: (
    xhr: XMLHttpRequest
  ) => void;

  signal: AbortSignal;
};

function subirArchivoFirmado(
  signedUrl: string,
  archivo: File,
  opciones: OpcionesXhr
): Promise<void> {
  if (
    typeof XMLHttpRequest ===
    'undefined'
  ) {
    throw new ErrorCargaEvidencia(
      'DISPOSITIVO_INCOMPATIBLE',
      'Este navegador no permite realizar la carga con seguimiento de progreso.'
    );
  }

  return new Promise<void>(
    (
      resolve,
      reject
    ) => {
      if (
        opciones.signal.aborted
      ) {
        reject(
          new ErrorCargaEvidencia(
            'CANCELADO',
            'La carga fue cancelada.'
          )
        );

        return;
      }

      const xhr =
        new XMLHttpRequest();

      opciones.onCreate(
        xhr
      );

      const cancelar =
        () => {
          if (
            xhr.readyState !==
            XMLHttpRequest.DONE
          ) {
            xhr.abort();
          }
        };

      opciones.signal.addEventListener(
        'abort',
        cancelar,
        {
          once: true,
        }
      );

      const limpiarListeners =
        () => {
          opciones.signal
            .removeEventListener(
              'abort',
              cancelar
            );
        };

      xhr.open(
        'PUT',
        signedUrl,
        true
      );

      xhr.setRequestHeader(
        'x-upsert',
        'false'
      );

      xhr.upload.onprogress =
        (event) => {
          if (
            !event.lengthComputable
          ) {
            return;
          }

          opciones.onProgress(
            event.loaded,
            event.total
          );
        };

      xhr.onerror =
        () => {
          limpiarListeners();

          reject(
            new ErrorCargaEvidencia(
              'RED_INTERRUMPIDA',
              'La conexión se interrumpió durante la subida.',
              {
                reintentable:
                  true,
              }
            )
          );
        };

      xhr.onabort =
        () => {
          limpiarListeners();

          reject(
            new ErrorCargaEvidencia(
              'CANCELADO',
              'La carga fue cancelada.'
            )
          );
        };

      xhr.onload =
        () => {
          limpiarListeners();

          if (
            xhr.status >= 200 &&
            xhr.status < 300
          ) {
            resolve();
            return;
          }

          reject(
            new ErrorCargaEvidencia(
              'SUBIDA_FALLIDA',
              xhr.responseText
                ? `Storage rechazó la carga: ${xhr.responseText}`
                : `Storage rechazó la carga con HTTP ${xhr.status}.`,
              {
                reintentable:
                  xhr.status >= 500 ||
                  xhr.status === 408 ||
                  xhr.status === 429,
              }
            )
          );
        };

      const formData =
        new FormData();

      formData.append(
        'cacheControl',
        '3600'
      );

      formData.append(
        '',
        archivo
      );

      xhr.send(
        formData
      );
    }
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function extensionArchivo(
  archivo: File
): string {
  const ultimoPunto =
    archivo.name
      .lastIndexOf('.');

  if (
    ultimoPunto < 0 ||
    ultimoPunto ===
      archivo.name.length - 1
  ) {
    throw new ErrorCargaEvidencia(
      'PROCESAMIENTO_FALLIDO',
      'El archivo procesado no posee una extensión válida.'
    );
  }

  return archivo.name
    .slice(
      ultimoPunto + 1
    )
    .toLowerCase();
}

/**
 * UUID v4 para la ruta del objeto. `crypto.randomUUID()` solo existe en
 * contexto seguro (HTTPS o localhost); al probar desde un telefono en la red
 * local (http://192.168...) no esta y la carga no podia empezar. Se cae a
 * `crypto.getRandomValues()`, que es el mismo generador criptografico y existe
 * en cualquier contexto.
 */
function crearUuid(): string {
  if (typeof crypto === 'undefined') {
    throw new ErrorCargaEvidencia(
      'DISPOSITIVO_INCOMPATIBLE',
      'El navegador no permite generar identificadores seguros para la carga.'
    );
  }

  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function normalizarPorcentaje(
  valor: number
): number {
  return Math.max(
    0,
    Math.min(
      100,
      Math.round(
        valor
      )
    )
  );
}

function normalizarError(
  error: unknown
): ErrorCargaEvidencia {
  if (
    error instanceof
    ErrorCargaEvidencia
  ) {
    return error;
  }

  if (
    error instanceof
    ErrorCompresion
  ) {
    if (
      error.codigo ===
      'CANCELADO'
    ) {
      return new ErrorCargaEvidencia(
        'CANCELADO',
        error.message,
        {
          causa:
            error,
        }
      );
    }

    if (
      error.codigo ===
        'DISPOSITIVO_INCOMPATIBLE' ||
      error.codigo ===
        'FORMATO_NO_SOPORTADO'
    ) {
      return new ErrorCargaEvidencia(
        'DISPOSITIVO_INCOMPATIBLE',
        error.message,
        {
          causa:
            error,
        }
      );
    }

    return new ErrorCargaEvidencia(
      'PROCESAMIENTO_FALLIDO',
      error.message,
      {
        causa:
          error,
      }
    );
  }

  if (
    error instanceof Error
  ) {
    return new ErrorCargaEvidencia(
      'PROCESAMIENTO_FALLIDO',
      error.message,
      {
        causa:
          error,
      }
    );
  }

  return new ErrorCargaEvidencia(
    'PROCESAMIENTO_FALLIDO',
    'Ocurrió un error inesperado durante el procesamiento.',
    {
      causa:
        error,
    }
  );
}

/* ------------------------------------------------------------------ */
/* Sesión de carga                                                    */
/* ------------------------------------------------------------------ */

class SesionCargaEvidenciaImpl
  implements SesionCargaEvidencia {
  private readonly supabase:
    Client;

  private readonly entrada:
    EntradaCargaEvidencia;

  private readonly opciones:
    OpcionesCargaEvidencia;

  private readonly uuid:
    string;

  private procesado:
    ArchivoProcesado | null =
      null;

  /**
   * Una ruta permanece aquí mientras exista la posibilidad
   * de que haya quedado un objeto parcial en Storage.
   */
  private rutaPendiente:
    string | null =
      null;

  private intentos =
    0;

  private completado =
    false;

  private cancelado =
    false;

  private controlador:
    AbortController | null =
      null;

  private xhrActivo:
    XMLHttpRequest | null =
      null;

  private promesaActiva:
    Promise<ResultadoCargaEvidencia> | null =
      null;

  constructor(
    supabase: Client,
    entrada: EntradaCargaEvidencia,
    opciones: OpcionesCargaEvidencia
  ) {
    this.supabase =
      supabase;

    this.entrada =
      entrada;

    this.opciones =
      opciones;

    this.uuid =
      crearUuid();

    if (
      opciones.signal
    ) {
      if (
        opciones.signal.aborted
      ) {
        this.cancelado =
          true;
      } else {
        opciones.signal.addEventListener(
          'abort',
          () =>
            this.cancelar(),
          {
            once: true,
          }
        );
      }
    }
  }

  obtenerArchivoProcesado():
    ArchivoProcesado | null {
    return this.procesado;
  }

  obtenerIntentos():
    number {
    return this.intentos;
  }

  cancelar():
    void {
    if (
      this.completado
    ) {
      return;
    }

    this.cancelado =
      true;

    this.controlador
      ?.abort();

    if (
      this.xhrActivo &&
      this.xhrActivo.readyState !==
        XMLHttpRequest.DONE
    ) {
      this.xhrActivo.abort();
    }
  }

  subir():
    Promise<ResultadoCargaEvidencia> {
    if (
      this.completado
    ) {
      return Promise.reject(
        new ErrorCargaEvidencia(
          'ESTADO_INVALIDO',
          'Esta carga ya fue completada.'
        )
      );
    }

    if (
      this.cancelado
    ) {
      return Promise.reject(
        new ErrorCargaEvidencia(
          'CANCELADO',
          'La carga fue cancelada.'
        )
      );
    }

    /*
     * Impide que un doble clic dispare dos cargas
     * simultáneas del mismo archivo.
     */
    if (
      this.promesaActiva
    ) {
      return this.promesaActiva;
    }

    const promesa =
      this.ejecutarIntento();

    this.promesaActiva =
      promesa;

    /*
     * Limpiamos la referencia tanto en éxito como en error.
     *
     * Evitamos usar .finally() porque genera una promesa
     * adicional que puede quedar rechazada si la carga falla.
     */
    void promesa.then(
      () => {
        if (
          this.promesaActiva ===
          promesa
        ) {
          this.promesaActiva =
            null;
        }
      },
      () => {
        if (
          this.promesaActiva ===
          promesa
        ) {
          this.promesaActiva =
            null;
        }
      }
    );

    return promesa;
  }

  reintentar():
    Promise<ResultadoCargaEvidencia> {
    if (
      this.cancelado
    ) {
      return Promise.reject(
        new ErrorCargaEvidencia(
          'CANCELADO',
          'Una carga cancelada no puede reintentarse.'
        )
      );
    }

    if (
      this.completado
    ) {
      return Promise.reject(
        new ErrorCargaEvidencia(
          'ESTADO_INVALIDO',
          'La carga ya fue completada.'
        )
      );
    }

    this.notificar({
      etapa:
        'reintentando',

      porcentaje:
        this.procesado
          ? 35
          : 0,

      intento:
        this.intentos + 1,
    });

    return this.subir();
  }

  private notificar(
    progreso: ProgresoCargaEvidencia
  ) {
    this.opciones
      .onProgress?.({
        ...progreso,

        porcentaje:
          normalizarPorcentaje(
            progreso.porcentaje
          ),
      });
  }

  private async limpiarRutaPendiente():
    Promise<void> {
    if (
      !this.rutaPendiente
    ) {
      return;
    }

    this.notificar({
      etapa:
        'limpiando',

      porcentaje:
        this.procesado
          ? 35
          : 0,

      intento:
        Math.max(
          1,
          this.intentos
        ),
    });

    await solicitarLimpieza(
      this.rutaPendiente
    );

    this.rutaPendiente =
      null;
  }

  private async ejecutarIntento():
    Promise<ResultadoCargaEvidencia> {
    this.intentos += 1;

    const intentoActual =
      this.intentos;

    const controlador =
      new AbortController();

    this.controlador =
      controlador;

    this.xhrActivo =
      null;

    try {
      if (
        this.cancelado
      ) {
        throw new ErrorCargaEvidencia(
          'CANCELADO',
          'La carga fue cancelada.'
        );
      }

      /*
       * Si el intento anterior dejó una ruta potencialmente
       * incompleta, debe limpiarse antes de reutilizar el UUID.
       */
      await this.limpiarRutaPendiente();

      /* ---------------------------------------------------------- */
      /* Procesamiento                                              */
      /* ---------------------------------------------------------- */

      if (
        !this.procesado
      ) {
        this.notificar({
          etapa:
            'procesando',

          porcentaje:
            0,

          intento:
            intentoActual,
        });

        this.procesado =
          await procesarArchivoEvidencia(
            this.entrada.archivo,
            {
              signal:
                controlador.signal,

              onProgress:
                (
                  progreso
                ) => {
                  this.notificar({
                    etapa:
                      'procesando',

                    /*
                     * La compresión ocupa el primer 35 %
                     * del progreso total.
                     */
                    porcentaje:
                      progreso.porcentaje *
                      0.35,

                    intento:
                      intentoActual,

                    progresoCompresion:
                      progreso,
                  });
                },
            }
          );
      }

      if (
        this.cancelado ||
        controlador.signal.aborted
      ) {
        throw new ErrorCargaEvidencia(
          'CANCELADO',
          'La carga fue cancelada.'
        );
      }

      const archivoFinal =
        this.procesado.archivo;

      const extension =
        extensionArchivo(
          archivoFinal
        );

      /* ---------------------------------------------------------- */
      /* Firma                                                      */
      /* ---------------------------------------------------------- */

      this.notificar({
        etapa:
          'firmando',

        porcentaje:
          38,

        intento:
          intentoActual,
      });

      const firma =
        await solicitarFirma(
          {
            origenTipo:
              this.entrada.origenTipo,

            origenId:
              this.entrada.origenId,

            uuid:
              this.uuid,

            extension,
          },
          controlador.signal
        );

      /*
       * Desde este momento existe una ruta reservada que
       * debemos limpiar si algo falla.
       */
      this.rutaPendiente =
        firma.ruta;

      /* ---------------------------------------------------------- */
      /* Upload directo a Storage                                   */
      /* ---------------------------------------------------------- */

      this.notificar({
        etapa:
          'subiendo',

        porcentaje:
          40,

        intento:
          intentoActual,

        bytesCargados:
          0,

        bytesTotales:
          archivoFinal.size,
      });

      await subirArchivoFirmado(
        firma.signedUrl,
        archivoFinal,
        {
          signal:
            controlador.signal,

          onCreate:
            (
              xhr
            ) => {
              this.xhrActivo =
                xhr;
            },

          onProgress:
            (
              cargados,
              total
            ) => {
              const relacion =
                total > 0
                  ? cargados /
                    total
                  : 0;

              this.notificar({
                etapa:
                  'subiendo',

                porcentaje:
                  40 +
                  relacion *
                    50,

                intento:
                  intentoActual,

                bytesCargados:
                  cargados,

                bytesTotales:
                  total,
              });
            },
        }
      );

      this.xhrActivo =
        null;

      if (
        this.cancelado ||
        controlador.signal.aborted
      ) {
        throw new ErrorCargaEvidencia(
          'CANCELADO',
          'La carga fue cancelada.'
        );
      }

      /* ---------------------------------------------------------- */
      /* Integridad                                                 */
      /* ---------------------------------------------------------- */

      this.notificar({
        etapa:
          'verificando',

        porcentaje:
          94,

        intento:
          intentoActual,
      });

      try {
        await verificarIntegridad(
          this.supabase,
          firma.ruta,
          archivoFinal.size
        );
      } catch (error) {
        throw new ErrorCargaEvidencia(
          'INTEGRIDAD_FALLIDA',
          error instanceof Error
            ? error.message
            : 'No fue posible verificar el objeto almacenado.',
          {
            reintentable:
              true,

            causa:
              error,
          }
        );
      }

      /*
       * verificarIntegridad terminó correctamente:
       * el objeto existe y tiene exactamente el tamaño esperado.
       *
       * Desde aquí ya no debe eliminarse.
       */
      this.rutaPendiente =
        null;

      this.completado =
        true;

      this.notificar({
        etapa:
          'completado',

        porcentaje:
          100,

        intento:
          intentoActual,

        bytesCargados:
          archivoFinal.size,

        bytesTotales:
          archivoFinal.size,
      });

      return {
        uuid:
          this.uuid,

        ruta:
          firma.ruta,

        archivo:
          archivoFinal,

        tipo:
          this.procesado.tipo,

        nombreOriginal:
          this.procesado
            .nombreOriginal,

        mimeOriginal:
          this.procesado
            .mimeOriginal,

        tamanoOriginal:
          this.procesado
            .tamanoOriginal,

        mimeFinal:
          this.procesado
            .mimeFinal,

        tamanoFinal:
          this.procesado
            .tamanoFinal,

        ancho:
          this.procesado
            .ancho,

        alto:
          this.procesado
            .alto,

        duracionSegundos:
          this.procesado
            .duracionSegundos,

        intentos:
          intentoActual,

        integridadVerificada:
          true,
      };
    } catch (error) {
      const normalizado =
        normalizarError(
          error
        );

      /*
       * Si ya existía una ruta firmada, intentamos limpiar
       * el objeto potencialmente incompleto.
       */
      if (
        this.rutaPendiente
      ) {
        try {
          await this.limpiarRutaPendiente();
        } catch (
          errorLimpieza
        ) {
          /*
           * Conservamos rutaPendiente.
           *
           * El próximo reintento intentará limpiarla
           * antes de solicitar una nueva firma.
           */
          throw new ErrorCargaEvidencia(
            normalizado.codigo,
            normalizado.message,
            {
              reintentable:
                normalizado.codigo !==
                'CANCELADO',

              limpiezaPendiente:
                true,

              causa: {
                errorOriginal:
                  normalizado,

                errorLimpieza,
              },
            }
          );
        }
      }

      throw normalizado;
    } finally {
      this.controlador =
        null;

      this.xhrActivo =
        null;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Factory                                                            */
/* ------------------------------------------------------------------ */

/**
 * Crea una sesión de carga móvil.
 *
 * La sesión conserva:
 * - el mismo UUID;
 * - el archivo ya comprimido;
 * - el origen;
 * - el número de intentos.
 *
 * De esta forma un corte de red no obliga a recomprimir
 * el video/imagen y tampoco genera varios objetos confirmados.
 */
export function crearSesionCargaEvidencia(
  supabase: Client,
  entrada: EntradaCargaEvidencia,
  opciones: OpcionesCargaEvidencia = {}
): SesionCargaEvidencia {
  return new SesionCargaEvidenciaImpl(
    supabase,
    entrada,
    opciones
  );
}