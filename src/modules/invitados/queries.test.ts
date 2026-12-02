import { describe, expect, it, vi } from 'vitest';
import { consultarRegistrosInvitado, listarSolicitudesInvitado } from './queries';
import type { ClienteInvitados } from './persistencia';

const id = 'a1000000-0000-4000-8000-000000000001';
function entorno(datos: unknown) {
  const rpc = vi.fn().mockResolvedValue({ data: datos, error: null });
  return { rpc, cliente: { rpc } as unknown as ClienteInvitados };
}
describe('consultas mínimas de Invitado', () => {
  it('descarta datos personales y relaciones anidadas incluso si persistencia los incluyera', async () => {
    const { cliente } = entorno({ hayMas: false, datos: [{ id, nombre: 'Centro', tipo: 'otra',
      pais: { id, codigo: 'CL', nombre: 'Chile', correo: 'secreto' }, region: 'RM', comuna: 'Santiago',
      descripcion: 'Descripción', publicoObjetivo: 'Familias', beneficiariosAtendidos: 10,
      correo: 'secreto', responsable: { nombre: 'secreto' }, documentos: [{ ruta: 'secreto' }],
    }] });
    const resultado = await consultarRegistrosInvitado(cliente, 'a'.repeat(64), { paisId: id });
    expect(resultado.categoria).toBe('organizaciones');
    expect(JSON.stringify(resultado)).not.toContain('secreto');
  });
  it('categorías restringidas, padres ausentes y páginas inválidas se deniegan antes de consultar', async () => {
    const { cliente, rpc } = entorno({ datos: [], hayMas: false });
    for (const input of [{ paisId: id, categoria: 'actas' }, { paisId: id, categoria: 'acciones', organizacionId: id, planId: id }, { paisId: id, pagina: -1 }]) {
      await expect(consultarRegistrosInvitado(cliente, 'a'.repeat(64), input)).rejects.toThrow();
    }
    expect(rpc).not.toHaveBeenCalled();
  });
  it('una fila inválida rechaza la página completa', async () => {
    const { cliente } = entorno({ datos: [{ id: 'invalido' }], hayMas: false });
    await expect(consultarRegistrosInvitado(cliente, 'a'.repeat(64), { paisId: id })).rejects.toThrow();
  });
  it('un error de autorización de base no se transforma en un listado vacío', async () => {
    const { cliente, rpc } = entorno(null); rpc.mockResolvedValue({ data: null, error: { code: '42501' } });
    await expect(consultarRegistrosInvitado(cliente, 'a'.repeat(64), { paisId: id })).rejects.toMatchObject({ status: 403 });
  });
  it('los filtros administrativos rechazan estados desconocidos', async () => {
    const { cliente, rpc } = entorno(null);
    await expect(listarSolicitudesInvitado(cliente, { estado: 'inventado' })).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});
