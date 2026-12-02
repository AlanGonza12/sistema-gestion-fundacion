import type { MetricasDashboard } from '@/modules/planes/queries';
import type { ResultadoSeguimiento } from './queries';

export const ACCIONES_POR_PAGINA = 8;
export type FiltrosDashboard = {
  seguimiento?: string;
  buscar?: string;
  organizacion?: string;
  programa?: string;
  estado?: string;
  urgencia?: string;
};
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ordenNombres = new Intl.Collator('es');

/** Adapta los contratos entregados sin sustituir consultas ni reglas de urgencia. */
export function presentarDashboard(
  metricas: MetricasDashboard,
  seguimiento: ResultadoSeguimiento,
  pais: { id: string; nombre: string },
  paginaSolicitada = 1,
  filtrosOTamano: FiltrosDashboard | number = {},
  tamanoSolicitado = ACCIONES_POR_PAGINA,
) {
  // Conserva el contrato de los benchmarks de main y los filtros de la nueva UI.
  const filtros = typeof filtrosOTamano === 'number' ? {} : filtrosOTamano;
  const solicitado = typeof filtrosOTamano === 'number' ? filtrosOTamano : tamanoSolicitado;
  const tamano = [8, 50, 100, 500].includes(solicitado) ? solicitado : ACCIONES_POR_PAGINA;
  const todas = [...seguimiento.vencidas, ...seguimiento.proximas]
    .filter(accion => accion.paisId === pais.id && ['no_iniciada', 'en_desarrollo'].includes(accion.estado))
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento) || ordenNombres.compare(a.nombre, b.nombre) || a.id.localeCompare(b.id));
  const organizacionesDisponibles = [...new Map(todas.map(a => [a.organizacionId, { id: a.organizacionId, nombre: a.organizacionNombre }])).values()]
    .sort((a, b) => ordenNombres.compare(a.nombre, b.nombre));
  const programasDisponibles = [...new Map(todas.map(a => [a.programaId, { id: a.programaId, nombre: a.programaNombre }])).values()]
    .sort((a, b) => ordenNombres.compare(a.nombre, b.nombre));
  const seleccion = {
    seguimiento: ['vencidas', 'proximas', 'todas'].includes(filtros.seguimiento ?? '') ? filtros.seguimiento! : 'todas',
    buscar: (filtros.buscar ?? '').trim().slice(0, 120),
    organizacion: organizacionesDisponibles.some(o => o.id === filtros.organizacion) ? filtros.organizacion! : '',
    programa: programasDisponibles.some(p => p.id === filtros.programa) ? filtros.programa! : '',
    estado: ['no_iniciada', 'en_desarrollo'].includes(filtros.estado ?? '') ? filtros.estado! : '',
    urgencia: ['rojo', 'amarillo', 'verde'].includes(filtros.urgencia ?? '') ? filtros.urgencia! : '',
  };
  const filtradas = todas.filter(a =>
    (!seleccion.buscar || normalizar([a.nombre, a.organizacionNombre, a.programaNombre, a.planNombre].join(' ')).includes(normalizar(seleccion.buscar))) &&
    (!seleccion.organizacion || a.organizacionId === seleccion.organizacion) &&
    (!seleccion.programa || a.programaId === seleccion.programa) &&
    (!seleccion.estado || a.estado === seleccion.estado) &&
    (!seleccion.urgencia || a.nivelUrgencia === seleccion.urgencia));
  const cantidades = { todas: filtradas.length, vencidas: filtradas.filter(a => a.vencida).length, proximas: filtradas.filter(a => !a.vencida).length };
  const grupo = filtradas.filter(a => seleccion.seguimiento === 'todas' || (seleccion.seguimiento === 'vencidas' ? a.vencida : !a.vencida));
  const paginas = Math.max(1, Math.ceil(grupo.length / tamano));
  const pagina = Number.isSafeInteger(paginaSolicitada)
    ? Math.min(paginas, Math.max(1, paginaSolicitada)) : 1;
  const visibles = grupo.slice((pagina - 1) * tamano, pagina * tamano);
  const organizaciones = new Map<string, { id: string; nombre: string; planesCount: number }>();
  for (const plan of metricas.planes.filter(plan => plan.esActivo)) {
    const org = organizaciones.get(plan.organizacion.id)
      ?? { id: plan.organizacion.id, nombre: plan.organizacion.nombre, planesCount: 0 };
    org.planesCount++;
    organizaciones.set(org.id, org);
  }
  const nivelUrgencia = todas.some(accion => accion.nivelUrgencia === 'rojo') ? 'rojo' as const
    : todas.some(accion => accion.nivelUrgencia === 'amarillo') ? 'amarillo' as const
    : 'verde' as const;
  return {
    metricas: { paisId: pais.id, nombrePais: pais.nombre,
      organizacionesActivas: metricas.organizacionesActivas, planesActivos: metricas.planesActivos,
      porcentajeAvance: metricas.porcentajeAvance, nivelUrgencia,
      accionesPrioritarias: todas.length,
      accionesVencidas: todas.filter(a => a.vencida).length,
      accionesProximas: todas.filter(a => !a.vencida).length,
      organizacionesList: [...organizaciones.values()].sort((a, b) => ordenNombres.compare(a.nombre, b.nombre)) },
    proximas: visibles.filter(accion => !accion.vencida),
    vencidas: visibles.filter(accion => accion.vencida),
    total: grupo.length, totalPais: todas.length, visibles: visibles.length, pagina, paginas, tamano,
    desde: grupo.length ? (pagina - 1) * tamano + 1 : 0,
    hasta: Math.min(pagina * tamano, grupo.length),
    cantidades, filtros: seleccion, organizacionesDisponibles, programasDisponibles,
  };
}
