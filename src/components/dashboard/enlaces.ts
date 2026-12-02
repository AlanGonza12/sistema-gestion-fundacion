/** Estado de navegación SSR del seguimiento, sin parámetros del directorio retirado. */
export function enlaceSeguimiento(
  actuales: URLSearchParams,
  cambios: Record<string, string | number | null> = {},
) {
  const siguientes = new URLSearchParams(actuales);
  siguientes.delete('buscar_org');
  siguientes.delete('pagina_org');
  for (const [clave, valor] of Object.entries(cambios)) {
    if (valor === null || valor === '') siguientes.delete(clave);
    else siguientes.set(clave, String(valor));
  }
  const query = siguientes.toString();
  return `/app${query ? `?${query}` : ''}#panel-trabajo`;
}
