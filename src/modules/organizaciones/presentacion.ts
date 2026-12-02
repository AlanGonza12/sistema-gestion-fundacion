import { TIPOS_ORGANIZACION, TIPOS_TELEFONO, TITULARES_CONTACTO } from '@/lib/constants';

/**
 * Textos visibles de los valores almacenados de una Organizacion.
 *
 * Un solo lugar para el formulario, el listado y la ficha: la base guarda
 * `comedor_solidario_merendero` y la persona debe leer "Comedor solidario o
 * merendero" (RF24).
 */
export const ETIQUETA_TIPO_ORGANIZACION: Record<string, string> = {
  [TIPOS_ORGANIZACION.COMEDOR_MERENDERO]: 'Comedor solidario o merendero',
  [TIPOS_ORGANIZACION.CENTRO_COMUNITARIO]: 'Centro comunitario',
  [TIPOS_ORGANIZACION.EMPRENDIMIENTO_UV]: 'Emprendimiento UV+',
  [TIPOS_ORGANIZACION.OTRA]: 'Otra',
};

/** Titular de un telefono o correo (RF22). */
export const ETIQUETA_TITULAR: Record<string, string> = {
  [TITULARES_CONTACTO.PERSONA_RESPONSABLE]: 'Persona responsable',
  [TITULARES_CONTACTO.REPRESENTANTE_LEGAL]: 'Representante legal',
  [TITULARES_CONTACTO.ORGANIZACION]: 'La Organización',
};

/** Tipo de linea telefonica (RF22). */
export const ETIQUETA_TIPO_TELEFONO: Record<string, string> = {
  [TIPOS_TELEFONO.MOVIL]: 'Móvil',
  [TIPOS_TELEFONO.FIJO]: 'Fijo',
};

/** Opciones para un Selector a partir de un mapa de etiquetas. */
export function opcionesDe(etiquetas: Record<string, string>) {
  return Object.entries(etiquetas).map(([valor, etiqueta]) => ({ valor, etiqueta }));
}
