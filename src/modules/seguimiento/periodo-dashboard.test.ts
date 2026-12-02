import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { obtenerMetricasPlanes } from '@/modules/planes/queries';
import { obtenerSeguimientoAcciones } from './queries';

const pais = '10000000-0000-4000-8000-000000000001';
// RF17/RF57: el cliente reproduce filtros SQL sobre fechas DATE de dos años.
// Si se retira gte/lte de las consultas reales, ambos casos reciben las dos filas.
function cliente(filas: Record<string, unknown>[]) {
  return { from() {
    const filtros: ((fila: Record<string, unknown>) => boolean)[] = [];
    const consulta = {
      select() { return this; }, is() { return this; }, not() { return this; },
      eq(col: string, valor: string) { filtros.push(f => f[col] === valor); return this; },
      order() { return this; }, range() { return this; },
      gte(col: string, valor: string) { filtros.push(f => String(f[col]) >= valor); return this; },
      lte(col: string, valor: string) { filtros.push(f => String(f[col]) <= valor); return this; },
      then(resolver: (value: unknown) => unknown) {
        return Promise.resolve({data: filas.filter(f => filtros.every(filtro => filtro(f))), error: null}).then(resolver);
      },
    };
    return consulta;
  }} as unknown as SupabaseClient<Database>;
}

describe('Filtro anual real de las consultas del Dashboard', () => {
  it('separa los planes por solapamiento y conserva un plan que cruza el año', async () => {
    const planes = [2024, 2026].map(anio => ({id: String(anio), nombre: `Plan ${anio}`, pais_id: pais,
      fecha_inicio: `${anio}-01-01`, fecha_termino: `${anio}-12-31`,
      organizacion: {id: `org-${anio}`, nombre: 'Ficticia', estado: 'activa'},
      programa: {id: 'programa', nombre: 'Programa', estado: 'activo'}, acciones: [],
    }));
    planes.push({...planes[0], id: 'cruza', fecha_termino: '2026-01-01'});
    const resultado = await obtenerMetricasPlanes(cliente(planes), pais, {desde: '2026-01-01', hasta: '2026-12-31'});
    expect(resultado.planes.map(p => p.id)).toEqual(['2026', 'cruza']);
    expect(resultado.totalPlanes).toBe(2);
  });

  it('excluye el seguimiento antiguo del año solicitado sin convertir fechas a UTC', async () => {
    const acciones = [2024, 2026].map(anio => ({id: String(anio), nombre: `Acción ${anio}`, pais_id: pais,
      estado: 'en_desarrollo', fecha_termino: `${anio}-01-01`, eliminado_en: null,
      pais: {id: pais, zona_horaria: 'America/Santiago'},
      plan: {id: 'plan', nombre: 'Plan', eliminado_en: null,
        organizacion: {id: 'org', nombre: 'Ficticia', eliminado_en: null},
        programa: {id: 'prog', nombre: 'Programa', eliminado_en: null}},
    }));
    const resultado = await obtenerSeguimientoAcciones(cliente(acciones), new Date('2026-10-26T12:00:00Z'), pais,
      {desde: '2026-01-01', hasta: '2026-12-31'});
    expect(resultado.vencidas.map(a => a.id)).toEqual(['2026']);
    expect(resultado.proximas).toEqual([]);
  });
});
