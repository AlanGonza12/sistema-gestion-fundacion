import {
  DIAS_ALERTA_AMARILLO,
  DIAS_ALERTA_ROJO,
  ESTADOS_ACCION_TERMINALES,
  URGENCIA,
  type EstadoAccion,
  type Urgencia,
} from '@/lib/constants';
import { diaCalendario } from '@/lib/fechas';

/**
 * Nivel de urgencia y condicion de vencimiento de una Accion.
 *
 * Requerimientos: RF57, RF58, RF59, RF80, RF90 · HU15, HU21.
 *
 * Dos ejes INDEPENDIENTES:
 *
 *   estado    lo asigna la persona responsable. Cuatro valores (RF38):
 *             No iniciada, En desarrollo, Cancelada, Cumplida.
 *   urgencia  la calcula el sistema a partir de la fecha de termino.
 *             Verde, amarillo o rojo.
 *
 * Una accion "En desarrollo" puede estar verde, amarilla o roja segun su
 * fecha. El documento elimino el estado "Atrasada" precisamente porque
 * mezclaba ambos ejes y permitia marcar como atrasada una accion que vencia
 * dentro de un mes.
 *
 * La urgencia NO se almacena. Si se guardara, quedaria obsoleta el dia que
 * nadie entre al sistema (RF59).
 */

/** Umbrales, en dias restantes hasta la fecha de termino. */
export function calcularUrgencia(
  fechaTermino: Date | string | null,
  estado: EstadoAccion,
  ahora: Date | string = new Date()
): Urgencia {
  // Cumplida o Cancelada: el vencimiento deja de ser relevante (RF57).
  if (ESTADOS_ACCION_TERMINALES.includes(estado)) return URGENCIA.VERDE;

  if (!fechaTermino) return URGENCIA.VERDE;
  const dias = diasRestantes(fechaTermino, ahora);
  if (dias === null) return URGENCIA.VERDE;

  // Vencida: sigue en rojo y permanece destacada hasta que cambie de estado.
  if (dias < 0) return URGENCIA.ROJO;
  if (dias <= DIAS_ALERTA_ROJO) return URGENCIA.ROJO;
  if (dias <= DIAS_ALERTA_AMARILLO) return URGENCIA.AMARILLO;
  return URGENCIA.VERDE;
}

/**
 * Condicion "Vencida" (RF80).
 *
 * Es una etiqueta derivada, no un estado: la fecha de termino ya paso y la
 * Accion no esta Cumplida ni Cancelada. Ningun usuario puede asignarla ni
 * modificarla.
 */
export function estaVencida(
  fechaTermino: Date | string | null,
  estado: EstadoAccion,
  ahora: Date | string = new Date()
): boolean {
  if (ESTADOS_ACCION_TERMINALES.includes(estado)) return false;
  if (!fechaTermino) return false;

  const dias = diasRestantes(fechaTermino, ahora);
  return dias !== null && dias < 0;
}

/**
 * Dias completos entre hoy y la fecha de termino. Negativo si ya vencio.
 *
 * Compara DIAS DE CALENDARIO, no instantes: una accion vence "el dia 20", no
 * "el dia 20 a las 00:00".
 *
 * DECISION DE ESQUEMA (Fase 0): `fecha_termino` se declara DATE en PostgreSQL,
 * nunca TIMESTAMP. Guardarla como instante desplazaria el vencimiento un dia
 * segun la zona horaria de quien consulta, que es justamente lo que RNF30
 * prohibe y lo que esta funcion evita al truncar a dia calendario.
 *
 * `ahora` deberia ser la fecha local del pais de la Accion (AAAA-MM-DD,
 * `fechaLocal` de src/lib/fechas.ts): el servidor corre en UTC y su "hoy" se
 * adelanta un dia por la tarde en los tres paises. Devuelve null ante una
 * fecha invalida.
 */
export function diasRestantes(fechaTermino: Date | string, ahora: Date | string = new Date()): number | null {
  const limite = diaCalendario(fechaTermino);
  const hoy = diaCalendario(ahora);
  if (limite === null || hoy === null) return null;
  return limite - hoy;
}

/**
 * Etiqueta de texto que acompana al color.
 *
 * RNF13 y HU21: el nivel de urgencia no puede distinguirse solo por color.
 * Toda vista que pinte el semaforo debe mostrar tambien esta etiqueta.
 */
export function etiquetaUrgencia(urgencia: Urgencia): string {
  switch (urgencia) {
    case URGENCIA.ROJO:
      return 'Requiere atención';
    case URGENCIA.AMARILLO:
      return 'Por vencer';
    case URGENCIA.VERDE:
      return 'A tiempo';
  }
}
