/**
 * Fechas de calendario por pais (RNF30).
 *
 * Las fechas limite son DATE en PostgreSQL y llegan como texto AAAA-MM-DD.
 * `new Date('2026-10-06')` las interpreta como medianoche UTC, y leidas con
 * la hora local del equipo pueden caer en el dia anterior: una Accion que
 * vence hoy aparece vencida. Aqui se tratan como dias de calendario, y el
 * "hoy" se calcula en la zona horaria del pais del registro, no en la del
 * servidor (Vercel corre en UTC, adelantado a los tres paises).
 */

const MS_DIA = 24 * 60 * 60 * 1000;
const FECHA_CALENDARIO = /^(\d{4})-(\d{2})-(\d{2})$/;

// Solo se reutiliza el formato, nunca fechas calculadas ni datos de sesión.
const formatosFecha = new Map<string, Intl.DateTimeFormat>();

/** Fecha de hoy (AAAA-MM-DD) en la zona horaria del pais (RF07, RNF30). */
export function fechaLocal(zonaHoraria: string, instante: Date = new Date()): string {
  let formato = formatosFecha.get(zonaHoraria);
  if (!formato) {
    formato = new Intl.DateTimeFormat('en-CA', {
      timeZone: zonaHoraria, year: 'numeric', month: '2-digit', day: '2-digit',
    });
    // Cota de memoria incluso si se reciben muchas zonas IANA válidas.
    if (formatosFecha.size >= 32) formatosFecha.clear();
    formatosFecha.set(zonaHoraria, formato);
  }
  return formato.format(instante);
}

/**
 * Fecha de hoy en el pais de un registro, con los paises que el shell ya
 * cargo en `Astro.locals.paises`. Si el pais no esta entre ellos (desactivado),
 * se usa UTC: a lo mas adelanta un dia el destacado, nunca lo oculta.
 */
export function hoyEnPais(
  paises: readonly { id: string; zonaHoraria: string }[],
  paisId: string,
  instante: Date = new Date(),
): string {
  const zona = paises.find((p) => p.id === paisId)?.zonaHoraria ?? 'UTC';
  return fechaLocal(zona, instante);
}

/**
 * Numero de dia de calendario. El texto AAAA-MM-DD se lee por componentes,
 * sin pasar por zona horaria; un `Date` se toma por su dia local, que es lo
 * que se ve en pantalla. Devuelve null ante una fecha invalida.
 */
export function diaCalendario(valor: Date | string): number | null {
  if (typeof valor === 'string') {
    const partes = FECHA_CALENDARIO.exec(valor);
    if (partes) return Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])) / MS_DIA;
  }
  const fecha = typeof valor === 'string' ? new Date(valor) : valor;
  if (Number.isNaN(fecha.getTime())) return null;
  return Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / MS_DIA;
}
