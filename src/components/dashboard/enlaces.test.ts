import { describe, expect, it } from 'vitest';
import { enlaceSeguimiento } from './enlaces';

describe('navegación SSR del seguimiento', () => {
  it('cambia pestaña conservando año y filtros y reinicia página', () => {
    const url = new URL(enlaceSeguimiento(new URLSearchParams('anio=2025&estado=en_desarrollo&pagina=3'), { seguimiento: 'vencidas', pagina: null }), 'http://localhost');
    expect(url.searchParams.get('anio')).toBe('2025');
    expect(url.searchParams.get('estado')).toBe('en_desarrollo');
    expect(url.searchParams.get('seguimiento')).toBe('vencidas');
    expect(url.searchParams.has('pagina')).toBe(false);
    expect(url.hash).toBe('#panel-trabajo');
  });
  it('pagina sin perder búsqueda, caracteres especiales o tamaño de página', () => {
    const params = new URLSearchParams({ anio: '2024', buscar: 'Reunión & diagnóstico', porPagina: '50', seguimiento: 'todas' });
    const url = new URL(enlaceSeguimiento(params, { pagina: 2 }), 'http://localhost');
    expect(url.searchParams.get('buscar')).toBe('Reunión & diagnóstico');
    expect(url.searchParams.get('porPagina')).toBe('50');
    expect(url.searchParams.get('pagina')).toBe('2');
    expect(url.searchParams.get('anio')).toBe('2024');
  });
  it('limpia filtros sin cambiar el período ni la pestaña', () => {
    const url = new URL(enlaceSeguimiento(new URLSearchParams('anio=2025&seguimiento=proximas&estado=no_iniciada&urgencia=rojo&pagina=4'), { estado: null, urgencia: null, pagina: null }), 'http://localhost');
    expect(url.search).toBe('?anio=2025&seguimiento=proximas');
    expect(url.hash).toBe('#panel-trabajo');
  });
  it('descarta parámetros históricos del directorio de organizaciones sin alterar el original', () => {
    const params = new URLSearchParams('buscar_org=Comedor&pagina_org=2');
    expect(enlaceSeguimiento(params)).toBe('/app#panel-trabajo');
    expect(params.get('pagina_org')).toBe('2');
  });
});
