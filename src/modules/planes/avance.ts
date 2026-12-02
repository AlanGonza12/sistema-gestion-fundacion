import type { Database } from '@/types/database.types';

type EstadoAccion = Database['public']['Enums']['estado_accion'];

/** Cumplidas / acciones no canceladas. Sin acciones computables devuelve 0 %. */
export function calcularAvancePlan(estados: readonly EstadoAccion[]): number {
  const computables = estados.filter((estado) => estado !== 'cancelada');
  if (computables.length === 0) return 0;
  const cumplidas = computables.filter((estado) => estado === 'cumplida').length;
  return Math.round((cumplidas / computables.length) * 100);
}
