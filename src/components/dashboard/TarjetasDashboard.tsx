import React from 'react';

export interface MetricasDashboard {
  paisId: string;

  nombrePais: string;

  organizacionesActivas: number;

  planesActivos: number;

  porcentajeAvance: number;
  accionesPrioritarias?: number;
  accionesVencidas?: number;
  accionesProximas?: number;

  organizacionesList: Array<{
    id: string;
    nombre: string;
    planesCount: number;
  }>;
}

interface TarjetasDashboardProps {
  mostrarOrganizaciones?: boolean;
  metricas?: MetricasDashboard | null;

  loading?: boolean;

  error?: string | null;

  /**
   * Se utiliza únicamente para presentar el nombre
   * del contexto en el estado vacío.
   *
   * El contexto territorial real se conserva en cookie.
   */
  currentPais: string;

  onRetry?: () => void;
}

export const TarjetasDashboard:
  React.FC<TarjetasDashboardProps> = ({
    metricas,
    loading = false,
    error = null,
    currentPais,
    onRetry,
    mostrarOrganizaciones = true,
  }) => {
    /* -------------------------------------------------------------- */
    /* Carga                                                          */
    /* -------------------------------------------------------------- */

    if (loading) {
      return (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          data-testid="loading-skeleton"
        >
          {[1, 2, 3].map(
            (i) => (
              <div
                key={i}
                className="min-h-[140px] animate-pulse rounded-md border border-borde bg-superficie p-6"
              />
            )
          )}
        </div>
      );
    }

    /* -------------------------------------------------------------- */
    /* Error                                                          */
    /* -------------------------------------------------------------- */

    if (error) {
      return (
        <div
          role="alert"
          data-testid="dashboard-error"
          className="space-y-3 rounded-md border border-urgencia-rojo bg-urgencia-rojo-fondo p-6 text-urgencia-rojo"
        >
          <p
            className="text-sm font-semibold"
          >
            {error}
          </p>

          {onRetry && (
            <button
              onClick={
                onRetry
              }
              className="touch-target rounded-md bg-urgencia-rojo px-4 font-medium text-texto-invertido hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-primario"
            >
              Reintentar
            </button>
          )}
        </div>
      );
    }

    /* -------------------------------------------------------------- */
    /* Sin datos                                                      */
    /* -------------------------------------------------------------- */

    if (
      !metricas ||
      (
        metricas.organizacionesActivas ===
          0 &&
        metricas.planesActivos ===
          0
      )
    ) {
      return (
        <div
          data-testid="dashboard-empty"
          className="rounded-md border border-dashed border-borde bg-superficie p-8 text-center"
        >
          <p
            className="text-sm text-texto-secundario"
          >
            No hay organizaciones ni planes activos registrados para el país seleccionado ({currentPais}).
          </p>
        </div>
      );
    }

    /* -------------------------------------------------------------- */
    /* Métricas                                                       */
    /* -------------------------------------------------------------- */

    return (
      <div
        className="space-y-6"
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {[
            { titulo: 'Organizaciones activas', valor: metricas.organizacionesActivas, testid: 'metric-orgs', href: '/app/organizaciones', etiqueta: `Ver organizaciones activas de ${metricas.nombrePais}`, color: '#159b70', fondo: '#e9f8f1', icono: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0' },
            { titulo: 'Planes de intervención activos', valor: metricas.planesActivos, testid: 'metric-planes', href: '/app/planes', etiqueta: `Ver planes activos de ${metricas.nombrePais}`, color: '#089eb7', fondo: '#e7f7fa', icono: 'M9 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4 M9 3h6v4H9z M8 12h8 M8 17h5' },
            ...(metricas.accionesPrioritarias !== undefined ? [
              { titulo: 'Acciones prioritarias', valor: metricas.accionesPrioritarias, testid: 'metric-prioritarias', href: '/app?vista=acciones&seguimiento=todas#panel-trabajo', etiqueta: 'Ver todas las acciones prioritarias', color: '#d82574', fondo: '#fff0f6', icono: 'M9 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4 M9 3h6v4H9z M8 13l2 2 5-5' },
              { titulo: 'Acciones vencidas', valor: metricas.accionesVencidas ?? 0, testid: 'metric-vencidas', href: '/app?vista=acciones&seguimiento=vencidas#panel-trabajo', etiqueta: 'Revisar acciones vencidas', color: '#dc4747', fondo: '#fff0ef', icono: 'M12 8v5 M12 17h.01 M10.3 3.9 1.8 18.6A1.6 1.6 0 0 0 3.2 21h17.6a1.6 1.6 0 0 0 1.4-2.4L13.7 3.9a2 2 0 0 0-3.4 0' },
            ] : []),
            { titulo: 'Avance del país', valor: `${metricas.porcentajeAvance}%`, testid: 'metric-avance', href: '/app/indicadores', etiqueta: 'Ver indicadores del territorio', color: '#a66b06', fondo: '#fff5dc', icono: 'M3 3v18h18 M7 14l4-4 4 3 6-8 M17 5h4v4' },
            ...(metricas.accionesProximas !== undefined ? [{ titulo: 'Próximas a vencer', valor: metricas.accionesProximas, testid: 'metric-proximas', href: '/app?vista=acciones&seguimiento=proximas#panel-trabajo', etiqueta: 'Ver acciones próximas a vencer', color: '#514390', fondo: '#f0edf9', icono: 'M12 8v4l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0' }] : []),
          ].map(tarjeta => (
            <article key={tarjeta.testid} className="flex min-h-[136px] flex-col rounded-2xl border border-[#eeecf4] bg-white p-4 shadow-[0_3px_18px_rgba(47,39,83,0.035)]">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm" style={{ backgroundColor: tarjeta.color }}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-6"><path d={tarjeta.icono} /></svg>
                </span>
                <div className="min-w-0 [overflow-wrap:anywhere]"><p className="text-2xl font-bold leading-none tracking-tight" style={{ color: tarjeta.color }} data-testid={tarjeta.testid}>{tarjeta.valor}</p><h3 className="mt-2 text-xs font-bold leading-4 text-marca-secundario">{tarjeta.titulo}</h3></div>
              </div>
              <a href={tarjeta.href} aria-label={tarjeta.etiqueta} className="touch-target mt-auto inline-flex items-center gap-2 self-start text-xs font-bold text-[#12734f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-primario">Ver detalle <span aria-hidden="true">→</span></a>
            </article>
          ))}
        </div>
        {/* ---------------------------------------------------------- */}
        {/* Resumen de Organizaciones                                  */}
        {/* ---------------------------------------------------------- */}

        {
          mostrarOrganizaciones && metricas
            .organizacionesList
            .length >
            0 && (
            <section
              aria-label="Detalle de organizaciones"
              className="rounded-md border border-borde bg-superficie p-5"
            >
              <h2
                className="mb-3 text-base font-semibold text-texto"
              >
                Resumen de Organizaciones ({metricas.nombrePais})
              </h2>

              <ul
                className="divide-y divide-borde"
              >
                {
                  metricas.organizacionesList.map(
                    (
                      org
                    ) => (
                      <li
                        key={
                          org.id
                        }
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <span
                          className="min-w-0 text-sm font-medium text-texto [overflow-wrap:anywhere]"
                        >
                          {
                            org.nombre
                          }
                        </span>

                        <a
                          href={`/app/organizaciones/${org.id}`}
                          className="touch-target inline-flex shrink-0 items-center justify-center text-xs font-semibold text-marca-primario hover:underline"
                        >
                          {
                            org.planesCount
                          }{' '}

                          {
                            org.planesCount ===
                            1
                              ? 'Plan'
                              : 'Planes'
                          }
                        </a>
                      </li>
                    )
                  )
                }
              </ul>
            </section>
          )
        }
      </div>
    );
  };

export default TarjetasDashboard;
