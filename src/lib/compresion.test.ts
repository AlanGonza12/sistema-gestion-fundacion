import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LIMITES_ARCHIVO } from '@/lib/constants';

import {
  comprimirImagen,
  comprimirVideo,
  ErrorCompresion,
  procesarArchivoEvidencia,
  type ProgresoCompresion,
} from './compresion';

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function archivo(
  nombre: string,
  tipo: string,
  tamano: number
): File {
  return new File(
    [
      new Uint8Array(
        tamano
      ),
    ],
    nombre,
    {
      type: tipo,
    }
  );
}

type CanvasFalso = {
  width: number;
  height: number;

  getContext: ReturnType<typeof vi.fn>;
  toBlob: ReturnType<typeof vi.fn>;
};

function prepararNavegadorImagen(
  opciones: {
    ancho?: number;
    alto?: number;
    tamanoSalida?: number;
    tipoSalida?: string;
  } = {}
) {
  const {
    ancho = 4000,
    alto = 1000,
    tamanoSalida = 500 * 1024,
    tipoSalida = 'image/webp',
  } = opciones;

  const cerrarBitmap =
    vi.fn();

  const bitmap = {
    width: ancho,
    height: alto,
    close: cerrarBitmap,
  };

  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(
      async () =>
        bitmap
    )
  );

  const contexto = {
    fillStyle: '',
    fillRect:
      vi.fn(),
    drawImage:
      vi.fn(),
  };

  const canvas: CanvasFalso = {
    width: 0,
    height: 0,

    getContext:
      vi.fn(
        () =>
          contexto
      ),

    toBlob:
      vi.fn(
        (
          callback:
            (
              blob:
                Blob | null
            ) => void,
          tipo?: string
        ) => {
          callback(
            new Blob(
              [
                new Uint8Array(
                  tamanoSalida
                ),
              ],
              {
                type:
                  tipoSalida ||
                  tipo ||
                  '',
              }
            )
          );
        }
      ),
  };

  vi.stubGlobal(
    'document',
    {
      createElement:
        vi.fn(
          (
            etiqueta:
              string
          ) => {
            if (
              etiqueta !==
              'canvas'
            ) {
              throw new Error(
                `Elemento inesperado: ${etiqueta}`
              );
            }

            return canvas;
          }
        ),
    }
  );

  return {
    bitmap,
    cerrarBitmap,
    canvas,
    contexto,
  };
}

/* ------------------------------------------------------------------ */
/* Limpieza                                                           */
/* ------------------------------------------------------------------ */

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/* ------------------------------------------------------------------ */
/* Imagen                                                             */
/* ------------------------------------------------------------------ */

describe(
  'compresión de imágenes S3-T08',
  () => {
    it(
      'convierte una imagen a WebP, limita el lado mayor a 2000 px y deja la salida bajo 600 KB',
      async () => {
        prepararNavegadorImagen({
          ancho: 4000,
          alto: 1000,
          tamanoSalida:
            500 * 1024,
        });

        const entrada =
          archivo(
            'foto-camara.jpg',
            'image/jpeg',
            2 * 1024 * 1024
          );

        const progresos:
          ProgresoCompresion[] = [];

        const resultado =
          await comprimirImagen(
            entrada,
            {
              onProgress:
                (progreso) =>
                  progresos.push(
                    progreso
                  ),
            }
          );

        expect(
          resultado.tipo
        ).toBe(
          'imagen'
        );

        expect(
          resultado.archivo.name
        ).toBe(
          'foto-camara.webp'
        );

        expect(
          resultado.archivo.type
        ).toBe(
          'image/webp'
        );

        expect(
          resultado.mimeFinal
        ).toBe(
          'image/webp'
        );

        /*
         * 4000 × 1000 debe quedar en 2000 × 500,
         * conservando proporción.
         */
        expect(
          resultado.ancho
        ).toBe(
          2000
        );

        expect(
          resultado.alto
        ).toBe(
          500
        );

        expect(
          Math.max(
            resultado.ancho ?? 0,
            resultado.alto ?? 0
          )
        ).toBeLessThanOrEqual(
          LIMITES_ARCHIVO
            .IMAGEN_MAX_LADO_PX
        );

        expect(
          resultado.tamanoFinal
        ).toBeLessThan(
          LIMITES_ARCHIVO
            .IMAGEN_OBJETIVO_BYTES
        );

        expect(
          progresos.at(-1)
        ).toEqual({
          etapa:
            'finalizando',
          porcentaje: 100,
        });
      }
    );

    it(
      'conserva la proporción cuando la imagen ya está bajo 2000 px',
      async () => {
        prepararNavegadorImagen({
          ancho: 1200,
          alto: 800,
          tamanoSalida:
            200 * 1024,
        });

        const resultado =
          await comprimirImagen(
            archivo(
              'imagen.png',
              'image/png',
              800 * 1024
            )
          );

        expect(
          resultado.ancho
        ).toBe(
          1200
        );

        expect(
          resultado.alto
        ).toBe(
          800
        );

        expect(
          resultado.archivo.type
        ).toBe(
          'image/webp'
        );
      }
    );

    it(
      'rechaza una imagen que supera 10 MB',
      async () => {
        const entrada =
          archivo(
            'gigante.jpg',
            'image/jpeg',
            LIMITES_ARCHIVO
              .IMAGEN_MAX_BYTES +
              1
          );

        await expect(
          comprimirImagen(
            entrada
          )
        ).rejects.toMatchObject({
          codigo:
            'ARCHIVO_DEMASIADO_GRANDE',
        });
      }
    );

    it(
      'acepta una imagen de exactamente 10 MB antes de procesarla',
      async () => {
        prepararNavegadorImagen({
          ancho: 1000,
          alto: 1000,
          tamanoSalida:
            400 * 1024,
        });

        const entrada =
          archivo(
            'limite.jpg',
            'image/jpeg',
            LIMITES_ARCHIVO
              .IMAGEN_MAX_BYTES
          );

        const resultado =
          await comprimirImagen(
            entrada
          );

        expect(
          resultado.mimeFinal
        ).toBe(
          'image/webp'
        );
      }
    );

    it(
      'rechaza un archivo vacío',
      async () => {
        await expect(
          comprimirImagen(
            archivo(
              'vacia.jpg',
              'image/jpeg',
              0
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'ARCHIVO_VACIO',
        });
      }
    );

    it(
      'rechaza un archivo que no es imagen',
      async () => {
        await expect(
          comprimirImagen(
            archivo(
              'documento.pdf',
              'application/pdf',
              1024
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'FORMATO_NO_ADMITIDO',
        });
      }
    );

    it(
      'informa cuando el navegador no puede generar WebP',
      async () => {
        prepararNavegadorImagen({
          ancho: 800,
          alto: 600,

          /*
           * Simula un navegador cuyo canvas ignora WebP
           * y devuelve otro formato.
           */
          tipoSalida:
            'image/png',

          tamanoSalida:
            100 * 1024,
        });

        await expect(
          comprimirImagen(
            archivo(
              'foto.jpg',
              'image/jpeg',
              500 * 1024
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'FORMATO_NO_SOPORTADO',
        });
      }
    );

    it(
      'libera el bitmap luego de procesar la imagen',
      async () => {
        const {
          cerrarBitmap,
        } =
          prepararNavegadorImagen({
            ancho: 1000,
            alto: 700,
            tamanoSalida:
              100 * 1024,
          });

        await comprimirImagen(
          archivo(
            'foto.jpg',
            'image/jpeg',
            500 * 1024
          )
        );

        expect(
          cerrarBitmap
        ).toHaveBeenCalledOnce();
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Cancelación                                                        */
/* ------------------------------------------------------------------ */

describe(
  'cancelación del procesamiento',
  () => {
    it(
      'cancela antes de comenzar sin producir salida',
      async () => {
        const controlador =
          new AbortController();

        controlador.abort();

        await expect(
          comprimirImagen(
            archivo(
              'foto.jpg',
              'image/jpeg',
              1000
            ),
            {
              signal:
                controlador.signal,
            }
          )
        ).rejects.toMatchObject({
          codigo:
            'CANCELADO',
        });
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Video                                                              */
/* ------------------------------------------------------------------ */

describe(
  'compresión de video S3-T08',
  () => {
    it(
      'rechaza videos vacíos con ARCHIVO_VACIO',
      async () => {
        await expect(
          comprimirVideo(
            archivo('vacio.mp4', 'video/mp4', 0)
          )
        ).rejects.toMatchObject({
          codigo: 'ARCHIVO_VACIO',
        });
      }
    );

    it(
      'cancela la compresión de video si la señal de aborto ya fue activada',
      async () => {
        const controlador = new AbortController();
        controlador.abort();
        await expect(
          comprimirVideo(
            archivo('video.mp4', 'video/mp4', 1024),
            { signal: controlador.signal }
          )
        ).rejects.toMatchObject({
          codigo: 'CANCELADO',
        });
      }
    );

    it(
      'rechaza videos superiores a 50 MB',
      async () => {
        await expect(
          comprimirVideo(
            archivo(
              'video.mp4',
              'video/mp4',
              LIMITES_ARCHIVO
                .VIDEO_MAX_BYTES +
                1
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'ARCHIVO_DEMASIADO_GRANDE',
        });
      }
    );

    it(
      'muestra un error explícito cuando el dispositivo no puede procesar video',
      async () => {
        /*
         * Vitest usa entorno Node. No existe document ni MediaRecorder,
         * por lo que representa un dispositivo/navegador incompatible.
         */
        await expect(
          comprimirVideo(
            archivo(
              'video.mp4',
              'video/mp4',
              1024
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'DISPOSITIVO_INCOMPATIBLE',
        });
      }
    );

    it(
      'rechaza como video un archivo de otro tipo',
      async () => {
        await expect(
          comprimirVideo(
            archivo(
              'imagen.jpg',
              'image/jpeg',
              1024
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'FORMATO_NO_ADMITIDO',
        });
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Entrada unificada                                                  */
/* ------------------------------------------------------------------ */

describe(
  'procesarArchivoEvidencia',
  () => {
    it(
      'envía las imágenes al procesador de imagen',
      async () => {
        prepararNavegadorImagen({
          ancho: 900,
          alto: 600,
          tamanoSalida:
            120 * 1024,
        });

        const resultado =
          await procesarArchivoEvidencia(
            archivo(
              'foto.jpeg',
              'image/jpeg',
              400 * 1024
            )
          );

        expect(
          resultado.tipo
        ).toBe(
          'imagen'
        );

        expect(
          resultado.mimeFinal
        ).toBe(
          'image/webp'
        );
      }
    );

    it(
      'rechaza tipos que no son imagen ni video',
      async () => {
        await expect(
          procesarArchivoEvidencia(
            archivo(
              'archivo.pdf',
              'application/pdf',
              1024
            )
          )
        ).rejects.toBeInstanceOf(
          ErrorCompresion
        );

        await expect(
          procesarArchivoEvidencia(
            archivo(
              'archivo.pdf',
              'application/pdf',
              1024
            )
          )
        ).rejects.toMatchObject({
          codigo:
            'FORMATO_NO_ADMITIDO',
        });
      }
    );
  }
);
describe('procesarArchivoEvidencia · PDF (HU18, RF46)', () => {
  const pdf = (contenido: string, nombre = 'acta.pdf') =>
    new File([contenido], nombre, { type: 'application/pdf' });

  it('deja pasar un PDF tal cual, sin comprimirlo', async () => {
    const original = pdf('%PDF-1.4\ncontenido');
    const resultado = await procesarArchivoEvidencia(original);
    expect(resultado.tipo).toBe('pdf');
    expect(resultado.archivo).toBe(original);
    expect(resultado.mimeFinal).toBe('application/pdf');
    expect(resultado.tamanoFinal).toBe(original.size);
  });

  it('rechaza un PDF vacío con ARCHIVO_VACIO', async () => {
    const vacio = new File([], 'vacio.pdf', { type: 'application/pdf' });
    await expect(procesarArchivoEvidencia(vacio)).rejects.toMatchObject({
      codigo: 'ARCHIVO_VACIO',
    });
  });

  it('rechaza un archivo que dice ser PDF pero no lo es', async () => {
    await expect(procesarArchivoEvidencia(pdf('MZ ejecutable', 'acta.pdf'))).rejects.toMatchObject({
      codigo: 'FORMATO_NO_ADMITIDO',
    });
  });

  it('rechaza un PDF de más de 10 MB', async () => {
    const grande = new File([new Uint8Array(LIMITES_ARCHIVO.DOCUMENTO_LEGAL_MAX_BYTES + 1)], 'grande.pdf', {
      type: 'application/pdf',
    });
    await expect(procesarArchivoEvidencia(grande)).rejects.toMatchObject({ codigo: 'ARCHIVO_DEMASIADO_GRANDE' });
  });

  it('sigue rechazando otros tipos', async () => {
    const zip = new File(['PK'], 'datos.zip', { type: 'application/zip' });
    await expect(procesarArchivoEvidencia(zip)).rejects.toBeInstanceOf(ErrorCompresion);
  });
});
