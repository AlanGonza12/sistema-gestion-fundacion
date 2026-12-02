/** Contrato visual puro S5-T12, compartido por PDF y previsualización.
 * Unidades de página, márgenes y tipografía: puntos PDF (1/72 de pulgada).
 */
export const PLANTILLA_INSTITUCIONAL = Object.freeze({
  version: 1,
  institucion: 'Fundación Gestionar Esperanzas',
  logo: Object.freeze({
    src: '/brand/logo-reportes.png', anchoMaximo: 126, altoMaximo: 38, relleno: 8,
    // Variante sobre fondo claro: mismo tratamiento aprobado en la cabecera institucional.
    anchoOrigen: 1144, altoOrigen: 326,
    encuadre: Object.freeze({ x: 0, y: 0, ancho: 1144, alto: 326 }),
  }),
  tipografia: Object.freeze({
    familia: 'Lato',
    titulo: 19, subtitulo: 12, texto: 9, pequeno: 8, tabla: 7.5,
    interlineado: 12, interlineadoTabla: 10,
  }),
  colores: Object.freeze({
    primario: '#4c4688', oscuro: '#251c42', acento: '#199d6b',
    texto: '#251c42', secundario: '#625d72', linea: '#d8d5e5',
    fondoCabecera: '#f1eff7', papel: '#ffffff',
  }),
  pagina: Object.freeze({ ancho: 595.28, alto: 841.89, margenX: 42, margenSuperior: 88, margenInferior: 48 }),
  tabla: Object.freeze({ altoCabecera: 20, separacionCabecera: 5 }),
  titulos: Object.freeze({
    interno: 'Reporte institucional - Fundación Gestionar Esperanzas',
    externo: 'Reporte institucional agregado - Fundación Gestionar Esperanzas',
  }),
});

export type VarianteReporteVisual = keyof typeof PLANTILLA_INSTITUCIONAL.titulos;

/** Conversión independiente de pdf-lib; sin IO, estado mutable ni APIs del entorno. */
export function colorInstitucionalRgb(hex: string): readonly [number, number, number] {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Color institucional inválido');
  return [1, 3, 5].map((inicio) => parseInt(hex.slice(inicio, inicio + 2), 16) / 255) as [number, number, number];
}
