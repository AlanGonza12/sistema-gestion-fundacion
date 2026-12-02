import React, { useMemo, useState } from 'react';
import { actions } from 'astro:actions';

import { supabaseBrowser } from '@/lib/supabase/client';

import {
  ESTADOS_DOCUMENTO,
  PERSONALIDAD_JURIDICA,
} from '@/lib/constants';

import {
  archivoLegalSchema,
  TIPOS_DOCUMENTO_LEGAL,
} from '@/modules/legal/schemas';

import type {
  DocumentoLegal,
  ExpedienteLegal,
} from '@/modules/legal/queries';

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

type TipoDocumentoLegal =
  (typeof TIPOS_DOCUMENTO_LEGAL)[keyof typeof TIPOS_DOCUMENTO_LEGAL];

interface Props {
  organizacionId: string;

  expediente: ExpedienteLegal | null;

  documentos: DocumentoLegal[];

  /**
   * La página resuelve este permiso desde el servidor.
   *
   * Si false:
   * - puede visualizar;
   * - puede descargar;
   * - no puede guardar, cambiar estados ni subir archivos.
   */
  puedeEditar: boolean;
}

interface ConfiguracionDocumento {
  tipo: TipoDocumentoLegal;
  titulo: string;
  descripcion: string;
}

/* ------------------------------------------------------------------ */
/* Configuración visual                                                */
/* ------------------------------------------------------------------ */

const DOCUMENTOS: ConfiguracionDocumento[] = [
  {
    tipo: TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE,
    titulo: 'Identidad del representante legal',
    descripcion:
      'Documento de identidad, Cédula o DNI del representante legal.',
  },
  {
    tipo: TIPOS_DOCUMENTO_LEGAL.IDENTIFICACION_LEGAL,
    titulo: 'Identificación legal de la Organización',
    descripcion:
      'RUT, número de registro u otro documento equivalente según el país.',
  },
  {
    tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
    titulo: 'Estatutos de la Organización',
    descripcion:
      'Estatutos formales vigentes de la Organización.',
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function mensajeError(error: unknown, respaldo: string): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }

  return respaldo;
}

function etiquetaEstado(estado?: string): string {
  switch (estado) {
    case ESTADOS_DOCUMENTO.CARGADO:
      return 'Cargado';

    case ESTADOS_DOCUMENTO.NO_APLICA:
      return 'No aplica';

    default:
      return 'Pendiente';
  }
}

function claseEstado(estado?: string): string {
  switch (estado) {
    case ESTADOS_DOCUMENTO.CARGADO:
      return 'border-green-200 bg-green-50 text-green-800';

    case ESTADOS_DOCUMENTO.NO_APLICA:
      return 'border-slate-300 bg-slate-100 text-slate-700';

    default:
      return 'border-amber-200 bg-amber-50 text-amber-800';
  }
}

/* ------------------------------------------------------------------ */
/* Componente                                                          */
/* ------------------------------------------------------------------ */

export default function FormularioExpedienteLegal({
  organizacionId,
  expediente,
  documentos,
  puedeEditar,
}: Props) {
  const [personalidadJuridica, setPersonalidadJuridica] =
    useState<string>(
      expediente?.personalidad_juridica ?? ''
    );

  const [tipoPersonalidad, setTipoPersonalidad] =
    useState(
      expediente?.tipo_personalidad ?? ''
    );

  const [numeroRegistro, setNumeroRegistro] =
    useState(
      expediente?.numero_registro ?? ''
    );

  const [fechaConstitucion, setFechaConstitucion] =
    useState(
      expediente?.fecha_constitucion ?? ''
    );

  const [vigenciaDirectiva, setVigenciaDirectiva] =
    useState(
      expediente?.vigencia_directiva ?? ''
    );

  const [expedienteCreado, setExpedienteCreado] =
    useState(Boolean(expediente));

  const [documentosActuales, setDocumentosActuales] =
    useState<DocumentoLegal[]>(documentos);

  const [archivos, setArchivos] = useState<
    Partial<Record<TipoDocumentoLegal, File>>
  >({});

  const [erroresDocumento, setErroresDocumento] =
    useState<
      Partial<Record<TipoDocumentoLegal, string>>
    >({});

  const [guardando, setGuardando] = useState(false);

  const [subiendo, setSubiendo] = useState<
    TipoDocumentoLegal | null
  >(null);

  const [cambiandoEstado, setCambiandoEstado] =
    useState<TipoDocumentoLegal | null>(null);

  const [descargando, setDescargando] =
    useState<string | null>(null);

  const [errorGeneral, setErrorGeneral] =
    useState<string | null>(null);

  const [mensajeExito, setMensajeExito] =
    useState<string | null>(null);

  /* ---------------------------------------------------------------- */
  /* Documentos                                                       */
  /* ---------------------------------------------------------------- */

  const documentosPorTipo = useMemo(() => {
    const mapa = new Map<
      TipoDocumentoLegal,
      DocumentoLegal
    >();

    for (const documento of documentosActuales) {
      mapa.set(
        documento.tipo as TipoDocumentoLegal,
        documento
      );
    }

    return mapa;
  }, [documentosActuales]);

  function reemplazarDocumento(
    documento: DocumentoLegal
  ) {
    setDocumentosActuales((actuales) => {
      const existe = actuales.some(
        (item) => item.id === documento.id
      );

      if (existe) {
        return actuales.map((item) =>
          item.id === documento.id
            ? documento
            : item
        );
      }

      return [...actuales, documento];
    });
  }

  /* ---------------------------------------------------------------- */
  /* Guardar expediente                                               */
  /* ---------------------------------------------------------------- */

  async function guardarExpediente(
    event: React.SubmitEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setErrorGeneral(null);
    setMensajeExito(null);
    setGuardando(true);

    try {
      const { data, error } =
        await actions.legal.guardar({
          organizacionId,
          personalidadJuridica:
            personalidadJuridica as
              | 'si'
              | 'no'
              | 'en_proceso',

          tipoPersonalidad:
            tipoPersonalidad || undefined,

          numeroRegistro:
            numeroRegistro || undefined,

          fechaConstitucion:
            fechaConstitucion || undefined,

          vigenciaDirectiva:
            vigenciaDirectiva || undefined,
        });

      if (error) {
        throw error;
      }

      if (!data?.ok) {
        throw new Error(
          'No se pudo guardar el expediente legal.'
        );
      }

      setExpedienteCreado(true);

      setMensajeExito(
        'Expediente legal guardado correctamente.'
      );
    } catch (error) {
      setErrorGeneral(
        mensajeError(
          error,
          'No se pudo guardar el expediente legal.'
        )
      );
    } finally {
      setGuardando(false);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Selección del archivo                                            */
  /* ---------------------------------------------------------------- */

  function seleccionarArchivo(
    tipo: TipoDocumentoLegal,
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    setErroresDocumento((actuales) => ({
      ...actuales,
      [tipo]: undefined,
    }));

    const archivo = event.target.files?.[0];

    if (!archivo) {
      setArchivos((actuales) => {
        const copia = { ...actuales };

        delete copia[tipo];

        return copia;
      });

      return;
    }

    /*
     * RF30:
     * rechazo inmediato antes de intentar subir.
     */
    const resultado =
      archivoLegalSchema.safeParse(archivo);

    if (!resultado.success) {
      event.target.value = '';

      setArchivos((actuales) => {
        const copia = { ...actuales };

        delete copia[tipo];

        return copia;
      });

      setErroresDocumento((actuales) => ({
        ...actuales,
        [tipo]:
          'Solo se permiten archivos PDF de hasta 10 MB.',
      }));

      return;
    }

    setArchivos((actuales) => ({
      ...actuales,
      [tipo]: archivo,
    }));
  }

  /* ---------------------------------------------------------------- */
  /* Subir PDF                                                        */
  /* ---------------------------------------------------------------- */

  async function subirDocumento(
    tipo: TipoDocumentoLegal
  ) {
    const archivo = archivos[tipo];

    if (!archivo) {
      setErroresDocumento((actuales) => ({
        ...actuales,
        [tipo]:
          'Seleccione primero un archivo PDF.',
      }));

      return;
    }

    if (!expedienteCreado) {
      setErroresDocumento((actuales) => ({
        ...actuales,
        [tipo]:
          'Primero debe guardar la información del expediente legal.',
      }));

      return;
    }

    setErroresDocumento((actuales) => ({
      ...actuales,
      [tipo]: undefined,
    }));

    setMensajeExito(null);
    setSubiendo(tipo);

    try {
      /* ------------------------------------------------------------ */
      /* 1. Solicitar token firmado                                   */
      /* ------------------------------------------------------------ */

      const {
        data: preparacion,
        error: errorPreparacion,
      } = await actions.legal.solicitarSubida({
        organizacionId,
        tipo,
        archivo: {
          nombre: archivo.name,
          tipoMime: archivo.type,
          tamanoBytes: archivo.size,
        },
      });

      if (errorPreparacion) {
        throw errorPreparacion;
      }

      if (
        !preparacion?.path ||
        !preparacion.token ||
        !preparacion.rutaStorage
      ) {
        throw new Error(
          'No se pudo preparar la carga del documento.'
        );
      }

      /* ------------------------------------------------------------ */
      /* 2. Subida directa al bucket privado                          */
      /* ------------------------------------------------------------ */

      const {
        error: errorSubida,
      } = await supabaseBrowser.storage
        .from('legal')
        .uploadToSignedUrl(
          preparacion.path,
          preparacion.token,
          archivo,
          {
            contentType: 'application/pdf',
            upsert: false,
          }
        );

      if (errorSubida) {
        throw errorSubida;
      }

      /* ------------------------------------------------------------ */
      /* 3. Confirmar existencia y pasar a Cargado                    */
      /* ------------------------------------------------------------ */

      const {
        data: confirmacion,
        error: errorConfirmacion,
      } = await actions.legal.confirmarSubida({
        organizacionId,
        tipo,
        rutaStorage: preparacion.rutaStorage,
      });

      if (errorConfirmacion) {
        throw errorConfirmacion;
      }

      if (!confirmacion?.documento) {
        throw new Error(
          'No se pudo confirmar el documento cargado.'
        );
      }

      reemplazarDocumento(
        confirmacion.documento
      );

      setArchivos((actuales) => {
        const copia = { ...actuales };

        delete copia[tipo];

        return copia;
      });

      /*
       * Limpiamos visualmente el input file.
       */
      const input = document.getElementById(
        `archivo-${tipo}`
      ) as HTMLInputElement | null;

      if (input) {
        input.value = '';
      }

      setMensajeExito(
        'Documento cargado correctamente.'
      );
    } catch (error) {
      setErroresDocumento((actuales) => ({
        ...actuales,
        [tipo]: mensajeError(
          error,
          'No se pudo subir el documento.'
        ),
      }));
    } finally {
      setSubiendo(null);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Estado Pendiente / No aplica                                     */
  /* ---------------------------------------------------------------- */

  async function cambiarEstadoDocumento(
    tipo: TipoDocumentoLegal,
    estado: 'pendiente' | 'no_aplica'
  ) {
    if (!expedienteCreado) {
      setErroresDocumento((actuales) => ({
        ...actuales,
        [tipo]:
          'Primero debe guardar la información del expediente legal.',
      }));

      return;
    }

    setCambiandoEstado(tipo);

    setErroresDocumento((actuales) => ({
      ...actuales,
      [tipo]: undefined,
    }));

    try {
      const {
        data,
        error,
      } = await actions.legal.actualizarEstado({
        organizacionId,
        tipo,
        estado,
      });

      if (error) {
        throw error;
      }

      if (!data?.documento) {
        throw new Error(
          'No se pudo actualizar el documento.'
        );
      }

      reemplazarDocumento(data.documento);

      setMensajeExito(
        'Estado actualizado correctamente.'
      );
    } catch (error) {
      setErroresDocumento((actuales) => ({
        ...actuales,
        [tipo]: mensajeError(
          error,
          'No se pudo actualizar el estado.'
        ),
      }));
    } finally {
      setCambiandoEstado(null);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Descargar                                                        */
  /* ---------------------------------------------------------------- */

  async function descargarDocumento(
    documentoId: string
  ) {
    setErrorGeneral(null);
    setDescargando(documentoId);

    try {
      /*
       * Esta Action ejecuta primero la RPC que registra RF77
       * en auditoría.
       */
      const {
        data,
        error,
      } = await actions.legal.descargar({
        documentoId,
      });

      if (error) {
        throw error;
      }

      if (!data?.url) {
        throw new Error(
          'No se pudo generar el enlace de descarga.'
        );
      }

      /*
       * El enlace firmado es temporal y privado.
       */
      const enlace =
        document.createElement('a');

      enlace.href = data.url;
      enlace.rel = 'noopener noreferrer';

      document.body.appendChild(enlace);

      enlace.click();

      enlace.remove();
    } catch (error) {
      setErrorGeneral(
        mensajeError(
          error,
          'No se pudo descargar el documento.'
        )
      );
    } finally {
      setDescargando(null);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="space-y-8">

      {/* ------------------------------------------------------------ */}
      {/* Mensajes                                                     */}
      {/* ------------------------------------------------------------ */}

      {errorGeneral && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-base text-red-800"
        >
          {errorGeneral}
        </div>
      )}

      {mensajeExito && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-4 text-base text-green-800"
        >
          {mensajeExito}
        </div>
      )}

      {/* ------------------------------------------------------------ */}
      {/* Situación jurídica                                           */}
      {/* ------------------------------------------------------------ */}

      <form
        onSubmit={guardarExpediente}
        className="space-y-6"
      >
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Situación jurídica
            </h2>

            <p className="mt-1 text-base text-slate-600">
              Registre la situación legal actual de la Organización.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">

            {/* Personalidad jurídica */}

            <div className="space-y-2">
              <label
                htmlFor="personalidad-juridica"
                className="block text-base font-medium text-slate-900"
              >
                ¿Posee personalidad jurídica? *
              </label>

              <select
                id="personalidad-juridica"
                value={personalidadJuridica}
                onChange={(event) =>
                  setPersonalidadJuridica(
                    event.target.value
                  )
                }
                required
                disabled={!puedeEditar}
                className="min-h-12 w-full rounded-md border border-slate-300 bg-white px-3 text-base outline-none focus:border-marca-primario focus:ring-2 focus:ring-marca-primario/20 disabled:bg-slate-100"
              >
                <option value="">
                  Seleccione una opción
                </option>

                <option
                  value={PERSONALIDAD_JURIDICA.SI}
                >
                  Sí
                </option>

                <option
                  value={PERSONALIDAD_JURIDICA.NO}
                >
                  No
                </option>

                <option
                  value={
                    PERSONALIDAD_JURIDICA.EN_PROCESO
                  }
                >
                  En proceso
                </option>
              </select>
            </div>

            {/* Tipo */}

            <div className="space-y-2">
              <label
                htmlFor="tipo-personalidad"
                className="block text-base font-medium text-slate-900"
              >
                Tipo de personalidad jurídica
              </label>

              <input
                id="tipo-personalidad"
                type="text"
                value={tipoPersonalidad}
                onChange={(event) =>
                  setTipoPersonalidad(
                    event.target.value
                  )
                }
                disabled={!puedeEditar}
                placeholder="Ej: Fundación, ONG, PJ"
                className="min-h-12 w-full rounded-md border border-slate-300 px-3 text-base outline-none focus:border-marca-primario focus:ring-2 focus:ring-marca-primario/20 disabled:bg-slate-100"
              />
            </div>

            {/* Registro */}

            <div className="space-y-2">
              <label
                htmlFor="numero-registro"
                className="block text-base font-medium text-slate-900"
              >
                Número de registro o identificación legal
              </label>

              <input
                id="numero-registro"
                type="text"
                value={numeroRegistro}
                onChange={(event) =>
                  setNumeroRegistro(
                    event.target.value
                  )
                }
                disabled={!puedeEditar}
                placeholder="Ej: RUT, CUIT o número de registro"
                className="min-h-12 w-full rounded-md border border-slate-300 px-3 text-base outline-none focus:border-marca-primario focus:ring-2 focus:ring-marca-primario/20 disabled:bg-slate-100"
              />
            </div>

            <div />

            {/* Constitución */}

            <div className="space-y-2">
              <label
                htmlFor="fecha-constitucion"
                className="block text-base font-medium text-slate-900"
              >
                Fecha de constitución
              </label>

              <input
                id="fecha-constitucion"
                type="date"
                value={fechaConstitucion}
                onChange={(event) =>
                  setFechaConstitucion(
                    event.target.value
                  )
                }
                disabled={!puedeEditar}
                className="min-h-12 w-full rounded-md border border-slate-300 px-3 text-base outline-none focus:border-marca-primario focus:ring-2 focus:ring-marca-primario/20 disabled:bg-slate-100"
              />
            </div>

            {/* Vigencia */}

            <div className="space-y-2">
              <label
                htmlFor="vigencia-directiva"
                className="block text-base font-medium text-slate-900"
              >
                Vigencia de la directiva
              </label>

              <input
                id="vigencia-directiva"
                type="date"
                value={vigenciaDirectiva}
                onChange={(event) =>
                  setVigenciaDirectiva(
                    event.target.value
                  )
                }
                disabled={!puedeEditar}
                className="min-h-12 w-full rounded-md border border-slate-300 px-3 text-base outline-none focus:border-marca-primario focus:ring-2 focus:ring-marca-primario/20 disabled:bg-slate-100"
              />
            </div>
          </div>

          {puedeEditar && (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <button
                type="submit"
                disabled={guardando}
                className="min-h-12 rounded-md bg-marca-primario px-6 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {guardando
                  ? 'Guardando...'
                  : expedienteCreado
                    ? 'Guardar cambios'
                    : 'Guardar expediente'}
              </button>
            </div>
          )}
        </section>
      </form>

      {/* ------------------------------------------------------------ */}
      {/* Documentación                                                */}
      {/* ------------------------------------------------------------ */}

      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Documentación legal
          </h2>

          <p className="mt-1 text-base text-slate-600">
            Cada documento debe ser un archivo PDF de hasta 10 MB.
            Los documentos pendientes pueden adjuntarse posteriormente.
          </p>
        </div>

        {!expedienteCreado && (
          <div className="mb-6 rounded-md border border-amber-200 bg-amber-50 p-4 text-base text-amber-900">
            Guarde primero la situación jurídica para habilitar la
            gestión de documentos.
          </div>
        )}

        <div className="space-y-6">
          {DOCUMENTOS.map((configuracion) => {
            const documento =
              documentosPorTipo.get(
                configuracion.tipo
              );

            const estado =
              documento?.estado ??
              ESTADOS_DOCUMENTO.PENDIENTE;

            const cargado =
              estado ===
                ESTADOS_DOCUMENTO.CARGADO &&
              Boolean(documento?.ruta_storage);

            const bloqueado =
              !puedeEditar ||
              !expedienteCreado ||
              cargado;

            return (
              <article
                key={configuracion.tipo}
                className="rounded-lg border border-slate-200 p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">

                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">
                      {configuracion.titulo}
                    </h3>

                    <p className="mt-1 text-base text-slate-600">
                      {configuracion.descripcion}
                    </p>
                  </div>

                  <span
                    className={[
                      'inline-flex w-fit items-center rounded-full border px-3 py-1 text-sm font-semibold',
                      claseEstado(estado),
                    ].join(' ')}
                  >
                    {etiquetaEstado(estado)}
                  </span>
                </div>

                <div className="mt-5 grid gap-5 lg:grid-cols-[220px_1fr]">

                  {/* Estado */}

                  <div className="space-y-2">
                    <label
                      htmlFor={`estado-${configuracion.tipo}`}
                      className="block text-base font-medium text-slate-900"
                    >
                      Estado
                    </label>

                    {cargado ? (
                      <div className="flex min-h-12 items-center rounded-md border border-slate-300 bg-slate-100 px-3 text-base text-slate-700">
                        Cargado
                      </div>
                    ) : (
                      <select
                        id={`estado-${configuracion.tipo}`}
                        value={estado}
                        disabled={
                          !puedeEditar ||
                          !expedienteCreado ||
                          cambiandoEstado ===
                            configuracion.tipo
                        }
                        onChange={(event) =>
                          void cambiarEstadoDocumento(
                            configuracion.tipo,
                            event.target.value as
                              | 'pendiente'
                              | 'no_aplica'
                          )
                        }
                        className="min-h-12 w-full rounded-md border border-slate-300 bg-white px-3 text-base disabled:bg-slate-100"
                      >
                        <option
                          value={
                            ESTADOS_DOCUMENTO.PENDIENTE
                          }
                        >
                          Pendiente
                        </option>

                        <option
                          value={
                            ESTADOS_DOCUMENTO.NO_APLICA
                          }
                        >
                          No aplica
                        </option>
                      </select>
                    )}
                  </div>

                  {/* Archivo */}

                  <div className="space-y-2">
                    <label
                      htmlFor={`archivo-${configuracion.tipo}`}
                      className="block text-base font-medium text-slate-900"
                    >
                      Archivo PDF
                    </label>

                    {cargado && documento ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="flex min-h-12 flex-1 items-center rounded-md border border-green-200 bg-green-50 px-3 text-base text-green-800">
                          Archivo cargado correctamente
                        </div>

                        <button
                          type="button"
                          disabled={
                            descargando ===
                            documento.id
                          }
                          onClick={() =>
                            void descargarDocumento(
                              documento.id
                            )
                          }
                          className="min-h-12 rounded-md border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {descargando ===
                          documento.id
                            ? 'Preparando...'
                            : 'Descargar'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          id={`archivo-${configuracion.tipo}`}
                          type="file"
                          accept=".pdf,application/pdf"
                          disabled={bloqueado}
                          onChange={(event) =>
                            seleccionarArchivo(
                              configuracion.tipo,
                              event
                            )
                          }
                          className="min-h-12 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-base file:mr-4 file:rounded-md file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-semibold disabled:bg-slate-100"
                        />

                        {puedeEditar && (
                          <button
                            type="button"
                            disabled={
                              bloqueado ||
                              !archivos[
                                configuracion.tipo
                              ] ||
                              subiendo ===
                                configuracion.tipo
                            }
                            onClick={() =>
                              void subirDocumento(
                                configuracion.tipo
                              )
                            }
                            className="min-h-12 rounded-md bg-marca-primario px-5 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {subiendo ===
                            configuracion.tipo
                              ? 'Subiendo...'
                              : 'Subir PDF'}
                          </button>
                        )}
                      </div>
                    )}

                    {!cargado && (
                      <p className="text-sm text-slate-500">
                        Formato permitido: PDF. Tamaño máximo: 10 MB.
                      </p>
                    )}

                    {erroresDocumento[
                      configuracion.tipo
                    ] && (
                      <p
                        role="alert"
                        className="text-sm font-medium text-red-700"
                      >
                        {
                          erroresDocumento[
                            configuracion.tipo
                          ]
                        }
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}