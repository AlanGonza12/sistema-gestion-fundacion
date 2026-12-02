import { describe, expect, it } from 'vitest';
import { ConflictoEdicionError } from '@/lib/concurrencia';
import { crearDonacion, actualizarDonacion } from './mutations';
import { donacionSchema } from './schemas';
import { clientePrueba } from './_cliente-prueba';

const id = '86000000-0000-4000-8000-000000000001';
const input = donacionSchema.parse({ organizacionId: id, fecha: '2026-10-09', donante: 'Empresa ficticia', tipoDonante: 'Empresa', origen: 'Campaña', tipo: 'producto', descripcion: 'Cajas', estado: 'comprometida', cantidad: 2, unidad: 'cajas', valorEstimado: 10, moneda: 'USD', metodoValorizacion: 'Precio de referencia' });
const actual = { id, version: 3, organizacion_id: id, programa_id: null };
const ok = (data: unknown) => ({ data, error: null });

describe('mutaciones de Donaciones', () => {
  it('deriva país, conserva moneda y usa autor de sesión; deja auditoría al trigger', async () => {
    const { cliente, llamadas } = clientePrueba([ok({ pais_id: 'pais-real' }), ok({ id })]);
    expect(await crearDonacion(cliente, { ...input, paisId: 'pais-falso', registradaPor: 'intruso', version: 999 } as never, 'usuario-sesion')).toEqual({ id });
    expect(llamadas.find((l) => l.metodo === 'insert')?.args[0]).toMatchObject({ pais_id: 'pais-real', registrada_por: 'usuario-sesion', valor_estimado: 10, moneda: 'USD' });
    expect(llamadas.some((l) => l.tabla === 'auditoria')).toBe(false);
    expect(llamadas.find((l) => l.metodo === 'insert')?.args[0]).not.toHaveProperty('version');
  });
  it('valida Zod incluso si se llama al módulo sin la Action', async () => {
    const { cliente, llamadas } = clientePrueba([]);
    await expect(crearDonacion(cliente, { ...input, cantidad: -1 }, 'u')).rejects.toThrow();
    expect(llamadas).toEqual([]);
  });
  it('rechaza Organización inexistente y Programa no disponible antes de insertar', async () => {
    await expect(crearDonacion(clientePrueba([ok(null)]).cliente, input, 'u')).rejects.toThrow('Organización');
    const { cliente, llamadas } = clientePrueba([ok({ pais_id: 'pais' }), ok(null)]);
    await expect(crearDonacion(cliente, { ...input, programaId: id }, 'u')).rejects.toThrow('Programa');
    expect(llamadas.some((l) => l.metodo === 'insert')).toBe(false);
  });
  it.each([['42501', 'permiso'], ['23503', 'ya no existe'], ['23514', 'reglas'], ['22P02', 'reglas'], ['40001', 'Recarga'], ['otra', 'No se pudo guardar']])('traduce error %s de creación', async (code, mensaje) => {
    const { cliente } = clientePrueba([ok({ pais_id: 'pais' }), { data: null, error: { code, message: 'SQL privado' } }]);
    await expect(crearDonacion(cliente, input, 'u')).rejects.toThrow(mensaje);
  });
  it('actualiza condicionado a versión sin reatribuir el alta ni escribir auditoría desde JS', async () => {
    const { cliente, llamadas } = clientePrueba([ok(actual), ok([{ version: 4 }])]);
    expect(await actualizarDonacion(cliente, { ...input, id, version: 3, estado: 'cerrada' })).toEqual({ id, version: 4 });
    expect(llamadas).toContainEqual({ tabla: 'donaciones', metodo: 'eq', args: ['version', 3] });
    const cambios = llamadas.find((l) => l.metodo === 'update')!.args[0];
    expect(cambios).toMatchObject({ estado: 'cerrada', moneda: 'USD' });
    expect(cambios).not.toHaveProperty('registrada_por');
    expect(cambios).not.toHaveProperty('version');
  });
  it('rechaza una versión ya obsoleta sin escribir', async () => {
    const { cliente, llamadas } = clientePrueba([ok(actual)]);
    await expect(actualizarDonacion(cliente, { ...input, id, version: 2 })).rejects.toBeInstanceOf(ConflictoEdicionError);
    expect(llamadas.some((l) => l.metodo === 'update')).toBe(false);
  });
  it('detecta una carrera entre lectura y UPDATE sin reintento automático', async () => {
    const { cliente, llamadas } = clientePrueba([ok(actual), ok([]), ok({ version: 4 })]);
    await expect(actualizarDonacion(cliente, { ...input, id, version: 3 })).rejects.toMatchObject({ versionActual: 4 });
    expect(llamadas.filter((l) => l.metodo === 'update')).toHaveLength(1);
  });
  it('distingue escritura bloqueada por RLS de conflicto', async () => {
    const { cliente } = clientePrueba([ok(actual), ok([]), ok({ version: 3 })]);
    await expect(actualizarDonacion(cliente, { ...input, id, version: 3 })).rejects.toThrow('permiso');
  });
  it('rechaza edición de una Donación invisible o eliminada', async () => {
    await expect(actualizarDonacion(clientePrueba([ok(null)]).cliente, { ...input, id, version: 3 })).rejects.toThrow('no existe');
  });
  it('conserva el Programa histórico al editar otro campo y permite quitarlo', async () => {
    const { cliente, llamadas } = clientePrueba([ok({ ...actual, programa_id: id }), ok([{ version: 4 }])]);
    await actualizarDonacion(cliente, { ...input, programaId: id, id, version: 3 });
    expect(llamadas.filter((l) => l.metodo === 'from').map((l) => l.tabla)).toEqual(['donaciones', 'donaciones']);
    const quitar = clientePrueba([ok({ ...actual, programa_id: id }), ok([{ version: 4 }])]);
    await actualizarDonacion(quitar.cliente, { ...input, programaId: null, id, version: 3 });
    expect(quitar.llamadas.find((l) => l.metodo === 'update')?.args[0]).toMatchObject({ programa_id: null });
  });
  it('valida una nueva referencia global a Programa', async () => {
    const { cliente, llamadas } = clientePrueba([ok(actual), ok({ id }), ok([{ version: 4 }])]);
    await actualizarDonacion(cliente, { ...input, programaId: id, id, version: 3 });
    expect(llamadas.filter((l) => l.metodo === 'from').map((l) => l.tabla)).toEqual(['donaciones', 'programas', 'donaciones']);
  });
  it('no mueve el receptor si tiene respaldos, pues Storage aún no ofrece reubicación', async () => {
    const { cliente, llamadas } = clientePrueba([ok(actual), ok([{ id: 'respaldo' }]), ok([])]);
    await expect(actualizarDonacion(cliente, { ...input, organizacionId: '86000000-0000-4000-8000-000000000002', id, version: 3 })).rejects.toThrow('reubicar');
    expect(llamadas.some((l) => l.metodo === 'update')).toBe(false);
  });
  it('permite corregir Organización sin archivos y deriva nuevamente el país', async () => {
    const { cliente, llamadas } = clientePrueba([ok(actual), ok([]), ok([]), ok({ pais_id: 'destino' }), ok([{ version: 4 }])]);
    await actualizarDonacion(cliente, { ...input, organizacionId: '86000000-0000-4000-8000-000000000002', id, version: 3 });
    expect(llamadas.find((l) => l.metodo === 'update')?.args[0]).toMatchObject({ pais_id: 'destino', organizacion_id: '86000000-0000-4000-8000-000000000002' });
  });
});
