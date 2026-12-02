import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { donacionesActions } from './donaciones';

vi.mock('@/modules/donaciones/mutations', () => ({
  crearDonacion: vi.fn().mockResolvedValue('dona-1'),
  actualizarDonacion: vi.fn().mockResolvedValue({ id: 'dona-1', version: 2 }),
}));
vi.mock('@/modules/donaciones/respaldos', () => ({
  asociarRespaldo: vi.fn().mockResolvedValue({ id: 'dona-1', respaldo: 'archivo.pdf' }),
}));

describe('actions/donaciones — gestión de donaciones (RF52-RF56)', () => {
  const donaInput = {
    organizacionId: '00000000-0000-0000-0000-000000000001',
    fecha: '2026-11-01',
    donante: 'Empresa Solidaria',
    tipoDonante: 'empresa',
    origen: 'campaña',
    tipo: 'dinero',
    descripcion: 'Aporte de fondos',
    estado: 'recibida',
    monto: 500000,
    moneda: 'CLP',
  };

  it('rechaza si no hay usuario en sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((donacionesActions.crear as unknown as { handler: Function }).handler(donaInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario es Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((donacionesActions.crear as unknown as { handler: Function }).handler(donaInput, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite crear donación a Coordinador', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (donacionesActions.crear as unknown as { handler: Function }).handler(donaInput, ctx);
    expect(res).toBe('dona-1');
  });

  it('permite asociar respaldo a una donación', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (donacionesActions.asociarRespaldo as unknown as { handler: Function }).handler({
      donacionId: '00000000-0000-0000-0000-000000000001',
      version: 1,
      tipoDocumento: 'comprobante_transferencia',
      nombreArchivo: 'archivo.pdf',
    }, ctx);
    expect(res).toEqual({ id: 'dona-1', respaldo: 'archivo.pdf' });
  });

  it('permite actualizar una donación', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (donacionesActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 1,
      descripcion: 'Actualizada',
    }, ctx);
    expect(res).toEqual({ id: 'dona-1', version: 2 });
  });
});
