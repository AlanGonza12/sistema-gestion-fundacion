/** Concurrencia acotada para no saturar PostgREST; conserva el orden de entrada. */
export async function consultarLotes<T, R>(
  lotes: T[][],
  consultar: (lote: T[]) => Promise<R[]>
): Promise<R[]> {
  const resultados: R[][] = new Array(lotes.length);
  let siguiente = 0;
  let fallo = false;
  await Promise.all(Array.from({ length: Math.min(4, lotes.length) }, async () => {
    while (!fallo && siguiente < lotes.length) {
      const indice = siguiente++;
      try { resultados[indice] = await consultar(lotes[indice]); }
      catch (error) { fallo = true; throw error; }
    }
  }));
  return resultados.flat();
}
