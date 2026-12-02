import SelectorLineaAccion from '@/components/ui/SelectorLineaAccion';
import {
  useEffect,
  useState,
  type SubmitEvent,
} from 'react';

import { actions } from 'astro:actions';

import {
  ESTADOS_ACCION,
  type EstadoAccion,
} from '@/lib/constants';

import type {
  OpcionLineaAccion,
  OpcionResponsableAccion,
} from '@/modules/acciones/queries';

import Campo from '@/components/ui/Campo';
import Selector from '@/components/ui/Selector';
import AreaTexto from '@/components/ui/AreaTexto';
import Boton from '@/components/ui/Boton';
import Aviso from '@/components/ui/Aviso';

interface AccionInicial {
  id: string;
  nombre: string;
  lineaAccionId: string | null;
  responsableId: string;
  fechaInicio: string;
  fechaTermino: string;
  estado: EstadoAccion;
  motivoCancelacion: string | null;
  version: number;
}

interface Props {
  planId: string;
  responsables: OpcionResponsableAccion[];
  lineas: OpcionLineaAccion[];

  /**
   * Si existe, el formulario funciona en modo edición.
   * Si no existe, funciona en modo creación.
   */
  accionInicial?: AccionInicial;
}

const OPCIONES_ESTADO = [
  {
    valor: ESTADOS_ACCION.NO_INICIADA,
    etiqueta: 'No iniciada',
  },
  {
    valor: ESTADOS_ACCION.EN_DESARROLLO,
    etiqueta: 'En desarrollo',
  },
  {
    valor: ESTADOS_ACCION.CANCELADA,
    etiqueta: 'Cancelada',
  },
  {
    valor: ESTADOS_ACCION.CUMPLIDA,
    etiqueta: 'Cumplida',
  },
];

export default function FormularioAccion({
  planId,
  responsables,
  lineas,
  accionInicial,
}: Props) {
  const esEdicion = Boolean(accionInicial);

  const [estadoAccion, setEstadoAccion] =
    useState<string>(
      accionInicial?.estado ?? ''
    );

  const [fechaInicio, setFechaInicio] =
    useState(
      accionInicial?.fechaInicio ?? ''
    );

  const [
    motivoCancelacion,
    setMotivoCancelacion,
  ] = useState(
    accionInicial?.motivoCancelacion ?? ''
  );

  const [guardando, setGuardando] =
    useState(false);
  const [listo, setListo] = useState(false);

  useEffect(() => setListo(true), []);

  const [
    mensajeError,
    setMensajeError,
  ] = useState('');

  const [
    errorMotivo,
    setErrorMotivo,
  ] = useState('');

  async function guardar(
    event: SubmitEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setMensajeError('');
    setErrorMotivo('');

    /**
     * RF39:
     * una Acción cancelada necesita motivo.
     *
     * El servidor vuelve a validar esta misma regla,
     * por lo que esta comprobación solo mejora la UX.
     */
    if (
      estadoAccion ===
        ESTADOS_ACCION.CANCELADA &&
      !motivoCancelacion.trim()
    ) {
      setErrorMotivo(
        'Debe ingresar un motivo para cancelar la acción'
      );

      return;
    }

    setGuardando(true);

    const formulario = new FormData(
      event.currentTarget
    );

    try {
      if (esEdicion) {
        const { data, error } =
          await actions.acciones.actualizar(
            formulario
          );

        if (error || !data) {
          setMensajeError(
            error?.message ??
              'No se pudo actualizar la Acción'
          );

          return;
        }
      } else {
        const { data, error } =
          await actions.acciones.crear(
            formulario
          );

        if (error || !data) {
          setMensajeError(
            error?.message ??
              'No se pudo crear la Acción'
          );

          return;
        }
      }

      window.location.assign(
        `/app/planes/${planId}#acciones`
      );
    } catch {
      setMensajeError(
        esEdicion
          ? 'No se pudo actualizar la Acción'
          : 'No se pudo crear la Acción'
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form
      method="post"
      onSubmit={guardar}
      className="space-y-6"
    >
      {!esEdicion && (
        <input
          type="hidden"
          name="planId"
          value={planId}
        />
      )}

      {accionInicial && (
        <>
          <input
            type="hidden"
            name="id"
            value={accionInicial.id}
          />

          <input
            type="hidden"
            name="version"
            value={accionInicial.version}
          />
        </>
      )}

      {mensajeError && (
        <Aviso
          tipo="error"
          titulo={
            esEdicion
              ? 'No se pudo actualizar'
              : 'No se pudo guardar'
          }
          mensaje={mensajeError}
        />
      )}

      {responsables.length === 0 && (
        <Aviso
          tipo="advertencia"
          titulo="Sin responsables disponibles"
          mensaje="No existen Coordinadores activos disponibles para asignar esta Acción."
        />
      )}

      <fieldset
        disabled={
          !listo ||
          guardando ||
          responsables.length === 0
        }
        className="space-y-5"
      >
        <fieldset className="accion-grupo">
          <legend>Identificación y responsable</legend>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Campo
              name="nombre"
              label="Nombre de la Acción"
              required
              maxLength={180}
              placeholder="Ej. Realizar jornada de capacitación"
              defaultValue={
                accionInicial?.nombre ?? ''
              }
            />

            <Selector
              name="responsableId"
              label="Responsable"
              required
              placeholder="Seleccione un Coordinador"
              defaultValue={
                accionInicial?.responsableId ??
                ''
              }
              opciones={responsables.map(
                (responsable) => ({
                  valor: responsable.id,
                  etiqueta:
                    responsable.nombre,
                })
              )}
            />
            <div className="min-w-0 md:col-span-2">
              <SelectorLineaAccion lineas={lineas} actual={accionInicial?.lineaAccionId ?? null} />
            </div>
          </div>
        </fieldset>

        <fieldset className="accion-grupo">
          <legend>Período</legend>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Campo
              name="fechaInicio"
              label="Fecha de inicio"
              type="date"
              required
              value={fechaInicio}
              onChange={(event) =>
                setFechaInicio(
                  event.target.value
                )
              }
            />

            <Campo
              name="fechaTermino"
              label="Fecha de término"
              type="date"
              required
              min={fechaInicio || undefined}
              defaultValue={
                accionInicial?.fechaTermino ??
                ''
              }
            />
          </div>
        </fieldset>

        <fieldset className="accion-grupo">
          <legend>Estado y seguimiento</legend>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Selector
              name="estado"
              label={
                esEdicion
                  ? 'Estado'
                  : 'Estado inicial'
              }
              required
              placeholder="Seleccione un estado"
              value={estadoAccion}
              onChange={(event) => {
                const nuevoEstado =
                  event.target.value;

                setEstadoAccion(
                  nuevoEstado
                );

                if (
                  nuevoEstado !==
                  ESTADOS_ACCION.CANCELADA
                ) {
                  setMotivoCancelacion('');
                  setErrorMotivo('');
                }
              }}
              opciones={OPCIONES_ESTADO}
            />

            {estadoAccion ===
              ESTADOS_ACCION.CANCELADA && (
              <AreaTexto
                name="motivoCancelacion"
                label="Motivo de cancelación"
                required
                maxLength={1000}
                value={motivoCancelacion}
                onChange={(event) => {
                  setMotivoCancelacion(
                    event.target.value
                  );

                  if (
                    event.target.value.trim()
                  ) {
                    setErrorMotivo('');
                  }
                }}
                error={errorMotivo}
                placeholder="Indique por qué se cancela la Acción"
              />
            )}
          </div>
        </fieldset>

        <div className="flex flex-col gap-3 border-t border-borde-suave pt-5 sm:flex-row">
          <Boton
            type="submit"
            cargando={guardando}
            className="accion-primario"
          >
            {esEdicion
              ? 'Guardar cambios'
              : 'Crear Acción'}
          </Boton>

          <a
            href={`/app/planes/${planId}#acciones`}
            className="accion-secundario"
          >
            Cancelar
          </a>
        </div>
      </fieldset>
    </form>
  );
}
