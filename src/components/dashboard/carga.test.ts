// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configurarCargaDashboard } from './carga';

describe('Espera durante la navegación SSR del dashboard', () => {
  let desmontar: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `<main><div data-dashboard data-hoy="2026-10-28"><p data-dashboard-status role="status"></p>${['acciones','estados','resumen','graficos'].map(nombre => `<section data-loading-region="${nombre}" aria-busy="false"><div data-region-content><a href="/app">Detalle</a></div><div data-region-skeleton></div></section>`).join('')}</div></main>`;
    desmontar = configurarCargaDashboard();
  });
  afterEach(() => { desmontar(); vi.useRealTimers(); });
  function navegar(query = '?seguimiento=proximas', loader = async () => {}) {
    const controller = new AbortController();
    const event = Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      from: new URL('https://fge.test/app'), to: new URL(`https://fge.test/app${query}`),
      signal: controller.signal, navigationType: 'push', formData: undefined, loader,
    });
    document.dispatchEvent(event);
    return { event, controller };
  }
  const cargando = () => [...document.querySelectorAll('[aria-busy="true"]')].map(x => x.getAttribute('data-loading-region'));
  it('no parpadea con respuestas rápidas y carga resultados y estados al cambiar pestaña', async () => {
    const { event } = navegar();
    await vi.advanceTimersByTimeAsync(100);
    expect(cargando()).toEqual([]);
    await event.loader();
    await vi.advanceTimersByTimeAsync(500);
    expect(cargando()).toEqual([]);
    navegar();
    await vi.advanceTimersByTimeAsync(151);
    expect(cargando()).toEqual(['acciones','estados']);
    expect(document.querySelector('[data-loading-region="estados"] [data-region-content]')?.hasAttribute('inert')).toBe(true);
    expect(document.querySelector('[data-region-content]')?.hasAttribute('inert')).toBe(true);
    document.dispatchEvent(new Event('astro:after-swap'));
    expect(cargando()).toEqual([]);
    expect(document.querySelector('[inert]')).toBeNull();
  });
  it('incluye métricas y gráficos al cambiar fechas', async () => {
    navegar('?desde=2026-10-01&hasta=2026-10-31');
    await vi.advanceTimersByTimeAsync(151);
    expect(cargando()).toEqual(['acciones','estados','resumen','graficos']);
  });
  it('restaura contenido al abortar, y una cancelación vieja no borra una nueva carga', async () => {
    const anterior = navegar();
    const nueva = navegar('?desde=2026-10-01&hasta=2026-10-31');
    await vi.advanceTimersByTimeAsync(151);
    anterior.controller.abort();
    expect(cargando()).toHaveLength(4);
    nueva.controller.abort();
    expect(cargando()).toEqual([]);
  });
  it('no deja controles bloqueados si falla la carga', async () => {
    const { event } = navegar('?seguimiento=todas', async () => { throw new Error('Sin conexión'); });
    await vi.advanceTimersByTimeAsync(151);
    await expect(event.loader()).rejects.toThrow('Sin conexión');
    expect(cargando()).toEqual([]);
    expect(document.querySelector('[data-dashboard-status]')?.textContent).toBe('');
  });
});
