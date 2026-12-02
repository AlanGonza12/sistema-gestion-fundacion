import { describe, expect, it } from 'vitest';
import { clientePrueba } from './_cliente-prueba';
import { listarDonaciones, obtenerDonacion, opcionesDonacion, listarRespaldos, listarEvidenciasParaRespaldo } from './queries';

describe('consultas de Donaciones con RLS', () => {
  it('segmenta país, Programa, Organización, estado y tipo; pagina con orden estable', async () => {
    const id = '86000000-0000-4000-8000-000000000001';
    const { cliente, llamadas } = clientePrueba([{ data: [{ id }], error: null, count: 41 }]);
    expect(await listarDonaciones(cliente, { paisId: id, programaId: id, organizacionId: id, estado: 'recibida', tipo: 'dinero', pagina: 2 })).toEqual({ donaciones: [{ id }], total: 41, pagina: 2 });
    expect(llamadas.filter((l) => l.metodo === 'eq').map((l) => l.args)).toEqual([
      ['pais_id', id], ['programa_id', id], ['organizacion_id', id], ['estado', 'recibida'], ['tipo', 'dinero'],
    ]);
    expect(llamadas).toContainEqual({ tabla: 'donaciones', metodo: 'is', args: ['eliminado_en', null] });
    expect(llamadas.filter((l) => l.metodo === 'order').map((l) => l.args[0])).toEqual(['fecha', 'id']);
    expect(llamadas).toContainEqual({ tabla: 'donaciones', metodo: 'range', args: [20, 39] });
  });
  it('busca texto literal sin construir expresiones or', async () => {
    const { cliente, llamadas } = clientePrueba([{ data: [], error: null, count: 0 }]);
    await listarDonaciones(cliente, { q: '50%_\\,(*)' });
    expect(llamadas).toContainEqual({ tabla: 'donaciones', metodo: 'ilike', args: ['donante', '%50\\%\\_\\\\,(*)%'] });
    expect(llamadas.some((l) => l.metodo === 'or')).toBe(false);
  });
  it('descarta filtros de URL inválidos y devuelve lista vacía', async () => {
    const { cliente, llamadas } = clientePrueba([{ data: null, error: null, count: 0 }]);
    expect(await listarDonaciones(cliente, { pagina: '-5', estado: 'inventado', paisId: 'otro' } as never)).toEqual({ donaciones: [], total: 0, pagina: 1 });
    expect(llamadas.some((l) => l.metodo === 'eq')).toBe(false);
  });
  it('distingue registro invisible de fallo de consulta sin exponer errores SQL', async () => {
    expect(await obtenerDonacion(clientePrueba([{ data: null, error: null }]).cliente, 'id')).toBeNull();
    await expect(obtenerDonacion(clientePrueba([{ data: null, error: { message: 'secreto SQL' } }]).cliente, 'id')).rejects.toThrow('No se pudo cargar');
  });
  it('ofrece Programas globales sin consultar tablas puente', async () => {
    const { cliente, llamadas } = clientePrueba([{ data: [], error: null }, { data: [{ id: 'p1', nombre: 'Programa' }], error: null }]);
    expect((await opcionesDonacion(cliente, 'pais')).programas).toHaveLength(1);
    expect(llamadas.filter((l) => l.metodo === 'from').map((l) => l.tabla)).toEqual(['organizaciones', 'programas']);
  });
  it('propaga el fallo de catálogo para evitar un formulario incompleto', async () => {
    const { cliente } = clientePrueba([{ data: null, error: { code: '42501' } }, { data: [], error: null }]);
    await expect(opcionesDonacion(cliente)).rejects.toThrow('opciones del formulario');
  });
  it('no devuelve rutas ni URLs de los respaldos y filtra archivos privados del origen', async () => {
    const { cliente, llamadas } = clientePrueba([{ data: [], error: null }, { data: [], error: null }]);
    await listarRespaldos(cliente, 'd1');
    await listarEvidenciasParaRespaldo(cliente, 'd1');
    for (const l of llamadas.filter((l) => l.metodo === 'select')) expect(String(l.args[0])).not.toMatch(/ruta_storage/);
    expect(llamadas).toContainEqual({ tabla: 'evidencias', metodo: 'eq', args: ['origen_tipo', 'donacion'] });
    expect(llamadas).toContainEqual({ tabla: 'evidencias', metodo: 'eq', args: ['publicable', false] });
  });
  it('informa los fallos al consultar respaldos', async () => {
    await expect(listarRespaldos(clientePrueba([{ data: null, error: {} }]).cliente, 'id')).rejects.toThrow('respaldos');
    await expect(listarEvidenciasParaRespaldo(clientePrueba([{ data: null, error: {} }]).cliente, 'id')).rejects.toThrow('archivos');
  });
});
