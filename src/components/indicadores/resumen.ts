import type { Indicador, MetaIndicadorPais } from '@/modules/indicadores/queries';

/**
 * Resumen por indicador del catalogo (RF49-RF51, RF85) · S3-T10.
 *
 * El catalogo es cerrado y la unidad es la misma en los tres paises, por eso
 * las metas y resultados de distintas Acciones se pueden sumar. Las
 * Acciones con meta pero sin resultado todavia cuentan en la meta y se
 * informan aparte: un resultado vacio no es un cero.
 */
export type ResumenIndicador = {
  id: string;
  nombre: string;
  unidad: string;
  acciones: number;
  meta: number;
  resultado: number;
  sinResultado: number;
  /** Resultado sobre meta, de 0 a 100; null si no hay meta. */
  porcentaje: number | null;
};

export function resumirIndicadores(catalogo: Indicador[], metas: MetaIndicadorPais[]): ResumenIndicador[] {
  return catalogo.map((indicador) => {
    const propias = metas.filter((m) => m.indicador_id === indicador.id);
    const meta = propias.reduce((total, m) => total + Number(m.meta), 0);
    const resultado = propias.reduce((total, m) => total + Number(m.resultado ?? 0), 0);
    return {
      id: indicador.id,
      nombre: indicador.nombre,
      unidad: indicador.unidad,
      acciones: propias.length,
      meta,
      resultado,
      sinResultado: propias.filter((m) => m.resultado === null).length,
      porcentaje: meta > 0 ? Math.min(100, Math.round((resultado / meta) * 100)) : null,
    };
  });
}
