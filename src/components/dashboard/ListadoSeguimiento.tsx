import React from 'react';
import type { Urgencia } from '@/lib/constants';
import EstadoUrgencia from './EstadoUrgencia';

export interface AccionSeguimiento {
  id: string;
  nombre: string;
  fechaVencimiento: string; // ISO String o YYYY-MM-DD
  estado: 'no_iniciada' | 'en_desarrollo' | 'cumplida' | 'cancelada';
  nivelUrgencia: Urgencia;
  organizacionId: string;
  organizacionNombre: string;
  programaId: string;
  programaNombre: string;
  planId: string;
  planNombre: string;
}

interface ListadoSeguimientoProps {
  accionesProximas?: AccionSeguimiento[];
  accionesVencidas?: AccionSeguimiento[];
  loading?: boolean;
  error?: string | null;
  currentPais?: string;
  onRetry?: () => void;
}

const formatEstado = (estado: AccionSeguimiento['estado']) => {
  switch (estado) {
    case 'no_iniciada':
      return { label: 'No iniciada', className: 'bg-gray-100 text-gray-800 border-gray-300' };
    case 'en_desarrollo':
      return { label: 'En desarrollo', className: 'bg-blue-50 text-blue-800 border-blue-300' };
    case 'cumplida':
      return { label: 'Cumplida', className: 'bg-green-50 text-green-800 border-green-300' };
    case 'cancelada':
      return { label: 'Cancelada', className: 'bg-red-50 text-red-800 border-red-300' };
    default:
      return { label: estado, className: 'bg-gray-50 text-gray-700 border-gray-200' };
  }
};

export const ListadoSeguimiento: React.FC<ListadoSeguimientoProps> = ({
  accionesProximas = [],
  accionesVencidas = [],
  loading = false,
  error = null,
  onRetry,
}) => {
  // 1. Estado de Carga (Skeleton)
  if (loading) {
    return (
      <div className="space-y-6" data-testid="listado-seguimiento-loading">
        <div className="p-6 bg-superficie rounded-md animate-pulse border border-borde min-h-[160px]" />
        <div className="p-6 bg-superficie rounded-md animate-pulse border border-borde min-h-[160px]" />
      </div>
    );
  }

  // 2. Estado de Error
  if (error) {
    return (
      <div
        role="alert"
        data-testid="listado-seguimiento-error"
        className="p-6 bg-urgencia-rojo-fondo border border-urgencia-rojo text-urgencia-rojo rounded-md space-y-3"
      >
        <p className="font-semibold text-sm">{error}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="touch-target px-4 bg-urgencia-rojo text-texto-invertido font-medium rounded-md hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-primario"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }

  // Filtrar fuera cumplidas y canceladas de las vencidas si el contrato o la API enviara alguna
  const vencidasFiltradas = accionesVencidas.filter(
    (a) => a.estado !== 'cumplida' && a.estado !== 'cancelada'
  );

  const sinAcciones = accionesProximas.length === 0 && vencidasFiltradas.length === 0;

  // 3. Estado Lista Vacía
  if (sinAcciones) {
    return (
      <div
        data-testid="listado-seguimiento-empty"
        className="p-8 text-center bg-superficie border border-dashed border-borde rounded-md"
      >
        <p className="text-texto-secundario text-sm">
          No hay acciones próximas a vencer ni vencidas pendientes de seguimiento.
        </p>
      </div>
    );
  }

  const renderItem = (accion: AccionSeguimiento, esVencida: boolean) => {
    const estadoInfo = formatEstado(accion.estado);
    // RF60: el detalle real cuelga del Plan; la jerarquia se muestra como texto.
    const detalleUrl = `/app/planes/${accion.planId}/acciones/${accion.id}`;

    return (
      <li
        key={accion.id}
        className="accion-seguimiento px-3 py-5 rounded-lg hover:bg-[#fbfafd] transition-colors flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5"
      >
        <div className="space-y-1.5 flex-1 min-w-0 [overflow-wrap:anywhere]">
          <h4 className="text-[15px] font-bold leading-6 text-marca-secundario">{accion.nombre}</h4>
          {/* Contexto secundario con una escala común y sin competir con el título. */}
          <div className="text-[13px] leading-5 text-texto-secundario flex flex-wrap items-center gap-x-1.5">
            <span className="font-semibold">{accion.organizacionNombre}</span>
            <span>&bull;</span>
            <span>{accion.programaNombre}</span>
            <span>&bull;</span>
            <span>{accion.planNombre}</span>
          </div>

          {/* Etiquetas independientes: Estado y Nivel de Urgencia */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span
              className={`inline-flex min-h-6 items-center rounded-full px-2 py-1 text-xs leading-4 font-medium ${estadoInfo.className}`}
              aria-label={`Estado: ${estadoInfo.label}`}
            >
              {estadoInfo.label}
            </span>

            <EstadoUrgencia urgencia={accion.nivelUrgencia} vencida={esVencida} className="[&]:min-h-6 [&]:px-2 [&]:py-1 [&]:text-xs [&]:leading-4 [&]:font-medium [&_svg]:size-3.5" />

            <span className="text-[13px] leading-5 text-texto-secundario sm:ml-1">
              {esVencida ? 'Venció el:' : 'Vence el:'} {accion.fechaVencimiento}
            </span>
          </div>
        </div>

        {/* Control con touch-target (mínimo 48x48 px) */}
        <div className="flex items-center justify-end">
          <a
            href={detalleUrl}
            className="touch-target shrink-0 inline-flex items-center justify-center px-4 text-[13px] font-semibold text-marca-primario bg-marca-primario-suave hover:bg-marca-primario hover:text-white rounded-lg transition-colors"
            aria-label={`Ver detalle de la acción ${accion.nombre} en ${accion.planNombre}`}
          >
            Ver detalle
          </a>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6" data-testid="listado-seguimiento">
      {/* Sección: Acciones Vencidas */}
      {vencidasFiltradas.length > 0 && (
        <section aria-labelledby="titulo-vencidas" className="space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h4 id="titulo-vencidas" className="text-xs font-bold text-urgencia-rojo flex items-center gap-2">
              <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8v5m0 4h.01M10.3 3.9 1.8 18.6A1.6 1.6 0 0 0 3.2 21h17.6a1.6 1.6 0 0 0 1.4-2.4L13.7 3.9a2 2 0 0 0-3.4 0"/></svg> Acciones Vencidas ({vencidasFiltradas.length})
            </h4>
          </div>
          <ul className="divide-y divide-[#f1eff5]">
            {vencidasFiltradas.map((accion) => renderItem(accion, true))}
          </ul>
        </section>
      )}

      {/* Sección: Acciones Próximas a Vencer */}
      {accionesProximas.length > 0 && (
        <section aria-labelledby="titulo-proximas" className="space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h4 id="titulo-proximas" className="text-xs font-bold text-marca-primario flex items-center gap-2">
              <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/></svg> Próximas a vencer ({accionesProximas.length})
            </h4>
          </div>
          <ul className="divide-y divide-[#f1eff5]">
            {accionesProximas.map((accion) => renderItem(accion, false))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default ListadoSeguimiento;
