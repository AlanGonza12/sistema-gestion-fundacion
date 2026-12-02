import { conContexto, type Contexto } from '@/lib/contexto';

/**
 * Un nivel de la ruta de navegacion (RF19).
 *
 * La pagina declara sus migas desde el primer nivel bajo el pais; el shell
 * antepone el pais y las presenta. Ninguna pagina arma su propio breadcrumb.
 * `href` se omite en el nivel actual, que no es enlace.
 */
export type Miga = {
  etiqueta: string;
  href?: string;
};

export type MigaPresentada = {
  etiqueta: string;
  href: string | null;
  actual: boolean;
  /** En pantalla angosta se oculta tras un "…" (RNF10). */
  colapsada: boolean;
};

/** Niveles que siguen visibles en movil: el anterior, para subir, y el actual. */
const VISIBLES_EN_MOVIL = 2;

/**
 * Prepara las migas para presentarlas.
 *
 * - El pais es la raiz de la jerarquia (RF19: Pais > Organizacion > Programa >
 *   Plan > Accion). Se antepone el del registro mostrado, o el consultado si
 *   la pagina no lo indica.
 * - El ultimo nivel es la pagina actual y nunca es enlace.
 * - Los enlaces superiores conservan el Programa filtrado (RNF27).
 * - En movil solo quedan a la vista los dos ultimos niveles; el resto se
 *   colapsa para que la ruta no ocupe media pantalla (RNF10).
 */
export function presentarMigas(
  migas: readonly Miga[],
  contexto: Contexto,
  pais: { nombre: string } | null = null
): MigaPresentada[] {
  if (migas.length === 0) return [];

  const completas: Miga[] = pais ? [{ etiqueta: pais.nombre, href: '/app' }, ...migas] : [...migas];
  const total = completas.length;

  return completas.map((miga, i) => {
    const actual = i === total - 1;
    return {
      etiqueta: miga.etiqueta,
      href: !actual && miga.href ? conContexto(miga.href, contexto) : null,
      actual,
      colapsada: i < total - VISIBLES_EN_MOVIL,
    };
  });
}
