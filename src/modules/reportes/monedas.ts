export type ValorizacionPorMoneda = { moneda: string | null; total: number | null; conValor: number; sinValor: number };

/** RF55/RF61: monedas distintas no se suman ni se convierten sin un tipo de cambio acordado. */
export function agruparValorizaciones(items: readonly { moneda: string | null; valorEstimado: number | null }[]): ValorizacionPorMoneda[] {
  const grupos = new Map<string | null, ValorizacionPorMoneda>();
  for (const item of items) {
    const moneda = item.moneda && /^[A-Z]{3}$/.test(item.moneda) ? item.moneda : null;
    const grupo = grupos.get(moneda) ?? { moneda, total: null, conValor: 0, sinValor: 0 };
    if (item.valorEstimado === null) grupo.sinValor++;
    else {
      if (!Number.isFinite(item.valorEstimado) || item.valorEstimado < 0) throw new Error('Valorización inválida');
      grupo.total = (grupo.total ?? 0) + item.valorEstimado;
      if (!Number.isFinite(grupo.total)) throw new Error('Valorización fuera del rango admitido');
      grupo.conValor++;
    }
    grupos.set(moneda, grupo);
  }
  return [...grupos.values()].sort((a, b) => (a.moneda ?? '').localeCompare(b.moneda ?? ''));
}
