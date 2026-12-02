// Mejora progresiva: GET y POST conservan su funcionamiento sin JavaScript.
let pendiente = false;

async function actualizar(url: URL, formulario?: HTMLFormElement) {
  const raiz = document.querySelector<HTMLElement>('[data-cotizaciones]');
  if (!raiz || pendiente) return;
  const escritura = formulario?.matches('[data-guardar-cotizacion]');
  const datos = escritura && formulario ? new FormData(formulario) : undefined;
  const abiertas = Array.from(raiz.querySelectorAll<HTMLDetailsElement>('details[open]')).map(detalle => detalle.closest('article')?.id);
  const foco = escritura ? formulario?.querySelector<HTMLInputElement>('[name="cotizacionId"]')?.value : undefined;
  const desplazamiento = window.scrollY;
  pendiente = true;
  raiz.setAttribute('aria-busy', 'true');
  const estado = raiz.querySelector<HTMLElement>('[data-cotizaciones-estado]');
  if (estado) estado.textContent = escritura ? 'Guardando estado…' : 'Cargando solicitudes…';
  const controles = raiz.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input, select, button');
  controles.forEach(control => { control.disabled = true; });
  try {
    const respuesta = await fetch(url, { method: escritura ? 'POST' : 'GET', body: datos, headers: { Accept: 'text/html' } });
    const documento = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
    // Una navegación a otro módulo puede terminar antes que esta consulta.
    if (!raiz.isConnected) return;
    const nueva = documento.querySelector<HTMLElement>('[data-cotizaciones]');
    if (!nueva) {
      if (respuesta.redirected) { window.location.assign(respuesta.url); return; }
      throw new Error('Respuesta no disponible');
    }
    raiz.replaceChildren(...Array.from(nueva.childNodes));
    for (const id of abiertas) {
      const detalle = id ? document.getElementById(id)?.querySelector('details') : null;
      if (detalle) detalle.open = true;
    }
    history.pushState(null, '', respuesta.url);
    if (foco) document.getElementById(`estado-${foco}`)?.focus({ preventScroll: true });
    else if (formulario) raiz.querySelector<HTMLInputElement>('[name="busqueda"]')?.focus({ preventScroll: true });
    else { const titulo = raiz.querySelector<HTMLElement>('.cotizaciones-lista-titulo h2'); titulo?.setAttribute('tabindex', '-1'); titulo?.focus({ preventScroll: true }); }
    window.scrollTo({ top: desplazamiento, behavior: 'instant' });
  } catch {
    const error = raiz.querySelector<HTMLElement>('[data-cotizaciones-error]');
    if (error) {
      error.hidden = false;
      error.textContent = escritura
        ? 'No se pudo confirmar el cambio. Recarga la bandeja para comprobar el estado antes de volver a guardarlo.'
        : 'No se pudo cargar la bandeja. Revisa tu conexión e intenta filtrar nuevamente.';
    }
    if (estado) estado.textContent = '';
  } finally {
    pendiente = false;
    raiz.removeAttribute('aria-busy');
    controles.forEach(control => { control.disabled = false; });
  }
}

// Captura antes del ClientRouter de Astro; el módulo actualiza su propia región.
document.addEventListener('submit', evento => {
  const formulario = evento.target;
  if (!(formulario instanceof HTMLFormElement) || !formulario.matches('[data-filtros-cotizaciones], [data-guardar-cotizacion]')) return;
  evento.preventDefault();
  const url = new URL(formulario.action || window.location.href);
  if (formulario.matches('[data-filtros-cotizaciones]')) url.search = new URLSearchParams(Array.from(new FormData(formulario), ([clave, valor]) => [clave, String(valor)])).toString();
  void actualizar(url, formulario);
}, true);

document.addEventListener('click', evento => {
  if (!(evento instanceof MouseEvent) || evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
  const enlace = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('[data-enlace-bandeja]') : null;
  if (!enlace) return;
  evento.preventDefault();
  void actualizar(new URL(enlace.href));
}, true);
window.addEventListener('popstate', () => { if (document.querySelector('[data-cotizaciones]')) window.location.reload(); });
