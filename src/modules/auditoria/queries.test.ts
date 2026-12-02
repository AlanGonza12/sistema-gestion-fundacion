import { describe, expect, it } from 'vitest';
import { clientePrueba } from '../donaciones/_cliente-prueba';
import { fechaHastaExclusiva, listarAuditoria, listarPaisesAuditoria, listarUsuariosAuditoria } from './queries';

const usuarioId = '11111111-1111-4111-8111-111111111111';
const paisId = '22222222-2222-4222-8222-222222222222';
const registroId = '33333333-3333-4333-8333-333333333333';
const fila = {
  id: '44444444-4444-4444-8444-444444444444', usuario_id: usuarioId, pais_id: paisId,
  rol: 'coordinador', operacion: 'UPDATE', tabla: 'organizaciones', registro_id: registroId,
  datos_anteriores: { nombre: 'Nombre anterior' }, datos_nuevos: { nombre: 'Nombre nuevo' },
  ip: '127.0.0.1', creado_en: '2026-10-24T12:00:00Z',
};

describe('consulta de auditoría', () => {
  it('incluye todo el día hasta usando un límite exclusivo', () => expect(fechaHastaExclusiva('2026-10-24')).toBe('2026-10-25T00:00:00.000Z'));

  it('consulta filas sin joins, filtra y pagina con orden estable usando el cliente recibido', async () => {
    const { cliente, llamadas } = clientePrueba([
      { data: [fila], error: null },
      { data: [{ id: usuarioId, nombre: 'Cuenta desactivada', correo: 'ficticio@example.org' }], error: null },
      { data: [{ id: paisId, nombre: 'País desactivado', codigo: 'CL' }], error: null },
    ]);
    const resultado = await listarAuditoria(cliente, { usuarioId, paisId, registroId, tabla: 'organizaciones', operacion: 'UPDATE', desde: '2026-10-24', hasta: '2026-10-24', pagina: 2 });
    expect(resultado).toMatchObject({ hayMas: false, registros: [{ usuarioId, paisId, usuarioNombre: 'Cuenta desactivada', paisNombre: 'País desactivado' }] });
    const argumentosSelect = llamadas.find((l) => l.tabla === 'auditoria' && l.metodo === 'select')!.args;
    expect(argumentosSelect).toHaveLength(1);
    const [columnas] = argumentosSelect;
    expect(columnas).not.toMatch(/\(|\*|:/);
    expect(llamadas.filter((l) => l.tabla === 'auditoria' && l.metodo === 'eq').map((l) => l.args)).toEqual([['usuario_id', usuarioId], ['pais_id', paisId], ['registro_id', registroId]]);
    expect(llamadas).toContainEqual({ tabla: 'auditoria', metodo: 'ilike', args: ['operacion', 'UPDATE'] });
    expect(llamadas).toContainEqual({ tabla: 'auditoria', metodo: 'ilike', args: ['tabla', 'organizaciones'] });
    expect(llamadas).toContainEqual({ tabla: 'auditoria', metodo: 'gte', args: ['creado_en', '2026-10-24T00:00:00.000Z'] });
    expect(llamadas).toContainEqual({ tabla: 'auditoria', metodo: 'lt', args: ['creado_en', '2026-10-25T00:00:00.000Z'] });
    expect(llamadas.filter((l) => l.metodo === 'order').map((l) => l.args[0])).toEqual(['creado_en', 'id']);
    expect(llamadas).toContainEqual({ tabla: 'auditoria', metodo: 'range', args: [25, 50] });
    expect(llamadas).toContainEqual({ tabla: 'perfiles', metodo: 'in', args: ['id', [usuarioId]] });
    expect(llamadas).toContainEqual({ tabla: 'paises', metodo: 'in', args: ['id', [paisId]] });
    expect(llamadas.some((l) => l.args[0] === 'activo')).toBe(false);
    expect(llamadas.some((l) => ['insert', 'update', 'delete', 'rpc'].includes(l.metodo))).toBe(false);
  });

  it.each([25, 26])('con %s filas conserva el límite y detecta si hay una siguiente página', async (cantidad) => {
    const filas = Array.from({ length: cantidad }, (_, indice) => ({
      ...fila, id: `44444444-4444-4444-8444-${String(indice).padStart(12, '0')}`, usuario_id: null, pais_id: null,
    }));
    const { cliente } = clientePrueba([{ data: filas, error: null }]);
    const resultado = await listarAuditoria(cliente, { pagina: 1 });
    expect(resultado.registros.map(({ id }) => id)).toEqual(filas.slice(0, 25).map(({ id }) => id));
    expect(resultado.hayMas).toBe(cantidad === 26);
  });

  it('conserva los IDs y los datos del evento si las referencias ya no están visibles', async () => {
    const { cliente } = clientePrueba([{ data: [fila], error: null, count: 1 }, { data: [], error: null }, { data: [], error: null }]);
    const resultado = await listarAuditoria(cliente, { pagina: 1 });
    expect(resultado.registros[0]).toMatchObject({ usuarioId, paisId, usuarioNombre: null, paisNombre: null, datosAnteriores: fila.datos_anteriores, datosNuevos: fila.datos_nuevos });
    expect(resultado.hayMas).toBe(false);
  });

  it('no consulta referencias si RLS devuelve un historial vacío', async () => {
    const { cliente, llamadas } = clientePrueba([{ data: [], error: null, count: 0 }]);
    expect(await listarAuditoria(cliente, { pagina: 1 })).toEqual({ registros: [], hayMas: false });
    expect(llamadas.filter((l) => l.metodo === 'from')).toHaveLength(1);
  });

  it('conserva eventos de sistema sin inventar usuario o país', async () => {
    const { cliente } = clientePrueba([{ data: [{ ...fila, usuario_id: null, pais_id: null, rol: null }], error: null, count: 1 }]);
    expect((await listarAuditoria(cliente, { pagina: 1 })).registros[0]).toMatchObject({ usuarioId: null, usuarioNombre: null, paisId: null, paisNombre: null });
  });

  it('las opciones históricas incluyen inactivos y no dependen del país de hoy', async () => {
    const { cliente, llamadas } = clientePrueba([{ data: [{ id: usuarioId, nombre: 'Anterior', correo: 'ficticio@example.org' }], error: null }, { data: [{ id: paisId, nombre: 'Anterior', codigo: 'CL' }], error: null }]);
    expect(await listarUsuariosAuditoria(cliente)).toHaveLength(1);
    expect(await listarPaisesAuditoria(cliente)).toHaveLength(1);
    expect(llamadas.some((l) => ['eq', 'in', 'is', 'rpc'].includes(l.metodo))).toBe(false);
  });

  it('rechaza filtros inválidos antes de consultar', async () => {
    const { cliente, llamadas } = clientePrueba([]);
    await expect(listarAuditoria(cliente, { pagina: 1, usuarioId: 'inválido' })).rejects.toThrow();
    expect(llamadas).toEqual([]);
  });

  it('oculta detalles de errores de lectura y de referencias', async () => {
    await expect(listarAuditoria(clientePrueba([{ data: null, error: { message: 'detalle SQL interno' } }]).cliente, { pagina: 1 })).rejects.toThrow('No se pudo cargar el historial');
    await expect(listarAuditoria(clientePrueba([{ data: [fila], error: null }, { data: null, error: { message: 'detalle SQL interno' } }, { data: [], error: null }]).cliente, { pagina: 1 })).rejects.toThrow('No se pudieron cargar las referencias');
  });
});
