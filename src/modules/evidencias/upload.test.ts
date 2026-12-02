import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

vi.mock(
  '@/lib/compresion',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@/lib/compresion')
      >();

    return {
      ...actual,
      procesarArchivoEvidencia:
        vi.fn(),
    };
  }
);

vi.mock(
  './verificacion',
  () => ({
    verificarIntegridad:
      vi.fn(),
  })
);

import {
  procesarArchivoEvidencia,
  type ArchivoProcesado,
} from '@/lib/compresion';

import {
  verificarIntegridad,
} from './verificacion';

import {
  crearSesionCargaEvidencia,
  ErrorCargaEvidencia,
  type ProgresoCargaEvidencia,
} from './upload';

type Client =
  SupabaseClient<Database>;

const UUID =
  '123e4567-e89b-42d3-a456-426614174000';

const RUTA =
  `cl/org/evidencias/${UUID}.webp`;

const SIGNED_URL =
  'http://storage.local/signed-upload';

const procesarMock =
  vi.mocked(
    procesarArchivoEvidencia
  );

const verificarMock =
  vi.mocked(
    verificarIntegridad
  );

const supabase =
  {} as Client;

/* ------------------------------------------------------------------ */
/* Archivo procesado                                                  */
/* ------------------------------------------------------------------ */

function crearArchivoProcesado():
  ArchivoProcesado {
  const archivo =
    new File(
      [
        new Uint8Array(
          400 * 1024
        ),
      ],
      'foto.webp',
      {
        type:
          'image/webp',
      }
    );

  return {
    archivo,

    tipo:
      'imagen',

    nombreOriginal:
      'foto.jpg',

    mimeOriginal:
      'image/jpeg',

    tamanoOriginal:
      2 * 1024 * 1024,

    mimeFinal:
      'image/webp',

    tamanoFinal:
      archivo.size,

    ancho:
      1600,

    alto:
      900,
  };
}

/* ------------------------------------------------------------------ */
/* XMLHttpRequest falso                                               */
/* ------------------------------------------------------------------ */

type EscenarioXhr =
  | {
      tipo: 'exito';
      status?: number;
      loaded?: number;
      total?: number;
    }
  | {
      tipo: 'red';
    }
  | {
      tipo: 'http';
      status: number;
      responseText?: string;
    }
  | {
      tipo: 'pendiente';
    };

const escenariosXhr:
  EscenarioXhr[] = [];

const instanciasXhr:
  XhrFalso[] = [];

class XhrFalso {
  static readonly DONE = 4;

  readyState = 0;
  status = 0;
  responseText = '';

  method = '';
  url = '';

  abortado = false;

  body:
    Document |
    XMLHttpRequestBodyInit |
    null = null;

  upload = {
    onprogress:
      null as
        | ((
            evento:
              ProgressEvent
          ) => void)
        | null,
  };

  onerror:
    (() => void) |
    null = null;

  onabort:
    (() => void) |
    null = null;

  onload:
    (() => void) |
    null = null;

  constructor() {
    instanciasXhr.push(
      this
    );
  }

  open(
    method: string,
    url: string
  ) {
    this.method =
      method;

    this.url =
      url;

    this.readyState =
      1;
  }

  setRequestHeader(
    _nombre: string,
    _valor: string
  ) {
    // No es necesario para estas pruebas.
  }

  send(
    body?:
      Document |
      XMLHttpRequestBodyInit |
      null
  ) {
    this.body =
      body ?? null;

    const escenario =
      escenariosXhr.shift();

    if (!escenario) {
      throw new Error(
        'Falta escenario XHR para la prueba.'
      );
    }

    if (
      escenario.tipo ===
      'pendiente'
    ) {
      return;
    }

    queueMicrotask(
      () => {
        if (
          escenario.tipo ===
          'red'
        ) {
          this.onerror?.();
          return;
        }

        if (
          escenario.tipo ===
          'http'
        ) {
          this.status =
            escenario.status;

          this.responseText =
            escenario.responseText ??
            '';

          this.readyState =
            XhrFalso.DONE;

          this.onload?.();

          return;
        }

        const total =
          escenario.total ??
          400 * 1024;

        const loaded =
          escenario.loaded ??
          total;

        this.upload
          .onprogress?.(
            {
              lengthComputable:
                true,

              loaded,

              total,
            } as ProgressEvent
          );

        this.status =
          escenario.status ??
          200;

        this.readyState =
          XhrFalso.DONE;

        this.onload?.();
      }
    );
  }

  abort() {
    this.abortado =
      true;

    this.readyState =
      XhrFalso.DONE;

    queueMicrotask(
      () =>
        this.onabort?.()
    );
  }
}

/* ------------------------------------------------------------------ */
/* Fetch falso                                                        */
/* ------------------------------------------------------------------ */

type PeticionRegistrada = {
  operacion?: string;
  body:
    Record<string, unknown>;
};

const peticiones:
  PeticionRegistrada[] = [];

let contadorFirmas =
  0;

let fallarLimpieza =
  false;

function respuestaJson(
  valor: unknown,
  status = 200
) {
  return new Response(
    JSON.stringify(
      valor
    ),
    {
      status,

      headers: {
        'Content-Type':
          'application/json',
      },
    }
  );
}

const fetchFalso =
  vi.fn(
    async (
      _input:
        string |
        URL |
        Request,
      init?:
        RequestInit
    ) => {
      const body =
        typeof init?.body ===
        'string'
          ? JSON.parse(
              init.body
            ) as Record<
              string,
              unknown
            >
          : {};

      peticiones.push({
        operacion:
          typeof body.operacion ===
          'string'
            ? body.operacion
            : undefined,

        body,
      });

      if (
        body.operacion ===
        'subida'
      ) {
        contadorFirmas +=
          1;

        return respuestaJson({
          ruta:
            RUTA,

          signedUrl:
            SIGNED_URL,

          token:
            `token-${contadorFirmas}`,
        });
      }

      if (
        body.operacion ===
        'limpiar'
      ) {
        if (
          fallarLimpieza
        ) {
          return respuestaJson(
            {
              error:
                'No se pudo limpiar',
            },
            500
          );
        }

        return respuestaJson({
          ok: true,
        });
      }

      return respuestaJson(
        {
          error:
            'Operación inesperada',
        },
        400
      );
    }
  );

/* ------------------------------------------------------------------ */
/* Utilidades                                                         */
/* ------------------------------------------------------------------ */

function entrada() {
  return {
    origenTipo:
      'plan' as const,

    origenId:
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',

    archivo:
      new File(
        [
          new Uint8Array(
            1024
          ),
        ],
        'foto.jpg',
        {
          type:
            'image/jpeg',
        }
      ),
  };
}

/* ------------------------------------------------------------------ */
/* Setup                                                              */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  escenariosXhr.length =
    0;

  instanciasXhr.length =
    0;

  peticiones.length =
    0;

  contadorFirmas =
    0;

  fallarLimpieza =
    false;

  vi.stubGlobal(
    'fetch',
    fetchFalso
  );

  vi.stubGlobal(
    'XMLHttpRequest',
    XhrFalso
  );

  vi.stubGlobal(
    'crypto',
    {
      randomUUID:
        vi.fn(
          () => UUID
        ),
    }
  );

  procesarMock
    .mockImplementation(
      async (
        _archivo,
        opciones
      ) => {
        opciones
          ?.onProgress?.({
            etapa:
              'validando',

            porcentaje:
              10,
          });

        opciones
          ?.onProgress?.({
            etapa:
              'finalizando',

            porcentaje:
              100,
          });

        return crearArchivoProcesado();
      }
    );

  verificarMock
    .mockResolvedValue(
      true
    );
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

/* ------------------------------------------------------------------ */
/* Éxito                                                              */
/* ------------------------------------------------------------------ */

describe(
  'carga móvil de Evidencias',
  () => {
    it(
      'procesa, firma, sube, verifica y confirma solamente un objeto íntegro',
      async () => {
        escenariosXhr.push({
          tipo:
            'exito',
        });

        const progresos:
          ProgresoCargaEvidencia[] =
            [];

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada(),
            {
              onProgress:
                (progreso) =>
                  progresos.push(
                    progreso
                  ),
            }
          );

        const resultado =
          await sesion.subir();

        expect(
          procesarMock
        ).toHaveBeenCalledTimes(
          1
        );

        expect(
          verificarMock
        ).toHaveBeenCalledTimes(
          1
        );

        expect(
          verificarMock
        ).toHaveBeenCalledWith(
          supabase,
          RUTA,
          resultado.archivo.size
        );

        expect(
          resultado.uuid
        ).toBe(
          UUID
        );

        expect(
          resultado.ruta
        ).toBe(
          RUTA
        );

        expect(
          resultado.integridadVerificada
        ).toBe(
          true
        );

        expect(
          resultado.intentos
        ).toBe(
          1
        );

        expect(
          progresos.at(-1)
        ).toMatchObject({
          etapa:
            'completado',

          porcentaje:
            100,
        });

        expect(
          peticiones.filter(
            (peticion) =>
              peticion.operacion ===
              'subida'
          )
        ).toHaveLength(
          1
        );

        expect(
          peticiones.filter(
            (peticion) =>
              peticion.operacion ===
              'limpiar'
          )
        ).toHaveLength(
          0
        );
      }
    );

    it(
      'publica progreso real de bytes durante la subida',
      async () => {
        escenariosXhr.push({
          tipo:
            'exito',

          loaded:
            200 * 1024,

          total:
            400 * 1024,
        });

        const progresos:
          ProgresoCargaEvidencia[] =
            [];

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada(),
            {
              onProgress:
                (progreso) =>
                  progresos.push(
                    progreso
                  ),
            }
          );

        await sesion.subir();

        expect(
          progresos
            .some(
              (progreso) =>
                progreso.etapa ===
                  'subiendo' &&
                progreso.bytesCargados ===
                  200 *
                    1024 &&
                progreso.bytesTotales ===
                  400 *
                    1024
            )
        ).toBe(
          true
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Corte de red + reintento                                           */
/* ------------------------------------------------------------------ */

describe(
  'recuperación ante cortes de red',
  () => {
    it(
      'limpia el intento incompleto y permite reintentar sin volver a comprimir',
      async () => {
        escenariosXhr.push(
          {
            tipo:
              'red',
          },
          {
            tipo:
              'exito',
          }
        );

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        await expect(
          sesion.subir()
        ).rejects.toMatchObject({
          codigo:
            'RED_INTERRUMPIDA',

          reintentable:
            true,
        });

        /*
         * La ruta del primer intento debe haberse limpiado.
         */
        expect(
          peticiones.filter(
            (peticion) =>
              peticion.operacion ===
              'limpiar'
          )
        ).toHaveLength(
          1
        );

        /*
         * El File procesado queda en memoria para no repetir
         * una conversión costosa en teléfono.
         */
        expect(
          sesion
            .obtenerArchivoProcesado()
        ).not.toBeNull();

        const resultado =
          await sesion.reintentar();

        expect(
          resultado.integridadVerificada
        ).toBe(
          true
        );

        expect(
          resultado.intentos
        ).toBe(
          2
        );

        /*
         * La compresión ocurre UNA sola vez.
         */
        expect(
          procesarMock
        ).toHaveBeenCalledTimes(
          1
        );

        /*
         * Se solicitaron dos firmas, pero ambas usan
         * el mismo UUID.
         */
        const firmas =
          peticiones.filter(
            (peticion) =>
              peticion.operacion ===
              'subida'
          );

        expect(
          firmas
        ).toHaveLength(
          2
        );

        expect(
          firmas[0]?.body.uuid
        ).toBe(
          UUID
        );

        expect(
          firmas[1]?.body.uuid
        ).toBe(
          UUID
        );

        expect(
          verificarMock
        ).toHaveBeenCalledTimes(
          1
        );
      }
    );

    it(
      'un rechazo HTTP de Storage limpia el intento y puede marcarse como reintentable',
      async () => {
        escenariosXhr.push({
          tipo:
            'http',

          status:
            503,

          responseText:
            'Servicio temporalmente no disponible',
        });

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        await expect(
          sesion.subir()
        ).rejects.toMatchObject({
          codigo:
            'SUBIDA_FALLIDA',

          reintentable:
            true,
        });

        expect(
          peticiones.some(
            (peticion) =>
              peticion.operacion ===
              'limpiar'
          )
        ).toBe(
          true
        );

        expect(
          verificarMock
        ).not.toHaveBeenCalled();
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Integridad                                                         */
/* ------------------------------------------------------------------ */

describe(
  'confirmación de integridad',
  () => {
    it(
      'no confirma un objeto truncado y solicita su limpieza',
      async () => {
        escenariosXhr.push({
          tipo:
            'exito',
        });

        verificarMock
          .mockRejectedValueOnce(
            new Error(
              'Objeto incompleto (tamaño no coincide)'
            )
          );

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        await expect(
          sesion.subir()
        ).rejects.toMatchObject({
          codigo:
            'INTEGRIDAD_FALLIDA',

          reintentable:
            true,
        });

        expect(
          peticiones.some(
            (peticion) =>
              peticion.operacion ===
              'limpiar'
          )
        ).toBe(
          true
        );
      }
    );

    it(
      'no entrega un resultado completado antes de verificar Storage',
      async () => {
        escenariosXhr.push({
          tipo:
            'exito',
        });

        let resolverVerificacion:
          (() => void) |
          undefined;

        verificarMock
          .mockImplementationOnce(
            () =>
              new Promise<boolean>(
                (resolve) => {
                  resolverVerificacion =
                    () =>
                      resolve(
                        true
                      );
                }
              )
          );

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        let completado =
          false;

        const promesa =
          sesion
            .subir()
            .then(
              () => {
                completado =
                  true;
              }
            );

        await vi.waitFor(
            () => {
                expect(
                    verificarMock
                ).toHaveBeenCalledOnce();
            }
        );

        expect(
            completado
        ).toBe(
            false
        );

        expect(
            resolverVerificacion
        ).toBeTypeOf(
            'function'
        );

         resolverVerificacion?.();

        await promesa;

        expect(
          completado
        ).toBe(
          true
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Cancelación                                                        */
/* ------------------------------------------------------------------ */

describe(
  'cancelación',
  () => {
    it(
      'aborta la transferencia activa y limpia la ruta incompleta',
      async () => {
        escenariosXhr.push({
          tipo:
            'pendiente',
        });

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        const promesa =
          sesion.subir();

        await vi.waitFor(
            () => {
                expect(
                    instanciasXhr
                ).toHaveLength(
                    1
                );
            }
        );

        sesion.cancelar();

        await expect(
          promesa
        ).rejects.toMatchObject({
          codigo:
            'CANCELADO',
        });

        expect(
          instanciasXhr[0]
            ?.abortado
        ).toBe(
          true
        );

        expect(
          peticiones.some(
            (peticion) =>
              peticion.operacion ===
              'limpiar'
          )
        ).toBe(
          true
        );
      }
    );

    it(
      'una sesión cancelada no permite iniciar una nueva carga',
      async () => {
        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        sesion.cancelar();

        await expect(
          sesion.subir()
        ).rejects.toMatchObject({
          codigo:
            'CANCELADO',
        });

        expect(
          procesarMock
        ).not.toHaveBeenCalled();
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Idempotencia local                                                 */
/* ------------------------------------------------------------------ */

describe(
  'protección contra duplicados',
  () => {
    it(
      'dos llamadas simultáneas a subir reutilizan la misma promesa',
      async () => {
        escenariosXhr.push({
          tipo:
            'exito',
        });

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        const primera =
          sesion.subir();

        const segunda =
          sesion.subir();

        expect(
          segunda
        ).toBe(
          primera
        );

        const [
          resultadoA,
          resultadoB,
        ] =
          await Promise.all([
            primera,
            segunda,
          ]);

        expect(
          resultadoA.uuid
        ).toBe(
          resultadoB.uuid
        );

        expect(
          procesarMock
        ).toHaveBeenCalledTimes(
          1
        );

        expect(
          peticiones.filter(
            (peticion) =>
              peticion.operacion ===
              'subida'
          )
        ).toHaveLength(
          1
        );

        expect(
          instanciasXhr
        ).toHaveLength(
          1
        );
      }
    );

    it(
      'una carga completada no puede enviarse una segunda vez',
      async () => {
        escenariosXhr.push({
          tipo:
            'exito',
        });

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        await sesion.subir();

        await expect(
          sesion.subir()
        ).rejects.toMatchObject({
          codigo:
            'ESTADO_INVALIDO',
        });

        expect(
          procesarMock
        ).toHaveBeenCalledTimes(
          1
        );

        expect(
          instanciasXhr
        ).toHaveLength(
          1
        );
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Limpieza fallida                                                   */
/* ------------------------------------------------------------------ */

describe(
  'limpieza de intentos incompletos',
  () => {
    it(
      'informa si el objeto parcial no pudo limpiarse',
      async () => {
        escenariosXhr.push({
          tipo:
            'red',
        });

        fallarLimpieza =
          true;

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        await expect(
          sesion.subir()
        ).rejects.toMatchObject({
          codigo:
            'RED_INTERRUMPIDA',

          limpiezaPendiente:
            true,
        });
      }
    );
  }
);

/* ------------------------------------------------------------------ */
/* Errores de procesamiento                                           */
/* ------------------------------------------------------------------ */

describe(
  'errores previos al upload',
  () => {
    it(
      'no solicita firma si falla la compresión',
      async () => {
        procesarMock
          .mockRejectedValueOnce(
            new Error(
              'Conversión imposible'
            )
          );

        const sesion =
          crearSesionCargaEvidencia(
            supabase,
            entrada()
          );

        await expect(
          sesion.subir()
        ).rejects.toBeInstanceOf(
          ErrorCargaEvidencia
        );

        expect(
          peticiones
        ).toHaveLength(
          0
        );

        expect(
          instanciasXhr
        ).toHaveLength(
          0
        );

        expect(
          verificarMock
        ).not.toHaveBeenCalled();
      }
    );
  }
);
describe('identificador de la carga fuera de contexto seguro', () => {
  it('sin crypto.randomUUID (http en la red local) igual crea la sesion de carga', async () => {
    const { webcrypto } = await import('node:crypto');
    // Asi expone crypto un navegador fuera de HTTPS: sin randomUUID, con getRandomValues.
    vi.stubGlobal('crypto', { getRandomValues: (arreglo: Uint8Array<ArrayBuffer>) => webcrypto.getRandomValues(arreglo) });
    try {
      expect(() =>
        crearSesionCargaEvidencia(supabase, { origenTipo: 'accion', origenId: 'a1', archivo: new File(['x'], 'f.pdf') }),
      ).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
