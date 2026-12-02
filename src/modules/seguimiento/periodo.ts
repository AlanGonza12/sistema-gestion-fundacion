import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

export type Periodo = { desde: string; hasta: string };

function fechaValida(valor: string | null): valor is string {
  return Boolean(valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    !Number.isNaN(Date.parse(`${valor}T12:00:00Z`)) &&
    new Date(`${valor}T12:00:00Z`).toISOString().slice(0, 10) === valor);
}

/** Compatibilidad con enlaces anuales; los rangos explícitos tienen prioridad. */
export function resolverPeriodo(params: URLSearchParams, hoy: string): { periodo: Periodo; invalido: boolean } {
  const desde = params.get('desde');
  const hasta = params.get('hasta');
  const tieneRango = params.has('desde') || params.has('hasta');
  if (fechaValida(desde) && fechaValida(hasta) && desde <= hasta) {
    return { periodo: { desde, hasta }, invalido: false };
  }
  const solicitado = params.get('anio') ?? hoy.slice(0, 4);
  const anio = /^\d{4}$/.test(solicitado) && Number(solicitado) >= 1 ? solicitado : hoy.slice(0, 4);
  return { periodo: { desde: `${anio}-01-01`, hasta: `${anio}-12-31` }, invalido: tieneRango };
}

export function rangosRapidos(hoy: string) {
  const anio = Number(hoy.slice(0, 4));
  const mes = Number(hoy.slice(5, 7));
  const iso = (a: number, m: number, dia: number) => new Date(Date.UTC(a, m, dia)).toISOString().slice(0, 10);
  return [
    { nombre: 'Este mes', desde: iso(anio, mes - 1, 1), hasta: iso(anio, mes, 0) },
    { nombre: 'Mes anterior', desde: iso(anio, mes - 2, 1), hasta: iso(anio, mes - 1, 0) },
    { nombre: 'Este año', desde: `${anio}-01-01`, hasta: `${anio}-12-31` },
  ];
}

/** Consultas acotadas, con el cliente de sesión y su RLS; nunca carga el historial completo. */
export async function obtenerDisponibilidadPeriodo(cliente: SupabaseClient<Database>, paisId: string): Promise<Periodo | null> {
  const extremos = await Promise.all((['planes', 'acciones'] as const).flatMap(tabla => [
    cliente.from(tabla).select('fecha_inicio').eq('pais_id', paisId).is('eliminado_en', null).order('fecha_inicio', { ascending: true }).limit(1),
    cliente.from(tabla).select('fecha_termino').eq('pais_id', paisId).is('eliminado_en', null).order('fecha_termino', { ascending: false }).limit(1),
  ]));
  if (extremos.some(resultado => resultado.error)) throw new Error('No se pudo consultar el período disponible');
  const inicios = [extremos[0], extremos[2]].flatMap(r => (r.data ?? []).map(fila => 'fecha_inicio' in fila ? fila.fecha_inicio : '')).filter(Boolean).sort();
  const finales = [extremos[1], extremos[3]].flatMap(r => (r.data ?? []).map(fila => 'fecha_termino' in fila ? fila.fecha_termino : '')).filter(Boolean).sort();
  return inicios.length && finales.length ? { desde: inicios[0], hasta: finales[finales.length - 1] } : null;
}
