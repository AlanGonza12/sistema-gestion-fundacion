import { ESTADOS_COMPROMISO, type EstadoCompromiso } from '@/lib/constants';

/**
 * Determina si un compromiso está vencido visualmente (RF82).
 * Solo los compromisos Pendientes cuya fecha límite ya pasó se consideran vencidos.
 */
export function estaCompromisoVencido(
  estado: EstadoCompromiso | string,
  fechaLimite: string,
  hoy: string
): boolean {
  return estado === ESTADOS_COMPROMISO.PENDIENTE && fechaLimite < hoy;
}