import { describe, expect, it } from 'vitest';
import type { MetricasDashboard } from '@/modules/planes/queries';
import type { AccionSeguimiento } from './queries';
import { presentarDashboard } from './dashboard';

const metricas: MetricasDashboard = {
  paisId: 'chile', organizacionesActivas: 20, organizacionesHistoricas: 0,
  planesActivos: 120, planesHistoricos: 0, porcentajeAvance: 25, planes: [],
};
const pais = { id: 'chile', nombre: 'Chile' };
const accion = (i: number, paisId = 'chile'): AccionSeguimiento => ({
  id: String(i), paisId, nombre: `Acción ${i}`, fechaVencimiento: '2026-10-18',
  estado: 'en_desarrollo', nivelUrgencia: 'rojo', vencida: true, diasRestantes: -1,
  zonaHoraria: 'America/Santiago', organizacionId: 'o', organizacionNombre: 'Organización',
  programaId: 'g', programaNombre: 'Programa', planId: 'p', planNombre: 'Plan', hrefDetalle: '/app/planes/p/acciones/a',
});

describe('integración territorial del Dashboard', () => {
  it('pagina 700 filas en grupos de ocho sin perder ni repetir IDs', () => {
    const seguimiento = { proximas: [], vencidas: Array.from({ length: 700 }, (_, i) => accion(i)) };
    const primera = presentarDashboard(metricas, seguimiento, pais);
    const paginas = Array.from({ length: primera.paginas }, (_, i) => presentarDashboard(metricas, seguimiento, pais, i + 1));
    expect([primera.total, primera.visibles, primera.paginas, paginas.at(-1)?.visibles]).toEqual([700, 8, 88, 4]);
    expect(new Set(paginas.flatMap(p => p.vencidas.map(a => a.id))).size).toBe(700);
  });
  it('busca en todo el conjunto antes de paginar e ignora tildes', () => {
    const vencidas = Array.from({ length: 50 }, (_, i) => accion(i));
    vencidas.push({ ...accion(99), nombre: 'Reunión de evaluación' });
    const resultado = presentarDashboard(metricas, { proximas: [], vencidas }, pais, 10, { buscar: 'reunion de evaluacion' });
    expect(resultado.total).toBe(1);
    expect(resultado.pagina).toBe(1);
    expect(resultado.vencidas[0].id).toBe('99');
  });
  it('mantiene los contadores de pestañas y aplica los filtros combinados', () => {
    const proximas = [{ ...accion(2), vencida: false, nivelUrgencia: 'amarillo' as const }];
    const resultado = presentarDashboard(metricas, { proximas, vencidas: [accion(1)] }, pais, 1,
      { seguimiento: 'proximas', organizacion: 'o', programa: 'g', estado: 'en_desarrollo' });
    expect(resultado.cantidades).toEqual({ todas: 2, vencidas: 1, proximas: 1 });
    expect(resultado.total).toBe(1);
    expect(resultado.proximas[0].id).toBe('2');
    expect(resultado.metricas.nivelUrgencia).toBe('rojo');
  });
  it('excluye acciones terminadas y conserva un estado vacío válido', () => {
    const resultado = presentarDashboard(metricas, { proximas: [{ ...accion(1), estado: 'cumplida' }], vencidas: [accion(2)] }, pais, 1, { urgencia: 'verde' });
    expect(resultado.totalPais).toBe(1);
    expect([resultado.total, resultado.desde, resultado.hasta, resultado.paginas]).toEqual([0, 0, 0, 1]);
  });
  it('excluye otros países y mantiene la urgencia aunque el rojo esté en otra página', () => {
    const proximas = Array.from({ length: 500 }, (_, i) => ({ ...accion(i), vencida: false, nivelUrgencia: 'amarillo' as const }));
    const resultado = presentarDashboard(metricas, { proximas, vencidas: [accion(501), accion(502, 'argentina')] }, pais, 2);
    expect(resultado.total).toBe(501);
    expect(resultado.metricas.nivelUrgencia).toBe('rojo');
    expect([...resultado.proximas, ...resultado.vencidas].every(a => a.paisId === pais.id)).toBe(true);
  });
  it('conserva tamaños de benchmark y rechaza valores manipulados', () => {
    const seguimiento = { proximas: [], vencidas: Array.from({ length: 700 }, (_, i) => accion(i)) };
    expect(presentarDashboard(metricas, seguimiento, pais, 1, 500).visibles).toBe(500);
    expect(presentarDashboard(metricas, seguimiento, pais, 2, 500).visibles).toBe(200);
    expect(presentarDashboard(metricas, seguimiento, pais, 1, Infinity).visibles).toBe(8);
    expect(presentarDashboard(metricas, seguimiento, pais, 1, { buscar: 'Acción' }, 50).visibles).toBe(50);
  });
  it.each([NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('normaliza una página inválida: %s', pagina => {
    expect(presentarDashboard(metricas, { proximas: [], vencidas: [] }, pais, pagina).pagina).toBe(1);
  });
});
