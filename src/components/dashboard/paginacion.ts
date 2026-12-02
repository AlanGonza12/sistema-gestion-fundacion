/** Primera, última y páginas cercanas sin generar cientos de enlaces. */
export function paginasVisibles(actual: number, total: number): Array<number | 'separador'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const inicio = actual <= 3 ? 1 : actual >= total - 2 ? total - 4 : actual - 1;
  const fin = actual <= 3 ? 5 : actual >= total - 2 ? total : actual + 1;
  const numeros = [...new Set([1, ...Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i), total])];
  const resultado: Array<number | 'separador'> = [];
  numeros.forEach((numero, indice) => {
    if (indice && numero - numeros[indice - 1] > 1) resultado.push('separador');
    resultado.push(numero);
  });
  return resultado;
}
