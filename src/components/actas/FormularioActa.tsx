import {
  useEffect,
  useMemo,
  useState,
  type FC,
} from 'react';

import {
  useFieldArray,
  useForm,
} from 'react-hook-form';

import {
  zodResolver,
} from '@hookform/resolvers/zod';

import {
  actions,
} from 'astro:actions';

import {
  insertarActaSchema,
  type InsertarActaInput,
} from '@/modules/actas/schemas';

import type {
  UsuarioInternoActa,
} from '@/modules/actas/queries';

import {
  useAutoguardado,
} from '@/lib/autoguardado';

import Aviso from '@/components/ui/Aviso';
import Boton from '@/components/ui/Boton';

interface FormularioActaProps {
  planId: string;

  accionId?: string;

  /**
   * Permite mantener separados los borradores locales
   * de distintas cuentas que utilicen el mismo dispositivo.
   */
  usuarioId: string;

  usuariosInternos?: UsuarioInternoActa[];
}

/**
 * Devuelve la fecha local en formato YYYY-MM-DD.
 *
 * No usamos toISOString() para evitar desplazamientos
 * de fecha provocados por la zona horaria.
 */
function fechaLocalHoy(): string {
  const ahora = new Date();

  const anio =
    ahora.getFullYear();

  const mes = String(
    ahora.getMonth() + 1
  ).padStart(2, '0');

  const dia = String(
    ahora.getDate()
  ).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

/**
 * Convierte el campo libre de asistentes externos
 * en el arreglo esperado por el schema.
 *
 * Permite separar nombres mediante:
 * - salto de línea
 * - coma
 */
function convertirExternos(
  texto: string
): string[] {
  return texto
    .split(/\n|,/)
    .map((nombre) =>
      nombre.trim()
    )
    .filter(Boolean);
}

export const FormularioActa:
  FC<FormularioActaProps> = ({
    planId,
    accionId,
    usuarioId,
    usuariosInternos = [],
  }) => {
    const hoyString =
      fechaLocalHoy();

    const [
      busquedaUsuario,
      setBusquedaUsuario,
    ] = useState('');

    const [
      textoExternos,
      setTextoExternos,
    ] = useState('');

    const [
      guardando,
      setGuardando,
    ] = useState(false);

    const [
      mensajeError,
      setMensajeError,
    ] = useState('');

    /**
     * Astro entrega primero el HTML generado en servidor.
     * React hidrata la isla posteriormente mediante client:load.
     *
     * Playwright utilizará este estado para esperar a que
     * los eventos React estén realmente activos.
     */
    const [
      hidratado,
      setHidratado,
    ] = useState(false);

    useEffect(() => {
      setHidratado(true);
    }, []);

    const {
      register,
      handleSubmit,
      control,
      watch,
      setValue,
      reset,
      getValues,

      formState: {
        errors,
      },
    } =
      useForm<InsertarActaInput>({
        resolver:
          zodResolver(
            insertarActaSchema
          ) as any,

        defaultValues: {
          plan_id:
            planId,

          accion_id:
            accionId ??
            null,

          fecha:
            hoyString,

          asistentes_internos:
            [],

          asistentes_externos:
            [],

          objetivo:
            '',

          notas:
            '',

          compromisos:
            [],
        },
      });

    const {
      fields:
        compromisosFields,

      append:
        appendCompromiso,

      remove:
        removeCompromiso,
    } = useFieldArray({
      control,

      name:
        'compromisos',
    });

    /**
     * Asistentes internos seleccionados actualmente.
     */
    const asistentesInternos =
      watch(
        'asistentes_internos'
      ) ?? [];

    /**
     * RNF20 · Autoguardado.
     *
     * watch() sin parámetros devuelve el estado completo
     * del formulario. El hook lo conserva localmente.
     */
    const valoresFormulario =
      watch();

    const autoguardado =
      useAutoguardado<InsertarActaInput>({
        formulario:
          'acta',

        /**
         * La clave incluye Plan + Acción.
         *
         * De esta forma un borrador de otra reunión
         * no se ofrece por error en este formulario.
         */
        registroId:
          `${planId}:${accionId ?? 'sin-accion'}`,

        usuarioId,

        valores:
          valoresFormulario,
      });

    /**
     * Filtro del selector de asistentes internos.
     */
    const usuariosFiltrados =
      useMemo(() => {
        const busqueda =
          busquedaUsuario
            .trim()
            .toLocaleLowerCase(
              'es'
            );

        if (!busqueda) {
          return usuariosInternos;
        }

        return usuariosInternos.filter(
          (usuario) => {
            const nombre =
              usuario.nombre
                .toLocaleLowerCase(
                  'es'
                );

            const correo =
              usuario.correo
                .toLocaleLowerCase(
                  'es'
                );

            return (
              nombre.includes(
                busqueda
              ) ||
              correo.includes(
                busqueda
              )
            );
          }
        );
      }, [
        busquedaUsuario,
        usuariosInternos,
      ]);

    /**
     * Agrega o elimina un usuario de los
     * asistentes internos seleccionados.
     */
    function alternarAsistenteInterno(
      usuarioSeleccionadoId:
        string
    ) {
      const seleccionado =
        asistentesInternos.includes(
          usuarioSeleccionadoId
        );

      const siguiente =
        seleccionado
          ? asistentesInternos.filter(
              (id) =>
                id !==
                usuarioSeleccionadoId
            )
          : [
              ...asistentesInternos,
              usuarioSeleccionadoId,
            ];

      setValue(
        'asistentes_internos',
        siguiente,
        {
          shouldDirty:
            true,

          shouldValidate:
            true,
        }
      );
    }

    /**
     * Mantiene sincronizado el textarea visual
     * con el arreglo que espera Zod.
     */
    function actualizarExternos(
      texto: string
    ) {
      setTextoExternos(
        texto
      );

      setValue(
        'asistentes_externos',
        convertirExternos(
          texto
        ),
        {
          shouldDirty:
            true,

          shouldValidate:
            true,
        }
      );
    }

    /**
     * RNF20 · Restauración manual del borrador.
     *
     * Nunca permitimos que un borrador anterior
     * cambie el Plan o la Acción definidos por la URL.
     */
    function restaurarBorrador() {
      const borrador =
        autoguardado.restaurar();

      if (!borrador) {
        return;
      }

      const actuales =
        getValues();

      reset({
        ...actuales,
        ...borrador,

        plan_id:
          planId,

        accion_id:
          accionId ??
          null,
      });

      /**
       * asistentes_externos también posee estado visual
       * propio para controlar el textarea.
       */
      if (
        Array.isArray(
          borrador.asistentes_externos
        )
      ) {
        setTextoExternos(
          borrador
            .asistentes_externos
            .join('\n')
        );
      } else {
        setTextoExternos(
          ''
        );
      }

      setBusquedaUsuario(
        ''
      );
    }

    /**
     * HU16 + HU17
     *
     * La Action termina llamando a crear_acta_completa(),
     * por lo que Acta + asistentes + Compromisos
     * se guardan dentro de una única transacción.
     */
    async function guardar(
      datos: InsertarActaInput
    ) {
      setMensajeError(
        ''
      );

      setGuardando(
        true
      );

      try {
        const {
          data,
          error,
        } =
          await actions
            .actas
            .crear(
              datos
            );

        if (
          error ||
          !data
        ) {
          setMensajeError(
            error?.message ??
              'No se pudo guardar el Acta'
          );

          return;
        }

        /**
         * Una vez persistido correctamente el Acta,
         * el borrador local deja de ser necesario.
         */
        autoguardado.descartar();

        const parametros =
          new URLSearchParams({
            plan:
              planId,

            creada:
              data.id,
          });

        if (
          accionId
        ) {
          parametros.set(
            'accion',
            accionId
          );
        }

        window.location.assign(
          `/app/actas?${parametros.toString()}`
        );
      } catch {
        setMensajeError(
          'No se pudo guardar el Acta'
        );
      } finally {
        setGuardando(
          false
        );
      }
    }

    /**
     * El schema registra el mismo error en ambos
     * arreglos cuando no existe ningún asistente.
     * Mostramos solamente uno.
     */
    const errorAsistentes =
      errors
        .asistentes_internos
        ?.message ??
      errors
        .asistentes_externos
        ?.message;

    return (
      <form
        data-testid="formulario-acta"
        data-hidratado={
          hidratado
            ? 'true'
            : 'false'
        }
        onSubmit={handleSubmit(
          guardar
        )}
        className="space-y-6"
      >
        {/* ERROR DEL SERVIDOR */}
        {mensajeError && (
          <Aviso
            tipo="error"
            titulo="No se pudo guardar"
            mensaje={
              mensajeError
            }
          />
        )}

        {/* BORRADOR LOCAL */}
        {autoguardado.borrador && (
          <div className="space-y-3">
            <Aviso
              tipo="advertencia"
              titulo="Borrador encontrado"
              mensaje="Existe un borrador local de esta Acta. Puede restaurarlo para continuar donde quedó."
            />

            <div className="flex flex-wrap gap-3">
              <Boton
                type="button"
                variante="secundario"
                className="registro-secundario"
                onClick={
                  restaurarBorrador
                }
              >
                Restaurar borrador
              </Boton>

              <Boton
                type="button"
                variante="peligro"
                onClick={() =>
                  autoguardado.descartar()
                }
              >
                Descartar borrador
              </Boton>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* FECHA */}
          <div className="col-span-1 md:col-span-2">
            <label
              htmlFor="fecha-acta"
              className="mb-1 block text-sm font-semibold text-texto"
            >
              Fecha de la reunión{' '}

              <span
                aria-hidden="true"
                className="text-urgencia-rojo"
              >
                *
              </span>
            </label>

            <input
              id="fecha-acta"
              data-testid="fecha-acta"
              type="date"
              max={
                hoyString
              }
              disabled={
                guardando
              }
              {...register(
                'fecha'
              )}
              className={`touch-target w-full rounded-xl border bg-white px-3 text-base text-texto outline-none transition focus:border-paleta-verde focus:ring-2 focus:ring-paleta-verde/10 ${
                errors.fecha
                  ? 'border-urgencia-rojo'
                  : 'border-borde'
              }`}
            />

            {errors.fecha && (
              <p
                className="mt-1 text-sm font-medium text-urgencia-rojo"
                role="alert"
              >
                {
                  errors.fecha
                    .message
                }
              </p>
            )}
          </div>

          {/* OBJETIVO */}
          <div className="col-span-1 md:col-span-2">
            <label
              htmlFor="objetivo-acta"
              className="mb-1 block text-sm font-semibold text-texto"
            >
              Objetivo de la reunión{' '}

              <span
                aria-hidden="true"
                className="text-urgencia-rojo"
              >
                *
              </span>
            </label>

            <input
              id="objetivo-acta"
              data-testid="objetivo-acta"
              type="text"
              disabled={
                guardando
              }
              {...register(
                'objetivo'
              )}
              placeholder="Indique el objetivo de la reunión"
              className={`touch-target w-full rounded-xl border bg-white px-3 text-base text-texto outline-none transition focus:border-paleta-verde focus:ring-2 focus:ring-paleta-verde/10 ${
                errors.objetivo
                  ? 'border-urgencia-rojo'
                  : 'border-borde'
              }`}
            />

            {errors.objetivo && (
              <p
                className="mt-1 text-sm font-medium text-urgencia-rojo"
                role="alert"
              >
                {
                  errors.objetivo
                    .message
                }
              </p>
            )}
          </div>

          {/* ASISTENTES */}
          <fieldset
            disabled={
              guardando
            }
            className="col-span-1 min-w-0 space-y-4 border-t border-borde-suave pt-4 md:col-span-2"
          >
            <legend className="pr-3 text-base font-bold text-marca-secundario">
              Asistentes{' '}

              <span
                aria-hidden="true"
                className="text-urgencia-rojo"
              >
                *
              </span>
            </legend>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* INTERNOS */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="buscar-asistente"
                    className="mb-1 block text-sm font-semibold text-texto"
                  >
                    Usuarios del sistema
                  </label>

                  <input
                    id="buscar-asistente"
                    type="search"
                    value={
                      busquedaUsuario
                    }
                    onChange={(
                      event
                    ) =>
                      setBusquedaUsuario(
                        event
                          .target
                          .value
                      )
                    }
                    placeholder="Buscar por nombre o correo"
                    className="touch-target w-full rounded-xl border border-borde-suave bg-white px-3 text-base text-texto outline-none transition focus:border-paleta-verde focus:ring-2 focus:ring-paleta-verde/10"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto rounded-xl border border-borde-suave">
                  {usuariosFiltrados.length ===
                  0 ? (
                    <p className="p-4 text-sm text-texto-secundario">
                      No hay usuarios disponibles.
                    </p>
                  ) : (
                    <ul className="divide-y divide-borde">
                      {usuariosFiltrados.map(
                        (
                          usuario
                        ) => {
                          const seleccionado =
                            asistentesInternos.includes(
                              usuario.id
                            );

                          return (
                            <li
                              key={
                                usuario.id
                              }
                            >
                              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-fondo">
                                <input
                                  type="checkbox"
                                  checked={
                                    seleccionado
                                  }
                                  onChange={() =>
                                    alternarAsistenteInterno(
                                      usuario.id
                                    )
                                  }
                                  className="h-5 w-5 accent-marca-primario"
                                />

                                <span>
                                  <span className="block font-medium text-texto">
                                    {
                                      usuario.nombre
                                    }
                                  </span>

                                  <span className="block text-xs text-texto-secundario">
                                    {
                                      usuario.correo
                                    }
                                  </span>
                                </span>
                              </label>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  )}
                </div>

                {asistentesInternos.length >
                  0 && (
                  <p className="text-sm text-texto-secundario">
                    {
                      asistentesInternos.length
                    }{' '}

                    {asistentesInternos.length ===
                    1
                      ? 'usuario seleccionado'
                      : 'usuarios seleccionados'}
                  </p>
                )}
              </div>

              {/* EXTERNOS */}
              <div>
                <label
                  htmlFor="asistentes-externos"
                  className="mb-1 block text-sm font-semibold text-texto"
                >
                  Asistentes externos
                </label>

                <textarea
                  id="asistentes-externos"
                  data-testid="asistentes-externos"
                  value={
                    textoExternos
                  }
                  onChange={(
                    event
                  ) =>
                    actualizarExternos(
                      event.target
                        .value
                    )
                  }
                  rows={7}
                  placeholder={
                    'Escriba un nombre por línea.\nEjemplo:\nMaría González\nPedro Soto'
                  }
                  className="w-full rounded-xl border border-borde-suave bg-white px-3 py-2 text-base text-texto outline-none transition focus:border-paleta-verde focus:ring-2 focus:ring-paleta-verde/10"
                />

                <p className="mt-1 text-xs text-texto-secundario">
                  Puede ingresar varios nombres separados por una línea nueva o una coma.
                </p>
              </div>
            </div>

            {errorAsistentes && (
              <p
                className="text-sm font-medium text-urgencia-rojo"
                role="alert"
              >
                {
                  errorAsistentes
                }
              </p>
            )}
          </fieldset>

          {/* NOTAS */}
          <div className="col-span-1 md:col-span-2">
            <label
              htmlFor="notas-acta"
              className="mb-1 block text-sm font-semibold text-texto"
            >
              Notas u observaciones
            </label>

            <textarea
              id="notas-acta"
              data-testid="notas-acta"
              disabled={
                guardando
              }
              {...register(
                'notas'
              )}
              rows={5}
              placeholder="Información adicional de la reunión"
              className="w-full rounded-xl border border-borde-suave bg-white px-3 py-2 text-base text-texto outline-none transition focus:border-paleta-verde focus:ring-2 focus:ring-paleta-verde/10"
            />

            {errors.notas && (
              <p
                className="mt-1 text-sm font-medium text-urgencia-rojo"
                role="alert"
              >
                {
                  errors.notas
                    .message
                }
              </p>
            )}
          </div>
        </div>

        {/* COMPROMISOS */}
        <section className="space-y-4 border-t border-borde-suave pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-texto">
                Compromisos
              </h3>

              <p className="text-sm text-texto-secundario">
                Registre los compromisos acordados durante esta reunión.
              </p>
            </div>

            <button
              data-testid="agregar-compromiso"
              type="button"
              disabled={
                guardando ||
                !hidratado
              }
              onClick={() =>
                appendCompromiso(
                  {
                    descripcion:
                      '',

                    responsable:
                      '',

                    contacto:
                      '',

                    fecha_limite:
                      '',

                    estado:
                      'pendiente',

                    accion_id:
                      accionId ??
                      null,
                  } as any
                )
              }
              className="registro-secundario transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            >
              + Agregar compromiso
            </button>
          </div>

          {compromisosFields.length ===
            0 && (
            <div className="rounded-md bg-fondo p-4 text-sm text-texto-secundario">
              No hay compromisos registrados. Puede guardar un Acta sin compromisos.
            </div>
          )}

          <div className="space-y-4">
            {compromisosFields.map(
              (
                item,
                index
              ) => {
                const errorCompromiso =
                  errors
                    .compromisos?.[
                    index
                  ];

                return (
                  <div
                    key={
                      item.id
                    }
                    data-testid="compromiso-formulario"
                    className="grid grid-cols-1 gap-4 rounded-lg bg-fondo p-4 md:grid-cols-2"
                  >
                    <div className="flex items-center justify-between gap-3 md:col-span-2">
                      <h4 className="font-semibold text-texto">
                        Compromiso{' '}
                        {index +
                          1}
                      </h4>

                      <button
                        type="button"
                        disabled={
                          guardando
                        }
                        onClick={() =>
                          removeCompromiso(
                            index
                          )
                        }
                        className="touch-target px-2 text-sm font-semibold text-urgencia-rojo hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Eliminar
                      </button>
                    </div>

                    {/* DESCRIPCIÓN */}
                    <div className="md:col-span-2">
                      <label
                        htmlFor={`compromiso-${index}-descripcion`}
                        className="mb-1 block text-sm font-semibold text-texto"
                      >
                        Descripción{' '}

                        <span className="text-urgencia-rojo">
                          *
                        </span>
                      </label>

                      <input
                        id={`compromiso-${index}-descripcion`}
                        data-testid={`compromiso-${index}-descripcion`}
                        type="text"
                        disabled={
                          guardando
                        }
                        {...register(
                          `compromisos.${index}.descripcion`
                        )}
                        className={`touch-target w-full rounded-xl border bg-white px-3 text-base text-texto ${
                          errorCompromiso
                            ?.descripcion
                            ? 'border-urgencia-rojo'
                            : 'border-borde'
                        }`}
                      />

                      {errorCompromiso
                        ?.descripcion && (
                        <p
                          className="mt-1 text-sm text-urgencia-rojo"
                          role="alert"
                        >
                          {
                            errorCompromiso
                              .descripcion
                              .message
                          }
                        </p>
                      )}
                    </div>

                    {/* RESPONSABLE */}
                    <div>
                      <label
                        htmlFor={`compromiso-${index}-responsable`}
                        className="mb-1 block text-sm font-semibold text-texto"
                      >
                        Responsable{' '}

                        <span className="text-urgencia-rojo">
                          *
                        </span>
                      </label>

                      <input
                        id={`compromiso-${index}-responsable`}
                        data-testid={`compromiso-${index}-responsable`}
                        type="text"
                        disabled={
                          guardando
                        }
                        {...register(
                          `compromisos.${index}.responsable`
                        )}
                        className={`touch-target w-full rounded-xl border bg-white px-3 text-base text-texto ${
                          errorCompromiso
                            ?.responsable
                            ? 'border-urgencia-rojo'
                            : 'border-borde'
                        }`}
                      />

                      {errorCompromiso
                        ?.responsable && (
                        <p
                          className="mt-1 text-sm text-urgencia-rojo"
                          role="alert"
                        >
                          {
                            errorCompromiso
                              .responsable
                              .message
                          }
                        </p>
                      )}
                    </div>

                    {/* CONTACTO */}
                    <div>
                      <label
                        htmlFor={`compromiso-${index}-contacto`}
                        className="mb-1 block text-sm font-semibold text-texto"
                      >
                        Contacto{' '}

                        <span className="text-urgencia-rojo">
                          *
                        </span>
                      </label>

                      <input
                        id={`compromiso-${index}-contacto`}
                        data-testid={`compromiso-${index}-contacto`}
                        type="text"
                        disabled={
                          guardando
                        }
                        {...register(
                          `compromisos.${index}.contacto`
                        )}
                        className={`touch-target w-full rounded-xl border bg-white px-3 text-base text-texto ${
                          errorCompromiso
                            ?.contacto
                            ? 'border-urgencia-rojo'
                            : 'border-borde'
                        }`}
                      />

                      {errorCompromiso
                        ?.contacto && (
                        <p
                          className="mt-1 text-sm text-urgencia-rojo"
                          role="alert"
                        >
                          {
                            errorCompromiso
                              .contacto
                              .message
                          }
                        </p>
                      )}
                    </div>

                    {/* FECHA LÍMITE */}
                    <div className="md:col-span-2">
                      <label
                        htmlFor={`compromiso-${index}-fecha`}
                        className="mb-1 block text-sm font-semibold text-texto"
                      >
                        Fecha límite{' '}

                        <span className="text-urgencia-rojo">
                          *
                        </span>
                      </label>

                      <input
                        id={`compromiso-${index}-fecha`}
                        data-testid={`compromiso-${index}-fecha`}
                        type="date"
                        disabled={
                          guardando
                        }
                        {...register(
                          `compromisos.${index}.fecha_limite`
                        )}
                        className={`touch-target w-full rounded-xl border bg-white px-3 text-base text-texto ${
                          errorCompromiso
                            ?.fecha_limite
                            ? 'border-urgencia-rojo'
                            : 'border-borde'
                        }`}
                      />

                      {errorCompromiso
                        ?.fecha_limite && (
                        <p
                          className="mt-1 text-sm text-urgencia-rojo"
                          role="alert"
                        >
                          {
                            errorCompromiso
                              .fecha_limite
                              .message
                          }
                        </p>
                      )}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </section>

        {/* ESTADO DEL AUTOGUARDADO */}
        <div className="space-y-4 border-t border-borde-suave pt-5">
          <p
            className="text-sm text-texto-secundario"
            aria-live="polite"
          >
            {autoguardado.estado ===
              'guardado' &&
              'Autoguardado local activo.'}

            {autoguardado.estado ===
              'pendiente' &&
              'Cambios pendientes de autoguardado.'}

            {autoguardado.estado ===
              'sin-conexion' &&
              'Sin conexión. El borrador continuará guardándose en este dispositivo.'}

            {autoguardado.estado ===
              'sincronizando' &&
              'Conexión recuperada.'}
          </p>

          <Boton
            data-testid="guardar-acta"
            className="registro-primario"
            type="submit"
            cargando={
              guardando
            }
          >
            Guardar Acta
          </Boton>
        </div>
      </form>
    );
  };