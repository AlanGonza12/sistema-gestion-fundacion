import {
  ESTADOS_ACCION_TERMINALES,
  type EstadoAccion,
  type Urgencia,
} from '@/lib/constants';
import { fechaLocal } from '@/lib/fechas';
import {
  calcularUrgencia,
  diasRestantes,
  estaVencida,
} from '@/modules/acciones/urgencia';

/** Datos de una Accion necesarios para presentar su seguimiento. */
export type DatosUrgenciaVista = Readonly<{
  estado: EstadoAccion;
  /** Fecha PostgreSQL DATE en formato AAAA-MM-DD. */
  fechaTermino: string | null;
  /** Zona IANA del pais de la Accion. Si falta, se conserva el respaldo UTC. */
  zonaHoraria?: string | null;
}>;

/**
 * Valores derivados que consumen consultas y vistas de seguimiento.
 *
 * Estado y urgencia permanecen como ejes independientes: el primero es un
 * dato de la Accion y la segunda se calcula en cada consulta (RF57-RF59,
 * RF90). Ninguno de estos valores derivados se persiste en la base.
 */
export type UrgenciaVista = Readonly<{
  estado: EstadoAccion;
  urgencia: Urgencia;
  vencida: boolean;
  /** Se omite en estados terminales y ante una fecha ausente o invalida. */
  diasRestantes: number | null;
}>;

/**
 * Adapta el calculo de urgencia al dia calendario del pais de la Accion.
 *
 * `instante` representa el mismo momento para todos los paises; `fechaLocal`
 * lo convierte al dia correspondiente antes de delegar las reglas a
 * acciones/urgencia.ts. Recibir el instante permite consultas consistentes y
 * pruebas deterministas sin depender de la zona horaria del navegador.
 */
export function resolverUrgenciaVista(
  datos: DatosUrgenciaVista,
  instante: Date = new Date(),
): UrgenciaVista {
  const hoyLocal = fechaLocal(datos.zonaHoraria ?? 'UTC', instante);
  const urgencia = calcularUrgencia(datos.fechaTermino, datos.estado, hoyLocal);
  const vencida = estaVencida(datos.fechaTermino, datos.estado, hoyLocal);
  const esTerminal = ESTADOS_ACCION_TERMINALES.includes(datos.estado);

  return {
    estado: datos.estado,
    urgencia,
    vencida,
    diasRestantes:
      esTerminal || datos.fechaTermino === null
        ? null
        : diasRestantes(datos.fechaTermino, hoyLocal),
  };
}
