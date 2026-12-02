import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import { evidenciasActions } from './evidencias';

vi.mock('@/modules/evidencias/mutations', () => ({
  crearEvidencia: vi.fn().mockResolvedValue('evi-1'),
  actualizarEvidencia: vi.fn().mockResolvedValue({ id: 'evi-1', version: 2 }),
  declararConsentimiento: vi.fn().mockResolvedValue({ id: 'evi-1', consentimiento: true }),
  archivarEvidencia: vi.fn().mockResolvedValue({ id: 'evi-1', archivada: true }),
}));

describe('actions/evidencias — gestión de evidencias y consentimiento (RF46-RF48)', () => {
  it('rechaza si no hay usuario autenticado', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect((evidenciasActions.archivar as unknown as { handler: Function }).handler({ id: '00000000-0000-0000-0000-000000000001' }, ctx))
      .rejects.toThrow(ActionError);
  });

  it('rechaza si el usuario es Invitado', async () => {
    const ctx = { locals: { user: { id: 'inv-1' }, rol: ROLES.INVITADO } } as unknown as ActionAPIContext;
    await expect((evidenciasActions.archivar as unknown as { handler: Function }).handler({ id: '00000000-0000-0000-0000-000000000001' }, ctx))
      .rejects.toThrow(ActionError);
  });

  it('permite archivar evidencia con rol Coordinador', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (evidenciasActions.archivar as unknown as { handler: Function }).handler({ id: '00000000-0000-0000-0000-000000000001' }, ctx);
    expect(res).toEqual({ id: 'evi-1', archivada: true });
  });

  it('permite declarar consentimiento registrando el id del usuario', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (evidenciasActions.declararConsentimiento as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 1,
      consentimiento: true,
    }, ctx);
    expect(res).toEqual({ id: 'evi-1', consentimiento: true });
  });

  it('permite crear evidencia a un usuario interno', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (evidenciasActions.crear as unknown as { handler: Function }).handler({
      origenTipo: 'plan',
      origenId: '00000000-0000-0000-0000-000000000001',
      descripcion: 'Foto comunitaria',
      nombreArchivo: 'foto.jpg',
      rutaStorage: 'p1/o1/evidencias/f.jpg',
      mimeType: 'image/jpeg',
      tamanoBytes: 1024,
      publicable: false,
      incluyePersonas: false,
      declaracionConsentimiento: false,
      incluyeMenores: false,
    }, ctx);
    expect(res).toBe('evi-1');
  });

  it('permite actualizar evidencia a un usuario interno', async () => {
    const ctx = { locals: { user: { id: 'coord-1' }, rol: ROLES.COORDINADOR, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (evidenciasActions.actualizar as unknown as { handler: Function }).handler({
      id: '00000000-0000-0000-0000-000000000001',
      version: 1,
      descripcion: 'Foto comunitaria editada',
      publicable: false,
    }, ctx);
    expect(res).toEqual({ id: 'evi-1', version: 2 });
  });
});
