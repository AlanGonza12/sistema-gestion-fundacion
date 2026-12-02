import {
  useEffect,
  useState,
} from 'react';

import {
  actions,
} from './_accionesCompromisos';

import Etiqueta from '@/components/ui/Etiqueta';
import AlertaConflicto from '@/components/ui/AlertaConflicto';
import { estadoVisibleCompromiso } from '@/components/compromisos/presentacion';
import { fechaTexto } from '@/components/acciones/presentacion';

import {
  ESTADOS_COMPROMISO,
} from '@/lib/constants';


export interface CompromisoData {
  id: string;

  descripcion: string;

  responsable: string;

  contacto: string;

  fecha_limite: string;

  estado:
    | 'pendiente'
    | 'cumplido';

  version: number;
}

interface Props {
  compromisos:
    CompromisoData[];

  puedeEditar:
    boolean;
  vistaDetalle?: boolean;

  /**
   * Fecha de hoy (AAAA-MM-DD) en el pais del registro, calculada en el
   * servidor con `hoyEnPais` (RF82, RNF30). No se fija una zona: Argentina y
   * Uruguay no siempre comparten el dia de Chile.
   */
  hoy:
    string;
}

function ItemCompromiso({
  compromiso,
  puedeEditar,
  hoy,
  vistaDetalle,
}: {
  compromiso:
    CompromisoData;

  hoy:
    string;

  puedeEditar:
    boolean;
  vistaDetalle: boolean;
}) {
  const [
    estado,
    setEstado,
  ] = useState(
    compromiso.estado
  );

  const [
    version,
    setVersion,
  ] = useState(
    compromiso.version
  );

  const [
    cargando,
    setCargando,
  ] = useState(false);

  const [
    errorConflicto,
    setErrorConflicto,
  ] = useState<
    string | null
  >(null);

  const [
    listo,
    setListo,
  ] = useState(false);

  useEffect(
    () => {
      setListo(true);
    },
    []
  );

  /**
   * RF82:
   * "Vencido" es solamente un destacado visual.
   *
   * El estado almacenado continúa siendo Pendiente.
   */
  const etiqueta = estadoVisibleCompromiso(estado, compromiso.fecha_limite, hoy);

  /**
   * RF44 + RNF22
   *
   * Cambia entre Pendiente y Cumplido utilizando
   * la versión actual del registro para detectar
   * modificaciones concurrentes.
   */
  async function alternarEstado() {
    if (
      !puedeEditar ||
      cargando
    ) {
      return;
    }

    const nuevoEstado =
      estado ===
      ESTADOS_COMPROMISO.PENDIENTE
        ? ESTADOS_COMPROMISO.CUMPLIDO
        : ESTADOS_COMPROMISO.PENDIENTE;

    setCargando(true);

    setErrorConflicto(
      null
    );

    try {
      const formData =
        new FormData();

      formData.append(
        'id',
        compromiso.id
      );

      formData.append(
        'estado',
        nuevoEstado
      );

      formData.append(
        'version',
        String(version)
      );

      const {
        data,
        error,
      } =
        await actions
          .compromisos
          .cambiarEstado(
            formData
          );

      if (
        error ||
        !data
      ) {
        const mensaje =
          error?.message ??
          'No se pudo actualizar el Compromiso';

        /**
         * Si otra persona modificó el registro
         * mientras estaba abierto, mostramos
         * el conflicto en lugar de sobrescribirlo.
         */
        if (
          error?.code ===
            'CONFLICT' ||
          mensaje.includes(
            'Otra persona'
          )
        ) {
          setErrorConflicto(
            mensaje
          );

          return;
        }

        window.alert(
          mensaje
        );

        return;
      }

      setEstado(
        data.estado
      );

      setVersion(
        data.version
      );
    } catch {
      window.alert(
        'No se pudo actualizar el Compromiso'
      );
    } finally {
      setCargando(false);
    }
  }

  return (
    <li className="min-w-0 py-4 [overflow-wrap:anywhere] first:pt-0 last:pb-0">
      {errorConflicto && <AlertaConflicto mensaje={errorConflicto} />}

      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-2">
          {!vistaDetalle && <p className="font-bold text-marca-secundario">{compromiso.descripcion}</p>}
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div>
              <dt className="font-bold text-texto">Responsable</dt>
              <dd className="text-texto-secundario">{compromiso.responsable}</dd>
            </div>
            {compromiso.contacto && (
              <div>
                <dt className="font-bold text-texto">Contacto</dt>
                <dd className="text-texto-secundario">{compromiso.contacto}</dd>
              </div>
            )}
            <div>
              <dt className="font-bold text-texto">Fecha límite</dt>
              <dd className="text-texto-secundario">
                <time dateTime={compromiso.fecha_limite}>{fechaTexto(compromiso.fecha_limite)}</time>
              </dd>
            </div>
          </dl>
          {!vistaDetalle && (
            <a href={`/app/compromisos/${compromiso.id}`} className="touch-target inline-flex items-center text-sm font-bold text-marca-primario hover:underline">
              Ver detalle
            </a>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:shrink-0">
          <span role="status">
            <Etiqueta {...etiqueta} className="normal-case! tracking-normal!" />
          </span>
          {puedeEditar && listo && (
            <label className="touch-target flex cursor-pointer items-center gap-2 rounded-md bg-marca-primario-suave px-3 text-sm font-bold text-marca-primario transition-colors hover:bg-borde-suave">
              <input
                type="checkbox"
                checked={estado === ESTADOS_COMPROMISO.CUMPLIDO}
                onChange={alternarEstado}
                disabled={cargando}
                className="size-5 shrink-0 accent-accion-principal disabled:opacity-50"
              />
              <span>
                {estado === ESTADOS_COMPROMISO.PENDIENTE ? 'Marcar cumplido' : 'Desmarcar'}
              </span>
            </label>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CompromisoLista({
  compromisos,
  puedeEditar,
  hoy,
  vistaDetalle = false,
}: Props) {
  if (
    compromisos.length ===
    0
  ) {
    return (
      <p className="rounded-md bg-fondo px-4 py-3 text-sm text-texto-secundario">
        No hay compromisos registrados.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-borde-suave">
      {compromisos.map(
        (compromiso) => (
          <ItemCompromiso
            key={
              compromiso.id
            }
            compromiso={
              compromiso
            }
            puedeEditar={
              puedeEditar
            }
            hoy={hoy}
            vistaDetalle={vistaDetalle}
          />
        )
      )}
    </ul>
  );
}
