import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { resolverPeriodo } from '@/modules/seguimiento/periodo';

/** El router conserva SSR/RLS; este módulo solo representa la espera y el scroll del panel. */
export function configurarCargaDashboard() {
  let version = 0;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let scrollPendiente: number | undefined;
  const posiciones = new Map<string, number>();
  const limpiar = () => {
    clearTimeout(temporizador);
    document.querySelectorAll<HTMLElement>('[data-loading-region]').forEach(region => {
      region.setAttribute('aria-busy', 'false');
      region.querySelector<HTMLElement>('[data-region-content]')?.removeAttribute('inert');
    });
    const estado = document.querySelector('[data-dashboard-status]');
    if (estado) estado.textContent = '';
  };
  const preparar = (evento: Event) => {
    const event = evento as TransitionBeforePreparationEvent;
    const raiz = document.querySelector<HTMLElement>('[data-dashboard]');
    if (!raiz || event.from.pathname !== '/app' || event.to.pathname !== '/app' || event.formData) return;
    limpiar();
    const actual = ++version;
    const hoy = raiz.dataset.hoy!;
    const anterior = resolverPeriodo(event.from.searchParams, hoy).periodo;
    const siguiente = resolverPeriodo(event.to.searchParams, hoy).periodo;
    const cambiaPeriodo = anterior.desde !== siguiente.desde || anterior.hasta !== siguiente.hasta;
    const main = raiz.closest('main');
    posiciones.set(event.from.href, main?.scrollTop ?? 0);
    if (posiciones.size > 50) posiciones.delete(posiciones.keys().next().value!);
    scrollPendiente = event.navigationType === 'traverse' ? posiciones.get(event.to.href) ?? 0 : main?.scrollTop ?? 0;
    const selector = raiz.querySelector<HTMLDetailsElement>('#selector-periodo');
    if (selector) selector.open = false;
    temporizador = setTimeout(() => {
      if (event.signal.aborted || actual !== version) return;
      raiz.querySelectorAll<HTMLElement>('[data-loading-region]').forEach(region => {
        if (!cambiaPeriodo && !['acciones', 'estados'].includes(region.dataset.loadingRegion ?? '')) return;
        region.setAttribute('aria-busy', 'true');
        region.querySelector<HTMLElement>('[data-region-content]')?.setAttribute('inert', '');
      });
      const estado = raiz.querySelector('[data-dashboard-status]');
      if (estado) estado.textContent = 'Actualizando el dashboard…';
    }, 150);
    event.signal.addEventListener('abort', () => { if (actual === version) limpiar(); }, { once: true });
    const cargar = event.loader;
    event.loader = async () => {
      try { await cargar(); }
      catch (error) { if (actual === version) limpiar(); throw error; }
      finally {
        if (actual === version) {
          clearTimeout(temporizador);
          if (event.defaultPrevented || event.signal.aborted) limpiar();
        }
      }
    };
  };
  const antesIntercambio = (evento: Event) => {
    const event = evento as TransitionBeforeSwapEvent;
    // No permite que el navegador anuncie una carga anterior en el documento entrante.
    event.newDocument.querySelectorAll('[data-loading-region]').forEach(region => region.setAttribute('aria-busy', 'false'));
  };
  const despuesIntercambio = () => {
    limpiar();
    const main = document.querySelector('[data-dashboard]')?.closest('main');
    if (main && scrollPendiente !== undefined) main.scrollTop = scrollPendiente;
    scrollPendiente = undefined;
  };
  document.addEventListener('astro:before-preparation', preparar);
  document.addEventListener('astro:before-swap', antesIntercambio);
  document.addEventListener('astro:after-swap', despuesIntercambio);
  window.addEventListener('pageshow', limpiar);
  return () => {
    limpiar();
    document.removeEventListener('astro:before-preparation', preparar);
    document.removeEventListener('astro:before-swap', antesIntercambio);
    document.removeEventListener('astro:after-swap', despuesIntercambio);
    window.removeEventListener('pageshow', limpiar);
  };
}
