import type { Donacion } from './queries';
import type { DonacionInput } from './schemas';

export const ETIQUETAS_ESTADO = { comprometida: 'Comprometida', recibida: 'Recibida', entregada: 'Entregada', cerrada: 'Cerrada' } as const;
export const ETIQUETAS_TIPO = { dinero: 'Dinero', producto: 'Producto', servicio: 'Servicio', insumos: 'Insumos', otro: 'Otro' } as const;
export const ETIQUETAS_RESPALDO = { comprobante: 'Comprobante', acta_entrega: 'Acta de entrega', certificado: 'Certificado', fotografia: 'Fotografía' } as const;
export const opciones = (etiquetas: Record<string, string>) => Object.entries(etiquetas).map(([valor, etiqueta]) => ({ valor, etiqueta }));

export function valoresFormulario(d: Donacion): DonacionInput {
  return {
    organizacionId: d.organizacion_id, programaId: d.programa_id, fecha: d.fecha,
    donante: d.donante, tipoDonante: d.tipo_donante, origen: d.origen ?? '',
    tipo: d.tipo, descripcion: d.descripcion, cantidad: d.cantidad, unidad: d.unidad,
    valorEstimado: d.valor_estimado, moneda: d.moneda, metodoValorizacion: d.metodo_valorizacion, estado: d.estado,
  };
}

/** Mantiene el código registrado, incluso monedas no admitidas por Intl. Sin conversión. */
export function valorDonacion(d: Pick<Donacion, 'valor_estimado' | 'moneda'>): string {
  return d.valor_estimado === null ? 'Sin valorización' : `${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 20 }).format(d.valor_estimado)} ${d.moneda ?? ''}`.trim();
}
