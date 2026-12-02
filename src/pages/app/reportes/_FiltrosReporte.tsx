import { useState, useId, useEffect, useRef, type SubmitEvent } from 'react';

export interface PaisOption {
  id: string;
  nombre: string;
  codigo: string;
}

export interface OrganizacionOption {
  id: string;
  nombre: string;
  paisId: string;
}

export interface ProgramaOption {
  id: string;
  nombre: string;
}

export interface FiltrosReporteProps {
  fechaInicioDefault?: string;
  fechaTerminoDefault?: string;
  paisIdDefault?: string | null;
  organizacionIdDefault?: string | null;
  programaIdDefault?: string | null;
  indicadoresIdsDefault?: string[];
  tipoDefault?: 'interno' | 'externo';
  paises: PaisOption[];
  organizaciones: OrganizacionOption[];
  programas: ProgramaOption[];
  indicadores?: Array<{ id: string; nombre: string; unidad: string }>;
  puedeExportar?: boolean;
  hoyDefault?: string;
  actividadProgramas?: Array<{ programaId: string; paisId: string; inicio: string; termino: string }>;
}

export default function FiltrosReporte({
  fechaInicioDefault = '',
  fechaTerminoDefault = '',
  paisIdDefault = '',
  organizacionIdDefault = '',
  programaIdDefault = '',
  indicadoresIdsDefault = [],
  tipoDefault = 'interno',
  paises = [],
  organizaciones = [],
  programas = [],
  indicadores = [],
  puedeExportar = true,
  hoyDefault = `${fechaTerminoDefault.slice(0, 4)}-12-31`,
  actividadProgramas,
}: FiltrosReporteProps) {
  // El servidor resuelve el calendario del país; la isla conserva esos valores al hidratar.
  const [fechaInicio, setFechaInicio] = useState(fechaInicioDefault);
  const [fechaTermino, setFechaTermino] = useState(fechaTerminoDefault);
  const [paisId, setPaisId] = useState(paisIdDefault ?? '');
  const [organizacionId, setOrganizacionId] = useState(organizacionIdDefault ?? '');
  const [programaId, setProgramaId] = useState(programaIdDefault ?? '');
  const [indicadoresIds, setIndicadoresIds] = useState(indicadoresIdsDefault);
  const [tipo, setTipo] = useState<'interno' | 'externo'>(tipoDefault);

  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);
  const claveActual = JSON.stringify([fechaInicio, fechaTermino, paisId, organizacionId, programaId, tipo, [...indicadoresIds].sort()]);
  const [claveAplicada, setClaveAplicada] = useState(claveActual);
  const [exportable, setExportable] = useState(puedeExportar);
  const [actualizando, setActualizando] = useState(false);
  const [plantillaActiva, setPlantillaActiva] = useState<string | null>(null);
  const solicitud = useRef<AbortController | null>(null);
  const filtrosEditados = claveActual !== claveAplicada;

  function parametros() {
    const params = new URLSearchParams({ fechaInicio, fechaTermino, paisId, organizacionId, programaId, tipo });
    indicadoresIds.forEach(id => params.append('indicadoresIds', id));
    return params;
  }

  async function actualizarVista() {
    const panel = document.getElementById('reporte-preview');
    if (!panel || !fechaInicio || !fechaTermino || fechaTermino < fechaInicio) return;
    solicitud.current?.abort();
    const control = new AbortController();
    solicitud.current = control;
    setActualizando(true);
    setErrorValidacion(null);
    panel.setAttribute('aria-busy', 'true');
    panel.setAttribute('inert', '');
    const carga = document.getElementById('reporte-carga');
    if (carga) carga.hidden = false;
    try {
      const url = `/app/reportes?${parametros()}`;
      const respuesta = await fetch(url, { signal: control.signal, headers: { Accept: 'text/html' } });
      const documento = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
      const nuevo = documento.getElementById('reporte-preview');
      if (!respuesta.ok || !nuevo) throw new Error('No se pudo actualizar. Comprueba tu sesión y vuelve a intentarlo.');
      if (control.signal.aborted) return;
      panel.innerHTML = nuevo.innerHTML;
      panel.dataset.exportable = nuevo.dataset.exportable;
      setExportable(nuevo.dataset.exportable === 'true');
      setClaveAplicada(claveActual);
      window.history.replaceState(null, '', url);
    } catch (error) {
      if (!control.signal.aborted) setErrorValidacion(error instanceof Error ? error.message : 'No se pudo actualizar el reporte.');
    } finally {
      if (!control.signal.aborted) {
        setActualizando(false);
        panel.removeAttribute('aria-busy');
        panel.removeAttribute('inert');
        if (carga) carga.hidden = true;
      }
    }
  }

  useEffect(() => {
    if (!document.getElementById('reporte-preview')) return;
    solicitud.current?.abort();
    if (!filtrosEditados || !fechaInicio || !fechaTermino || fechaTermino < fechaInicio) {
      setActualizando(false);
      document.getElementById('reporte-preview')?.removeAttribute('aria-busy');
      document.getElementById('reporte-preview')?.removeAttribute('inert');
      const carga = document.getElementById('reporte-carga');
      if (carga) carga.hidden = true;
      return;
    }
    setActualizando(true);
    document.getElementById('reporte-preview')?.setAttribute('aria-busy', 'true');
    document.getElementById('reporte-preview')?.setAttribute('inert', '');
    const carga = document.getElementById('reporte-carga');
    if (carga) carga.hidden = false;
    const timer = window.setTimeout(() => { void actualizarVista(); }, 500);
    return () => { window.clearTimeout(timer); solicitud.current?.abort(); };
  }, [claveActual]);

  function fechasPeriodo(opcion: 'anio' | 'trimestre' | 'mes') {
    const [anio, mes] = hoyDefault.split('-').map(Number);
    if (!anio || !mes) return null;
    if (opcion === 'anio') return { inicio: `${anio}-01-01`, termino: hoyDefault };
    const inicio = new Date(Date.UTC(anio, opcion === 'mes' ? mes - 1 : Math.floor((mes - 1) / 3) * 3 - 3, 1));
    const termino = opcion === 'mes' ? hoyDefault : new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + 3, 0)).toISOString().slice(0, 10);
    return { inicio: inicio.toISOString().slice(0, 10), termino };
  }

  function aplicarPeriodo(opcion: 'anio' | 'trimestre' | 'mes') {
    setPlantillaActiva(null);
    const fechas = fechasPeriodo(opcion);
    if (!fechas) return;
    setFechaInicio(fechas.inicio);
    setFechaTermino(fechas.termino);
  }

  const programasCompatibles = actividadProgramas === undefined ? programas : programas.filter(programa => actividadProgramas.some(plan =>
    plan.programaId === programa.id && (!paisId || plan.paisId === paisId) && plan.inicio <= fechaTermino && plan.termino >= fechaInicio));

  function aplicarPlantilla(plantilla: string) {
    if (plantilla === 'programa' && programasCompatibles.length === 0) {
      setErrorValidacion('No hay programas con planes en este país y período. Ajusta esos filtros.'); return;
    }
    setPlantillaActiva(plantilla);
    setOrganizacionId(''); setIndicadoresIds([]);
    if (plantilla === 'programa') {
      const elegido = programasCompatibles.find(p => p.id === programaId) ?? programasCompatibles[0];
      if (!elegido) { setErrorValidacion('No hay programas con planes en este país y período. Ajusta esos filtros.'); return; }
      setProgramaId(elegido.id); setTipo('interno');
    }
    else { setProgramaId(''); setTipo(plantilla === 'ejecutivo' ? 'externo' : 'interno'); }
    if (plantilla === 'pais') setPaisId(paisId || paisIdDefault || paises[0]?.id || '');
  }

  const idInicio = useId();
  const idTermino = useId();
  const idPais = useId();
  const idOrg = useId();
  const idProg = useId();
  const idTipo = useId();
  const idIndicadores = useId();
  const incluidos = indicadoresIds.length === 0
    ? indicadores.map(({ id }) => id)
    : indicadoresIds;

  function alternarIndicador(id: string) {
    const siguientes = incluidos.includes(id)
      ? incluidos.filter((actual) => actual !== id)
      : [...incluidos, id];
    // El contrato del servidor interpreta una lista vacía como todos.
    if (siguientes.length === 0) return;
    setIndicadoresIds(siguientes.length === indicadores.length ? [] : siguientes);
  }

  // Filtrar organizaciones según el país seleccionado
  const organizacionesFiltradas = paisId
    ? organizaciones.filter((o) => o.paisId === paisId)
    : organizaciones;

  function validar(): boolean {
    if (!fechaInicio) {
      setErrorValidacion('La fecha de inicio es obligatoria.');
      return false;
    }
    if (!fechaTermino) {
      setErrorValidacion('La fecha de término es obligatoria.');
      return false;
    }
    if (fechaTermino < fechaInicio) {
      setErrorValidacion('La fecha de término no puede ser anterior a la fecha de inicio.');
      return false;
    }
    setErrorValidacion(null);
    return true;
  }

  function handlePrevisualizar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    validar();
  }

  async function handleExportarPdf() {
    if (!exportable || filtrosEditados || actualizando || descargando || !validar()) return;

    setDescargando(true);
    try {
      const params = new URLSearchParams({
        fechaInicio,
        fechaTermino,
        tipo,
      });
      // Preservar el país vacío como selección explícita de todos los países
      // autorizados; omitirlo haría que el servidor aplicara el país activo.
      params.set('paisId', paisId);
      if (organizacionId) params.set('organizacionId', organizacionId);
      if (programaId) params.set('programaId', programaId);
      indicadoresIds.forEach((id) => params.append('indicadoresIds', id));

      const url = `/app/reportes/exportar?${params.toString()}`;
      const respuesta = await fetch(url);

      if (!respuesta.ok) {
        let detalle = 'Error al generar PDF';
        try {
          const data = await respuesta.json();
          detalle = data.message || data.mensaje || detalle;
        } catch {
          // ignore
        }
        setErrorValidacion(detalle);
        return;
      }

      if (!respuesta.headers.get('content-type')?.includes('application/pdf')) {
        setErrorValidacion('No se recibió un PDF. Vuelve a iniciar sesión si la sesión expiró.');
        return;
      }

      const blob = await respuesta.blob();
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(blob);
      enlace.download = `reporte-${tipo}-${fechaInicio}-${fechaTermino}.pdf`;
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
      URL.revokeObjectURL(enlace.href);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error de conexión';
      setErrorValidacion(`Fallo en la descarga: ${msg}`);
    } finally {
      setDescargando(false);
    }
  }

  return (
    <section aria-labelledby="titulo-filtros" className="reporte-superficie p-4 md:p-6">
      <h2 id="titulo-filtros" className="text-lg font-bold text-marca-secundario">
        Parámetros del Reporte
      </h2>
      <p className="mt-1 text-sm text-texto-secundario">
        Configura el alcance; la vista previa se actualiza automáticamente.
      </p>

      <div className="reporte-plantillas" aria-label="Plantillas rápidas">
        {[
          ['pais', 'Reporte por país', 'Gestión del territorio seleccionado'],
          ['programa', 'Reporte por programa', 'Programa con planes en el período'],
          ['indicadores', 'Indicadores generales', 'Todas las métricas del territorio'],
          ['ejecutivo', 'Resumen ejecutivo', 'Cifras agregadas para compartir'],
        ].map(([id, titulo, ayuda]) => <button key={id} type="button" onClick={() => aplicarPlantilla(id)} title={ayuda} aria-pressed={plantillaActiva === id} disabled={id === 'programa' && programas.length === 0}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`reporte-preset-icono reporte-preset-${id}`}>
            {id === 'pais' ? <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/></> : id === 'programa' ? <><path d="M4 7h6l2 2h8v11H4ZM4 7V4h6l2 3"/><path d="M8 13h8M8 16h5"/></> : id === 'indicadores' ? <><path d="M4 3v17h17M8 15v-4M13 15V7M18 15v-7"/></> : <><path d="M6 3h9l4 4v14H6ZM14 3v5h5M9 12h7M9 16h7"/></>}
          </svg>
          <strong>{titulo}</strong>
        </button>)}
      </div>

      {errorValidacion && (
        <div
          role="alert"
          aria-live="polite"
          className="mt-4 rounded-xl border border-urgencia-rojo/30 bg-urgencia-rojo-fondo p-3 text-sm text-urgencia-rojo"
        >
          {errorValidacion}
        </div>
      )}

      <form method="get" action="/app/reportes" onSubmit={handlePrevisualizar} onChange={() => setPlantillaActiva(null)} className="mt-5 space-y-5">
        <fieldset className="reporte-grupo">
          <legend>Período y destinatario</legend>
          <div className="reporte-atajos" aria-label="Períodos rápidos">
            {([
              ['anio', 'Este año'], ['trimestre', 'Último trimestre completo'], ['mes', 'Este mes'],
            ] as const).map(([opcion, etiqueta]) => {
              const fechas = fechasPeriodo(opcion);
              return <button key={opcion} type="button" onClick={() => aplicarPeriodo(opcion)}
                aria-pressed={Boolean(fechas && fechas.inicio === fechaInicio && fechas.termino === fechaTermino)}>{etiqueta}</button>;
            })}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Fecha Inicio */}
            <div>
              <label htmlFor={idInicio} className="block text-xs font-semibold text-texto-secundario">
                Fecha de inicio <span className="text-urgencia-rojo">*</span>
              </label>
              <input
                type="date"
                id={idInicio}
                name="fechaInicio"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                required
                className="reporte-campo"
              />
            </div>

            {/* Fecha Término */}
            <div>
              <label htmlFor={idTermino} className="block text-xs font-semibold text-texto-secundario">
                Fecha de término <span className="text-urgencia-rojo">*</span>
              </label>
              <input
                type="date"
                id={idTermino}
                name="fechaTermino"
                value={fechaTermino}
                onChange={(e) => setFechaTermino(e.target.value)}
                required
                className="reporte-campo"
              />
            </div>

            {/* Tipo de Reporte */}
            <div className="sm:col-span-2">
              <label htmlFor={idTipo} className="block text-xs font-semibold text-texto-secundario">
                Tipo de destinatario
              </label>
              <select
                id={idTipo}
                name="tipo"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as 'interno' | 'externo')}
                className="reporte-campo"
              >
                <option value="interno">Interno (Completo institucional)</option>
                <option value="externo">Externo (Cifras agregadas para donantes)</option>
              </select>
            </div>

          </div>
        </fieldset>
        <fieldset className="reporte-grupo">
          <legend>Territorio y acompañamiento</legend>
          <div className="reporte-filtros-territorio grid gap-4">
            {/* País */}
            <div>
              <label htmlFor={idPais} className="block text-xs font-semibold text-texto-secundario">
                País (Territorio)
              </label>
              <select
                id={idPais}
                name="paisId"
                value={paisId}
                onChange={(e) => {
                  setPaisId(e.target.value);
                  setOrganizacionId('');
                }}
                className="reporte-campo"
              >
                <option value="">Todos los países autorizados</option>
                {paises.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.codigo})
                  </option>
                ))}
              </select>
            </div>

            {/* Organización */}
            <div>
              <label htmlFor={idOrg} className="block text-xs font-semibold text-texto-secundario">
                Organización
              </label>
              <select
                id={idOrg}
                name="organizacionId"
                value={organizacionId}
                onChange={(e) => setOrganizacionId(e.target.value)}
                className="reporte-campo"
              >
                <option value="">Todas las organizaciones</option>
                {organizacionesFiltradas.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Programa */}
            <div>
              <label htmlFor={idProg} className="block text-xs font-semibold text-texto-secundario">
                Programa Institucional
              </label>
              <select
                id={idProg}
                name="programaId"
                value={programaId}
                onChange={(e) => setProgramaId(e.target.value)}
                className="reporte-campo"
              >
                <option value="">Todos los programas</option>
                {programas.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
        <fieldset className="reporte-grupo">
          <legend>Métricas del reporte</legend>
          <fieldset aria-describedby={`${idIndicadores}-ayuda`} className="min-w-0">
            <legend className="text-sm font-semibold text-marca-secundario">Indicadores</legend>
            <p id={`${idIndicadores}-ayuda`} className="mt-1 text-sm text-texto-secundario">
              Marca los indicadores que quieres incluir. Debe quedar al menos uno.
            </p>
            {indicadores.length > 0 ? (
              <>
                <div className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {indicadores.map((indicador) => {
                    const incluido = incluidos.includes(indicador.id);
                    return (
                      <label key={indicador.id} data-incluido={incluido} className={`reporte-indicador ${incluido && incluidos.length === 1 ? 'cursor-default' : 'cursor-pointer'}`}>
                        <input
                          type="checkbox"
                          value={indicador.id}
                          checked={incluido}
                          disabled={incluido && incluidos.length === 1}
                          onChange={() => alternarIndicador(indicador.id)}
                          className="h-5 w-5 shrink-0 accent-marca-primario"
                        />
                        <span className="min-w-0">
                          <span className="reporte-indicador-nombre">{indicador.nombre}</span>
                          <span className="reporte-indicador-unidad">{indicador.unidad}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <p role="status" className="text-sm text-texto-secundario">
                    {incluidos.length === indicadores.length ? `Todos incluidos (${indicadores.length})` : `${incluidos.length} de ${indicadores.length} incluidos`}
                  </p>
                  <button type="button" onClick={() => setIndicadoresIds([])} disabled={indicadoresIds.length === 0} className="reporte-secundario disabled:cursor-default disabled:opacity-50">
                    Incluir todos los indicadores
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-texto-secundario">No hay indicadores disponibles.</p>
            )}
            {indicadoresIds.map((id) => <input key={id} type="hidden" name="indicadoresIds" value={id} />)}
          </fieldset>
        </fieldset>

        {/* Botones de acción accesibles para móvil y escritorio */}
        <div className="reporte-acciones flex flex-col gap-3 border-t border-borde-suave pt-4">
          <button
            type="button"
            onClick={handleExportarPdf}
            disabled={!exportable || filtrosEditados || actualizando || descargando}
            aria-busy={descargando}
            className="reporte-primario gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {descargando ? (
              <>
                <svg aria-hidden="true" className="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Generando PDF...
              </>
            ) : (
              <>
                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Exportar PDF Auditado
              </>
            )}
          </button>
        </div>
        <p className="text-sm text-texto-secundario" aria-live="polite">
          {filtrosEditados
            ? 'Actualizando filtros. El PDF estará disponible al completar la vista previa.'
            : 'El PDF utiliza los filtros de la previsualización.'}
        </p>
      </form>
    </section>
  );
}
