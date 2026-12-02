import { describe, expect, it } from 'vitest';
import { clientePrueba } from '@/modules/donaciones/_cliente-prueba';
import { actualizarResultadoIndicador, asociarIndicador, quitarIndicador } from './mutations';
import { asociarIndicadorSchema, actualizarResultadoIndicadorSchema, quitarIndicadorSchema } from './schemas';

const accionId = '10000000-0000-4000-8000-000000000001';
const indicadorId = 'numero_beneficiarios';

describe('mutaciones de Indicadores (S6-T03)', () => {
  it('asocia una meta usando únicamente el catálogo institucional y evita auditoría desde JS', async () => {
    const input = asociarIndicadorSchema.parse({ accionId, indicadorId, meta: '25' });
    const { cliente, llamadas } = clientePrueba([
      { data: { id: indicadorId, unidad: 'personas' }, error: null },
      { data: { accion_id: accionId, indicador_id: indicadorId }, error: null },
    ]);

    await expect(asociarIndicador(cliente, input)).resolves.toEqual({ accion_id: accionId, indicador_id: indicadorId });
    expect(llamadas.find((llamada) => llamada.metodo === 'insert')?.args[0]).toEqual({
      accion_id: accionId,
      indicador_id: indicadorId,
      meta: 25,
    });
    expect(llamadas.some((llamada) => llamada.tabla === 'auditoria')).toBe(false);
  });

  it('rechaza una unidad alterada o un indicador fuera del catálogo antes de insertar', async () => {
    const input = asociarIndicadorSchema.parse({ accionId, indicadorId, meta: 1 });
    const { cliente, llamadas } = clientePrueba([
      { data: { id: indicadorId, unidad: 'raciones' }, error: null },
    ]);

    await expect(asociarIndicador(cliente, input)).rejects.toThrow('no está disponible');
    expect(llamadas.some((llamada) => llamada.metodo === 'insert')).toBe(false);
    await expect(asociarIndicador(cliente, { ...input, indicadorId: 'inventado' } as never)).rejects.toThrow('catálogo institucional');
  });

  it('traduce la repetición y el permiso denegado sin ocultar la regla de negocio', async () => {
    const input = asociarIndicadorSchema.parse({ accionId, indicadorId, meta: 1 });
    const duplicado = clientePrueba([
      { data: { id: indicadorId, unidad: 'personas' }, error: null },
      { data: null, error: { code: '23505' } },
    ]);
    await expect(asociarIndicador(duplicado.cliente, input)).rejects.toThrow('ya está asociado');

    const sinPermiso = clientePrueba([
      { data: { id: indicadorId, unidad: 'personas' }, error: null },
      { data: null, error: { code: '42501' } },
    ]);
    await expect(asociarIndicador(sinPermiso.cliente, input)).rejects.toThrow('permiso');
  });

  it('guarda un resultado con fecha y permite volver a dejarlo pendiente', async () => {
    const resultado = actualizarResultadoIndicadorSchema.parse({ accionId, indicadorId, resultado: '12' });
    const guardado = clientePrueba([
      { data: { accion_id: accionId, indicador_id: indicadorId, resultado: 12, resultado_en: '2026-10-31T12:00:00.000Z' }, error: null },
    ]);
    await expect(actualizarResultadoIndicador(guardado.cliente, resultado)).resolves.toMatchObject({ resultado: 12 });
    expect(guardado.llamadas.find((llamada) => llamada.metodo === 'update')?.args[0]).toMatchObject({ resultado: 12 });
    expect(guardado.llamadas).toContainEqual({ tabla: 'accion_indicador', metodo: 'eq', args: ['indicador_id', indicadorId] });

    const pendiente = actualizarResultadoIndicadorSchema.parse({ accionId, indicadorId, resultado: '' });
    const limpiado = clientePrueba([
      { data: { accion_id: accionId, indicador_id: indicadorId, resultado: null, resultado_en: null }, error: null },
    ]);
    await expect(actualizarResultadoIndicador(limpiado.cliente, pendiente)).resolves.toMatchObject({ resultado: null, resultado_en: null });
    expect(limpiado.llamadas.find((llamada) => llamada.metodo === 'update')?.args[0]).toEqual({ resultado: null, resultado_en: null });
  });

  it('aplica los filtros de Acción e Indicador al quitar una asociación', async () => {
    const input = quitarIndicadorSchema.parse({ accionId, indicadorId });
    const { cliente, llamadas } = clientePrueba([{ data: null, error: null }]);
    await expect(quitarIndicador(cliente, input)).resolves.toEqual({ ok: true });
    expect(llamadas).toContainEqual({ tabla: 'accion_indicador', metodo: 'eq', args: ['accion_id', accionId] });
    expect(llamadas).toContainEqual({ tabla: 'accion_indicador', metodo: 'eq', args: ['indicador_id', indicadorId] });
  });
});
