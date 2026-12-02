import { ESTADOS_COMPROMISO, type EstadoCompromiso } from '@/lib/constants';
import { estaCompromisoVencido } from '@/modules/compromisos/estado';

export function estadoVisibleCompromiso(estado: EstadoCompromiso, fecha: string, hoy?: string) {
  if (estado === ESTADOS_COMPROMISO.CUMPLIDO) return { texto: 'Cumplido', variante: 'verde' } as const;
  if (hoy && estaCompromisoVencido(estado, fecha, hoy)) return { texto: 'Vencido', variante: 'rojo' } as const;
  return { texto: 'Pendiente', variante: 'neutro' } as const;
}
