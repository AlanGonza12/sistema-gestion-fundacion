import { describe, expect, it } from 'vitest';
import { resolverPeriodo, rangosRapidos, obtenerDisponibilidadPeriodo } from './periodo';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { enlaceSeguimiento } from '@/components/dashboard/enlaces';

describe('Períodos del dashboard', () => {
  it('conserva enlaces anuales y da prioridad al rango personalizado', () => {
    expect(resolverPeriodo(new URLSearchParams('anio=2024'), '2026-10-28').periodo).toEqual({ desde: '2024-01-01', hasta: '2024-12-31' });
    expect(resolverPeriodo(new URLSearchParams('anio=2024&desde=2026-09-14&hasta=2027-03-13'), '2026-10-28').periodo).toEqual({ desde: '2026-09-14', hasta: '2027-03-13' });
  });
  it.each(['desde=2026-02-30&hasta=2026-03-02', 'desde=2026-10-01', 'desde=2026-11-01&hasta=2026-09-01'])('rechaza rangos inválidos: %s', query => {
    expect(resolverPeriodo(new URLSearchParams(query), '2026-10-28')).toEqual({ periodo: { desde: '2026-01-01', hasta: '2026-12-31' }, invalido: true });
  });
  it('calcula mes anterior al cruzar de año y febrero bisiesto', () => {
    expect(rangosRapidos('2026-01-12')[1]).toMatchObject({ desde: '2025-12-01', hasta: '2025-12-31' });
    expect(rangosRapidos('2024-03-12')[1]).toMatchObject({ desde: '2024-02-01', hasta: '2024-02-29' });
  });
  it('mantiene rango, filtros y ancla al paginar y cambia rango sin arrastrar página', () => {
    const params = new URLSearchParams('desde=2026-09-14&hasta=2026-11-23&estado=en_desarrollo&pagina=3');
    expect(enlaceSeguimiento(params, { pagina: 4 })).toBe('/app?desde=2026-09-14&hasta=2026-11-23&estado=en_desarrollo&pagina=4#panel-trabajo');
    expect(enlaceSeguimiento(params, { desde: '2026-10-01', hasta: '2026-10-31', pagina: null })).toBe('/app?desde=2026-10-01&hasta=2026-10-31&estado=en_desarrollo#panel-trabajo');
  });
  it('descubre el rango del territorio excluyendo eliminados y otros países', async () => {
    const filas = [
      { pais_id: 'chile', fecha_inicio: '2024-09-01', fecha_termino: '2027-03-13', eliminado_en: null },
      { pais_id: 'otro', fecha_inicio: '2001-01-01', fecha_termino: '2030-12-31', eliminado_en: null },
      { pais_id: 'chile', fecha_inicio: '2000-01-01', fecha_termino: '2035-12-31', eliminado_en: '2026-01-01' },
    ];
    const cliente = { from() {
      let datos = [...filas];
      return {
        select() { return this; },
        eq(col: 'pais_id', valor: string) { datos = datos.filter(f => f[col] === valor); return this; },
        is(col: 'eliminado_en', valor: null) { datos = datos.filter(f => f[col] === valor); return this; },
        order(col: 'fecha_inicio' | 'fecha_termino', opciones: { ascending: boolean }) { datos.sort((a, b) => a[col].localeCompare(b[col]) * (opciones.ascending ? 1 : -1)); return this; },
        limit(n: number) { return Promise.resolve({ data: datos.slice(0, n), error: null }); },
      };
    }} as unknown as SupabaseClient<Database>;
    expect(await obtenerDisponibilidadPeriodo(cliente, 'chile')).toEqual({ desde: '2024-09-01', hasta: '2027-03-13' });
    expect(await obtenerDisponibilidadPeriodo(cliente, 'sin-registros')).toBeNull();
  });
});
