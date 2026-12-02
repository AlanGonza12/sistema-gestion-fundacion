import { LIMITES_ARCHIVO } from '@/lib/constants';

/**
 * Compresión de Evidencias en el dispositivo.
 *
 * S3-T08 · RNF18, RNF19, RNF36, RNF37.
 *
 * Ningún binario pasa por Astro/Vercel. Este módulo trabaja únicamente
 * en el navegador y entrega un File optimizado que posteriormente
 * `src/modules/evidencias/upload.ts` enviará directamente a Storage.
 */

export type TipoArchivoProcesado =
  | 'imagen'
  | 'video'
  | 'pdf';

export type EtapaCompresion =
  | 'validando'
  | 'decodificando'
  | 'comprimiendo'
  | 'finalizando';

export type ProgresoCompresion = {
  etapa: EtapaCompresion;
  porcentaje: number;
};

export type CodigoErrorCompresion =
  | 'ARCHIVO_VACIO'
  | 'ARCHIVO_DEMASIADO_GRANDE'
  | 'FORMATO_NO_ADMITIDO'
  | 'FORMATO_NO_SOPORTADO'
  | 'DISPOSITIVO_INCOMPATIBLE'
  | 'CONVERSION_FALLIDA'
  | 'CANCELADO';

export class ErrorCompresion extends Error {
  readonly codigo: CodigoErrorCompresion;

  constructor(
    codigo: CodigoErrorCompresion,
    mensaje: string
  ) {
    super(mensaje);
    this.name = 'ErrorCompresion';
    this.codigo = codigo;
  }
}

export type OpcionesCompresion = {
  signal?: AbortSignal;
  onProgress?: (
    progreso: ProgresoCompresion
  ) => void;
};

export type ArchivoProcesado = {
  archivo: File;

  tipo: TipoArchivoProcesado;

  nombreOriginal: string;
  mimeOriginal: string;
  tamanoOriginal: number;

  mimeFinal: string;
  tamanoFinal: number;

  ancho?: number;
  alto?: number;

  duracionSegundos?: number;
};

/* ------------------------------------------------------------------ */
/* Constantes internas                                                */
/* ------------------------------------------------------------------ */

const MIME_WEBP = 'image/webp';

const MIME_VIDEO_H264 = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.42E01E',
] as const;

const MIME_MP4 = 'video/mp4';

/*
 * RNF19 exige "inferior a 600 KB", por eso no usamos <= 600 KB.
 */
const IMAGEN_MAX_SALIDA_BYTES =
  LIMITES_ARCHIVO.IMAGEN_OBJETIVO_BYTES - 1;

const CALIDAD_WEBP_MAX = 0.92;
const CALIDAD_WEBP_MIN = 0.42;

const INTENTOS_CALIDAD_WEBP = 7;
const INTENTOS_REESCALADO = 8;

const FACTOR_REESCALADO = 0.85;

/*
 * RNF37 no fija resolución. Limitamos únicamente videos muy grandes
 * para reducir consumo de datos y almacenamiento conservando Full HD.
 */
const VIDEO_MAX_LADO_PX = 1920;
const VIDEO_FPS = 30;

const VIDEO_BITRATE_MAX = 2_500_000;
const VIDEO_BITRATE_MIN = 300_000;
const VIDEO_AUDIO_BITRATE = 96_000;

/* ------------------------------------------------------------------ */
/* Utilidades                                                         */
/* ------------------------------------------------------------------ */

function notificar(
  opciones: OpcionesCompresion,
  etapa: EtapaCompresion,
  porcentaje: number
) {
  opciones.onProgress?.({
    etapa,
    porcentaje: Math.max(
      0,
      Math.min(100, Math.round(porcentaje))
    ),
  });
}

function lanzarSiCancelado(
  signal?: AbortSignal
) {
  if (signal?.aborted) {
    throw new ErrorCompresion(
      'CANCELADO',
      'El procesamiento fue cancelado.'
    );
  }
}

function nombreSinExtension(
  nombre: string
): string {
  const ultimoPunto =
    nombre.lastIndexOf('.');

  if (ultimoPunto <= 0) {
    return nombre || 'evidencia';
  }

  return nombre.slice(
    0,
    ultimoPunto
  );
}

function nombreSalida(
  archivo: File,
  extension: string
): string {
  return `${nombreSinExtension(
    archivo.name
  )}.${extension}`;
}

function dimensionesLimitadas(
  ancho: number,
  alto: number,
  maximo: number
) {
  const ladoMayor =
    Math.max(ancho, alto);

  if (ladoMayor <= maximo) {
    return {
      ancho:
        Math.max(
          1,
          Math.round(ancho)
        ),

      alto:
        Math.max(
          1,
          Math.round(alto)
        ),
    };
  }

  const escala =
    maximo / ladoMayor;

  return {
    ancho:
      Math.max(
        1,
        Math.round(
          ancho * escala
        )
      ),

    alto:
      Math.max(
        1,
        Math.round(
          alto * escala
        )
      ),
  };
}

function esperar(
  milisegundos: number,
  signal?: AbortSignal
): Promise<void> {
  return new Promise(
    (
      resolve,
      reject
    ) => {
      lanzarSiCancelado(signal);

      const timer =
        setTimeout(
          () => {
            signal?.removeEventListener(
              'abort',
              cancelar
            );

            resolve();
          },
          milisegundos
        );

      function cancelar() {
        clearTimeout(timer);

        reject(
          new ErrorCompresion(
            'CANCELADO',
            'El procesamiento fue cancelado.'
          )
        );
      }

      signal?.addEventListener(
        'abort',
        cancelar,
        {
          once: true,
        }
      );
    }
  );
}

/* ------------------------------------------------------------------ */
/* Canvas                                                             */
/* ------------------------------------------------------------------ */

function crearCanvas(
  ancho: number,
  alto: number
): HTMLCanvasElement {
  if (
    typeof document ===
    'undefined'
  ) {
    throw new ErrorCompresion(
      'DISPOSITIVO_INCOMPATIBLE',
      'La compresión requiere un navegador compatible.'
    );
  }

  const canvas =
    document.createElement(
      'canvas'
    );

  canvas.width = ancho;
  canvas.height = alto;

  return canvas;
}

function contexto2D(
  canvas: HTMLCanvasElement
): CanvasRenderingContext2D {
  const contexto =
    canvas.getContext(
      '2d',
      {
        alpha: false,
      }
    );

  if (!contexto) {
    throw new ErrorCompresion(
      'DISPOSITIVO_INCOMPATIBLE',
      'El dispositivo no permite procesar imágenes o video.'
    );
  }

  return contexto;
}

function canvasABlob(
  canvas: HTMLCanvasElement,
  tipo: string,
  calidad?: number
): Promise<Blob> {
  return new Promise(
    (
      resolve,
      reject
    ) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(
              new ErrorCompresion(
                'CONVERSION_FALLIDA',
                'No fue posible generar el archivo optimizado.'
              )
            );

            return;
          }

          resolve(blob);
        },
        tipo,
        calidad
      );
    }
  );
}

/* ------------------------------------------------------------------ */
/* Imagen                                                             */
/* ------------------------------------------------------------------ */

type ImagenDecodificada = {
  fuente: CanvasImageSource;
  ancho: number;
  alto: number;
  liberar: () => void;
};

async function decodificarImagen(
  archivo: File
): Promise<ImagenDecodificada> {
  /*
   * createImageBitmap aplica la orientación EXIF mediante "from-image".
   * Esto evita imágenes tomadas desde el teléfono que aparezcan rotadas.
   */
  if (
    typeof createImageBitmap ===
    'function'
  ) {
    try {
      const bitmap =
        await createImageBitmap(
          archivo,
          {
            imageOrientation:
              'from-image',
          }
        );

      if (
        bitmap.width <= 0 ||
        bitmap.height <= 0
      ) {
        bitmap.close();

        throw new Error(
          'Dimensiones inválidas'
        );
      }

      return {
        fuente: bitmap,
        ancho: bitmap.width,
        alto: bitmap.height,
        liberar: () =>
          bitmap.close(),
      };
    } catch {
      /*
       * Si createImageBitmap falla intentamos el camino HTMLImageElement.
       */
    }
  }

  if (
    typeof Image ===
      'undefined' ||
    typeof URL ===
      'undefined' ||
    typeof URL.createObjectURL !==
      'function'
  ) {
    throw new ErrorCompresion(
      'FORMATO_NO_SOPORTADO',
      'El dispositivo no puede decodificar esta imagen.'
    );
  }

  const url =
    URL.createObjectURL(
      archivo
    );

  try {
    const imagen =
      await new Promise<HTMLImageElement>(
        (
          resolve,
          reject
        ) => {
          const elemento =
            new Image();

          elemento.onload =
            () =>
              resolve(
                elemento
              );

          elemento.onerror =
            () =>
              reject(
                new ErrorCompresion(
                  'FORMATO_NO_SOPORTADO',
                  'La imagen no pudo ser decodificada.'
                )
              );

          elemento.src = url;
        }
      );

    if (
      imagen.naturalWidth <= 0 ||
      imagen.naturalHeight <= 0
    ) {
      throw new ErrorCompresion(
        'FORMATO_NO_SOPORTADO',
        'La imagen tiene dimensiones inválidas.'
      );
    }

    return {
      fuente: imagen,

      ancho:
        imagen.naturalWidth,

      alto:
        imagen.naturalHeight,

      liberar: () =>
        URL.revokeObjectURL(
          url
        ),
    };
  } catch (error) {
    URL.revokeObjectURL(
      url
    );

    throw error;
  }
}

async function mejorWebpParaCanvas(
  canvas: HTMLCanvasElement,
  opciones: OpcionesCompresion
): Promise<Blob> {
  lanzarSiCancelado(
    opciones.signal
  );

  /*
   * Primero probamos calidad alta. Si ya cumple <600 KB,
   * no degradamos innecesariamente.
   */
  const alta =
    await canvasABlob(
      canvas,
      MIME_WEBP,
      CALIDAD_WEBP_MAX
    );

  if (
    alta.type !== MIME_WEBP
  ) {
    throw new ErrorCompresion(
      'FORMATO_NO_SOPORTADO',
      'Este navegador no permite generar imágenes WebP.'
    );
  }

  if (
    alta.size <=
    IMAGEN_MAX_SALIDA_BYTES
  ) {
    return alta;
  }

  const minima =
    await canvasABlob(
      canvas,
      MIME_WEBP,
      CALIDAD_WEBP_MIN
    );

  if (
    minima.type !== MIME_WEBP
  ) {
    throw new ErrorCompresion(
      'FORMATO_NO_SOPORTADO',
      'Este navegador no permite generar imágenes WebP.'
    );
  }

  /*
   * Si ni siquiera la calidad mínima entra en el límite,
   * el caller reducirá dimensiones.
   */
  if (
    minima.size >
    IMAGEN_MAX_SALIDA_BYTES
  ) {
    return minima;
  }

  let inferior =
    CALIDAD_WEBP_MIN;

  let superior =
    CALIDAD_WEBP_MAX;

  let mejor =
    minima;

  for (
    let intento = 0;
    intento <
    INTENTOS_CALIDAD_WEBP;
    intento += 1
  ) {
    lanzarSiCancelado(
      opciones.signal
    );

    const calidad =
      (
        inferior +
        superior
      ) / 2;

    const blob =
      await canvasABlob(
        canvas,
        MIME_WEBP,
        calidad
      );

    if (
      blob.size <=
      IMAGEN_MAX_SALIDA_BYTES
    ) {
      mejor = blob;
      inferior = calidad;
    } else {
      superior = calidad;
    }
  }

  return mejor;
}

export async function comprimirImagen(
  archivo: File,
  opciones: OpcionesCompresion = {}
): Promise<ArchivoProcesado> {
  lanzarSiCancelado(
    opciones.signal
  );

  notificar(
    opciones,
    'validando',
    0
  );

  if (
    archivo.size <= 0
  ) {
    throw new ErrorCompresion(
      'ARCHIVO_VACIO',
      'La imagen está vacía.'
    );
  }

  if (
    archivo.size >
    LIMITES_ARCHIVO.IMAGEN_MAX_BYTES
  ) {
    throw new ErrorCompresion(
      'ARCHIVO_DEMASIADO_GRANDE',
      'La imagen no puede superar 10 MB.'
    );
  }

  if (
    !archivo.type.startsWith(
      'image/'
    )
  ) {
    throw new ErrorCompresion(
      'FORMATO_NO_ADMITIDO',
      'El archivo seleccionado no es una imagen.'
    );
  }

  notificar(
    opciones,
    'decodificando',
    10
  );

  const imagen =
    await decodificarImagen(
      archivo
    );

  try {
    lanzarSiCancelado(
      opciones.signal
    );

    let dimensiones =
      dimensionesLimitadas(
        imagen.ancho,
        imagen.alto,
        LIMITES_ARCHIVO
          .IMAGEN_MAX_LADO_PX
      );

    let ultimoBlob:
      | Blob
      | null = null;

    let anchoFinal =
      dimensiones.ancho;

    let altoFinal =
      dimensiones.alto;

    for (
      let intento = 0;
      intento <
      INTENTOS_REESCALADO;
      intento += 1
    ) {
      lanzarSiCancelado(
        opciones.signal
      );

      const canvas =
        crearCanvas(
          dimensiones.ancho,
          dimensiones.alto
        );

      const contexto =
        contexto2D(
          canvas
        );

      /*
       * Fondo blanco para evitar transparencias problemáticas al
       * convertir ciertos PNG a WebP.
       */
      contexto.fillStyle =
        '#ffffff';

      contexto.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      contexto.drawImage(
        imagen.fuente,
        0,
        0,
        dimensiones.ancho,
        dimensiones.alto
      );

      notificar(
        opciones,
        'comprimiendo',
        25 +
          (
            intento /
            INTENTOS_REESCALADO
          ) *
            65
      );

      const blob =
        await mejorWebpParaCanvas(
          canvas,
          opciones
        );

      ultimoBlob = blob;
      anchoFinal =
        dimensiones.ancho;
      altoFinal =
        dimensiones.alto;

      if (
        blob.size <=
        IMAGEN_MAX_SALIDA_BYTES
      ) {
        notificar(
          opciones,
          'finalizando',
          95
        );

        const resultado =
          new File(
            [blob],
            nombreSalida(
              archivo,
              'webp'
            ),
            {
              type: MIME_WEBP,
              lastModified:
                Date.now(),
            }
          );

        notificar(
          opciones,
          'finalizando',
          100
        );

        return {
          archivo: resultado,

          tipo: 'imagen',

          nombreOriginal:
            archivo.name,

          mimeOriginal:
            archivo.type,

          tamanoOriginal:
            archivo.size,

          mimeFinal:
            MIME_WEBP,

          tamanoFinal:
            resultado.size,

          ancho:
            anchoFinal,

          alto:
            altoFinal,
        };
      }

      dimensiones = {
        ancho:
          Math.max(
            1,
            Math.round(
              dimensiones.ancho *
                FACTOR_REESCALADO
            )
          ),

        alto:
          Math.max(
            1,
            Math.round(
              dimensiones.alto *
                FACTOR_REESCALADO
            )
          ),
      };
    }

    throw new ErrorCompresion(
      'CONVERSION_FALLIDA',
      ultimoBlob
        ? 'No fue posible reducir la imagen por debajo de 600 KB.'
        : 'No fue posible convertir la imagen a WebP.'
    );
  } finally {
    imagen.liberar();
  }
}

/* ------------------------------------------------------------------ */
/* Video                                                              */
/* ------------------------------------------------------------------ */

type VideoCapturable =
  HTMLVideoElement & {
    captureStream?: (
      fps?: number
    ) => MediaStream;

    mozCaptureStream?: (
      fps?: number
    ) => MediaStream;
  };

function tipoVideoH264Soportado():
  | string
  | null {
  if (
    typeof MediaRecorder ===
    'undefined'
  ) {
    return null;
  }

  for (
    const mime of
    MIME_VIDEO_H264
  ) {
    if (
      MediaRecorder.isTypeSupported(
        mime
      )
    ) {
      return mime;
    }
  }

  return null;
}

function cargarMetadatosVideo(
  video: HTMLVideoElement
): Promise<void> {
  return new Promise(
    (
      resolve,
      reject
    ) => {
      const listo = () => {
        limpiar();
        resolve();
      };

      const error = () => {
        limpiar();

        reject(
          new ErrorCompresion(
            'FORMATO_NO_SOPORTADO',
            'El navegador no puede reproducir el formato o códec del video.'
          )
        );
      };

      const limpiar = () => {
        video.removeEventListener(
          'loadedmetadata',
          listo
        );

        video.removeEventListener(
          'error',
          error
        );
      };

      video.addEventListener(
        'loadedmetadata',
        listo,
        {
          once: true,
        }
      );

      video.addEventListener(
        'error',
        error,
        {
          once: true,
        }
      );
    }
  );
}

function calcularBitrateVideo(
  archivo: File,
  duracionSegundos: number
): number {
  const bitrateOriginal =
    (
      archivo.size *
      8
    ) /
    Math.max(
      duracionSegundos,
      1
    );

  /*
   * Buscamos aproximadamente 70 % del bitrate original,
   * con techo de 2,5 Mbps.
   */
  const objetivoTotal =
    Math.min(
      VIDEO_BITRATE_MAX,
      bitrateOriginal *
        0.7
    );

  return Math.max(
    VIDEO_BITRATE_MIN,
    Math.round(
      objetivoTotal -
        VIDEO_AUDIO_BITRATE
    )
  );
}

async function detenerRecorder(
  recorder: MediaRecorder
): Promise<void> {
  if (
    recorder.state ===
    'inactive'
  ) {
    return;
  }

  await new Promise<void>(
    (resolve) => {
      recorder.addEventListener(
        'stop',
        () =>
          resolve(),
        {
          once: true,
        }
      );

      recorder.stop();
    }
  );
}

export async function comprimirVideo(
  archivo: File,
  opciones: OpcionesCompresion = {}
): Promise<ArchivoProcesado> {
  lanzarSiCancelado(
    opciones.signal
  );

  notificar(
    opciones,
    'validando',
    0
  );

  if (
    archivo.size <= 0
  ) {
    throw new ErrorCompresion(
      'ARCHIVO_VACIO',
      'El video está vacío.'
    );
  }

  if (
    archivo.size >
    LIMITES_ARCHIVO.VIDEO_MAX_BYTES
  ) {
    throw new ErrorCompresion(
      'ARCHIVO_DEMASIADO_GRANDE',
      'El video no puede superar 50 MB.'
    );
  }

  if (
    !archivo.type.startsWith(
      'video/'
    )
  ) {
    throw new ErrorCompresion(
      'FORMATO_NO_ADMITIDO',
      'El archivo seleccionado no es un video.'
    );
  }

  if (
    typeof document ===
      'undefined' ||
    typeof URL ===
      'undefined' ||
    typeof URL.createObjectURL !==
      'function'
  ) {
    throw new ErrorCompresion(
      'DISPOSITIVO_INCOMPATIBLE',
      'La compresión de video requiere un navegador compatible.'
    );
  }

  const mimeSalida =
    tipoVideoH264Soportado();

  if (!mimeSalida) {
    throw new ErrorCompresion(
      'DISPOSITIVO_INCOMPATIBLE',
      'Este dispositivo no permite convertir video a MP4 H.264.'
    );
  }

  const url =
    URL.createObjectURL(
      archivo
    );

  const video =
    document.createElement(
      'video'
    ) as VideoCapturable;

  video.preload =
    'metadata';

  video.playsInline =
    true;

  /*
   * Permite reproducción automática durante la conversión sin
   * interrumpir al usuario con audio.
   */
  video.muted =
    true;

  video.src =
    url;

  let recorder:
    | MediaRecorder
    | null = null;

  let streamSalida:
    | MediaStream
    | null = null;

  let streamOrigen:
    | MediaStream
    | null = null;

  try {
    notificar(
      opciones,
      'decodificando',
      5
    );

    await cargarMetadatosVideo(
      video
    );

    lanzarSiCancelado(
      opciones.signal
    );

    if (
      !Number.isFinite(
        video.duration
      ) ||
      video.duration <= 0 ||
      video.videoWidth <= 0 ||
      video.videoHeight <= 0
    ) {
      throw new ErrorCompresion(
        'FORMATO_NO_SOPORTADO',
        'El video tiene metadatos inválidos o no puede ser reproducido.'
      );
    }

    const duracion =
      video.duration;

    const dimensiones =
      dimensionesLimitadas(
        video.videoWidth,
        video.videoHeight,
        VIDEO_MAX_LADO_PX
      );

    const canvas =
      crearCanvas(
        dimensiones.ancho,
        dimensiones.alto
      );

    const contexto =
      contexto2D(
        canvas
      );

    if (
      typeof canvas.captureStream !==
      'function'
    ) {
      throw new ErrorCompresion(
        'DISPOSITIVO_INCOMPATIBLE',
        'El dispositivo no permite procesar video en segundo plano.'
      );
    }

    streamSalida =
      canvas.captureStream(
        VIDEO_FPS
      );

    const capturarOrigen =
      video.captureStream ??
      video.mozCaptureStream;

    /*
     * captureStream nos permite conservar la pista de audio
     * cuando el navegador la expone.
     */
    if (
      typeof capturarOrigen ===
      'function'
    ) {
      streamOrigen =
        capturarOrigen.call(
          video
        );

      for (
        const pista of
        streamOrigen.getAudioTracks()
      ) {
        streamSalida.addTrack(
          pista
        );
      }
    }

    const partes:
      Blob[] = [];

    const bitrateVideo =
      calcularBitrateVideo(
        archivo,
        duracion
      );

    recorder =
      new MediaRecorder(
        streamSalida,
        {
          mimeType:
            mimeSalida,

          videoBitsPerSecond:
            bitrateVideo,

          audioBitsPerSecond:
            VIDEO_AUDIO_BITRATE,
        }
      );

    const grabacionFinalizada =
      new Promise<void>(
        (
          resolve,
          reject
        ) => {
          recorder?.addEventListener(
            'dataavailable',
            (evento) => {
              if (
                evento.data.size >
                0
              ) {
                partes.push(
                  evento.data
                );
              }
            }
          );

          recorder?.addEventListener(
            'stop',
            () =>
              resolve(),
            {
              once: true,
            }
          );

          recorder?.addEventListener(
            'error',
            () =>
              reject(
                new ErrorCompresion(
                  'CONVERSION_FALLIDA',
                  'Ocurrió un error durante la conversión del video.'
                )
              ),
            {
              once: true,
            }
          );
        }
      );

    recorder.start(
      1000
    );

    /*
     * play() es asíncrono. Como está muted y playsInline no debería
     * requerir interacción adicional en navegadores móviles modernos.
     */
    try {
      await video.play();
    } catch {
      throw new ErrorCompresion(
        'DISPOSITIVO_INCOMPATIBLE',
        'El dispositivo bloqueó el procesamiento automático del video.'
      );
    }

    while (
      !video.ended &&
      video.currentTime <
        duracion
    ) {
      lanzarSiCancelado(
        opciones.signal
      );

      contexto.drawImage(
        video,
        0,
        0,
        dimensiones.ancho,
        dimensiones.alto
      );

      const avance =
        (
          video.currentTime /
          duracion
        ) *
        100;

      notificar(
        opciones,
        'comprimiendo',
        10 +
          avance *
            0.82
      );

      /*
       * Cede el hilo entre cuadros para que la aplicación siga
       * respondiendo durante el procesamiento.
       */
      await esperar(
        1000 /
          VIDEO_FPS,
        opciones.signal
      );
    }

    lanzarSiCancelado(
      opciones.signal
    );

    video.pause();

    contexto.drawImage(
      video,
      0,
      0,
      dimensiones.ancho,
      dimensiones.alto
    );

    notificar(
      opciones,
      'finalizando',
      94
    );

    await detenerRecorder(
      recorder
    );

    await grabacionFinalizada;

    if (
      partes.length === 0
    ) {
      throw new ErrorCompresion(
        'CONVERSION_FALLIDA',
        'La conversión no produjo un video válido.'
      );
    }

    const blob =
      new Blob(
        partes,
        {
          type: MIME_MP4,
        }
      );

    if (
      blob.size <= 0
    ) {
      throw new ErrorCompresion(
        'CONVERSION_FALLIDA',
        'La conversión generó un video vacío.'
      );
    }

    const resultado =
      new File(
        [blob],
        nombreSalida(
          archivo,
          'mp4'
        ),
        {
          type:
            MIME_MP4,

          lastModified:
            Date.now(),
        }
      );

    notificar(
      opciones,
      'finalizando',
      100
    );

    return {
      archivo:
        resultado,

      tipo:
        'video',

      nombreOriginal:
        archivo.name,

      mimeOriginal:
        archivo.type,

      tamanoOriginal:
        archivo.size,

      mimeFinal:
        MIME_MP4,

      tamanoFinal:
        resultado.size,

      ancho:
        dimensiones.ancho,

      alto:
        dimensiones.alto,

      duracionSegundos:
        duracion,
    };
  } catch (error) {
    if (
      opciones.signal?.aborted
    ) {
      throw new ErrorCompresion(
        'CANCELADO',
        'El procesamiento fue cancelado.'
      );
    }

    throw error;
  } finally {
    video.pause();

    if (
      recorder &&
      recorder.state !==
        'inactive'
    ) {
      try {
        recorder.stop();
      } catch {
        // El navegador ya pudo haberlo detenido.
      }
    }

    streamSalida
      ?.getTracks()
      .forEach(
        (pista) =>
          pista.stop()
      );

    streamOrigen
      ?.getTracks()
      .forEach(
        (pista) =>
          pista.stop()
      );

    URL.revokeObjectURL(
      url
    );
  }
}

/* ------------------------------------------------------------------ */
/* Entrada única                                                      */
/* ------------------------------------------------------------------ */

export async function procesarArchivoEvidencia(
  archivo: File,
  opciones: OpcionesCompresion = {}
): Promise<ArchivoProcesado> {
  if (
    archivo.type.startsWith(
      'image/'
    )
  ) {
    return comprimirImagen(
      archivo,
      opciones
    );
  }

  if (
    archivo.type.startsWith(
      'video/'
    )
  ) {
    return comprimirVideo(
      archivo,
      opciones
    );
  }

  if (archivo.type === 'application/pdf') {
    return validarPdf(archivo);
  }

  throw new ErrorCompresion(
    'FORMATO_NO_ADMITIDO',
    'Solo se admiten imágenes, videos o documentos PDF como Evidencias.'
  );
}

/**
 * Un PDF (actas firmadas, estatutos, comprobantes) viaja tal cual: no hay
 * compresion util en el dispositivo. Se valida el limite de 10 MB y que el
 * contenido sea de verdad un PDF, no solo su tipo declarado (HU18, RF46).
 */
async function validarPdf(archivo: File): Promise<ArchivoProcesado> {
  if (archivo.size === 0) {
    throw new ErrorCompresion('ARCHIVO_VACIO', 'El archivo está vacío.');
  }
  if (archivo.size > LIMITES_ARCHIVO.DOCUMENTO_LEGAL_MAX_BYTES) {
    throw new ErrorCompresion('ARCHIVO_DEMASIADO_GRANDE', 'El PDF supera el máximo de 10 MB.');
  }

  const cabecera = new TextDecoder().decode(await archivo.slice(0, 5).arrayBuffer());
  if (cabecera !== '%PDF-') {
    throw new ErrorCompresion('FORMATO_NO_ADMITIDO', 'El archivo no es un PDF válido.');
  }

  return {
    archivo,
    tipo: 'pdf',
    nombreOriginal: archivo.name,
    mimeOriginal: archivo.type,
    tamanoOriginal: archivo.size,
    mimeFinal: 'application/pdf',
    tamanoFinal: archivo.size,
  };
}