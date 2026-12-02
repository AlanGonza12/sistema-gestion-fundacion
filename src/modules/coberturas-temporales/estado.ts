import { ESTADOS_COBERTURA, type EstadoCobertura } from '@/lib/constants';

/**
 * Situacion de una cobertura temporal, calculada y nunca almacenada.
 *
 * La base decide si el Coordinador puede escribir (tiene_cobertura_vigente,
 * migracion 0011). Esto solo etiqueta la fila para la pantalla, con la
 * misma regla: vigente mientras `hoy` este entre `desde` y `hasta`
 * inclusive (RF07), caducada cuando `hasta` ya paso, revocada si se marco
 * `revocada_en` (RF66). Una extendida sigue vigente: se distingue para que
 * quede a la vista que hubo un termino anterior (RF66).
 *
 * `hoy` es la fecha local del pais cubierto, en formato AAAA-MM-DD: las
 * fechas son dias de calendario y se comparan como texto (RNF30).
 */
export type CoberturaParaEstado = {
  desde: string;
  hasta: string;
  hasta_anterior: string | null;
  revocada_en: string | null;
};

export const ESTADO_COBERTURA_FUTURA = 'programada' as const;

export type EstadoCoberturaCalculado = EstadoCobertura | typeof ESTADO_COBERTURA_FUTURA;

export function calcularEstadoCobertura(
  cobertura: CoberturaParaEstado,
  hoy: string
): EstadoCoberturaCalculado {
  if (cobertura.revocada_en) return ESTADOS_COBERTURA.REVOCADA;
  if (cobertura.hasta < hoy) return ESTADOS_COBERTURA.CADUCADA;
  if (cobertura.desde > hoy) return ESTADO_COBERTURA_FUTURA;
  if (cobertura.hasta_anterior) return ESTADOS_COBERTURA.EXTENDIDA;
  return ESTADOS_COBERTURA.VIGENTE;
}

/** Una cobertura que todavia puede extenderse o revocarse. */
export function coberturaModificable(cobertura: CoberturaParaEstado, hoy: string): boolean {
  const estado = calcularEstadoCobertura(cobertura, hoy);
  return estado !== ESTADOS_COBERTURA.REVOCADA && estado !== ESTADOS_COBERTURA.CADUCADA;
}

/** Fecha de hoy (AAAA-MM-DD) en la zona horaria del pais (RF07); vive en src/lib/fechas.ts. */
export { fechaLocal } from '@/lib/fechas';
