import { ESTADOS_ACCION, URGENCIA } from '@/lib/constants';
import type { AccionResumen } from '@/modules/acciones/queries';

export const estados = {
  [ESTADOS_ACCION.NO_INICIADA]: { texto: 'No iniciada', variante: 'neutro' },
  [ESTADOS_ACCION.EN_DESARROLLO]: { texto: 'En desarrollo', variante: 'primario' },
  [ESTADOS_ACCION.CANCELADA]: { texto: 'Cancelada', variante: 'rojo' },
  [ESTADOS_ACCION.CUMPLIDA]: { texto: 'Cumplida', variante: 'verde' },
} as const;

export function seguimiento(accion: AccionResumen) {
  if (accion.estado === ESTADOS_ACCION.CUMPLIDA || accion.estado === ESTADOS_ACCION.CANCELADA) return null;
  if (accion.vencida) return { texto: 'Vencida', variante: 'rojo' } as const;
  if (accion.urgencia === URGENCIA.ROJO) return { texto: 'Vence pronto', variante: 'rojo' } as const;
  if (accion.urgencia === URGENCIA.AMARILLO) return { texto: 'Próxima a vencer', corto: 'Por vencer', variante: 'amarillo' } as const;
  return { texto: 'A tiempo', variante: 'verde' } as const;
}

// Las fechas de calendario se formatean en UTC para conservar el día registrado.
const fechaCompleta = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export function fechaTexto(valor: string | null) {
  return valor ? fechaCompleta.format(new Date(valor + 'T00:00:00Z')) : '—';
}

export function periodo(inicio: string | null, termino: string | null) {
  if (inicio === termino) return fechaTexto(inicio);
  if (inicio && termino && inicio.slice(0, 7) === termino.slice(0, 7)) {
    return `${Number(inicio.slice(8))}–${fechaTexto(termino)}`;
  }
  return `${fechaTexto(inicio)} a ${fechaTexto(termino)}`;
}
