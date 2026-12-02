import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ErrorInvitados } from './errores';
vi.mock('./sesion', () => ({ consultarSesionInvitado: vi.fn() }));
vi.mock('./persistencia', () => ({ crearClienteInvitados: vi.fn() }));
import { consultarSesionInvitado } from './sesion';
import { GET } from '@/pages/invitado/sesion';
describe('revalidación de pestañas de Invitado', () => {
  beforeEach(() => vi.resetAllMocks());
  for (const status of [204, 401, 403, 503] as const) it(`responde ${status} sin eliminar sesiones por caída temporal`, async () => {
    if (status === 204) vi.mocked(consultarSesionInvitado).mockResolvedValue({} as never);
    else vi.mocked(consultarSesionInvitado).mockRejectedValue(new ErrorInvitados('Prueba', status));
    const cookies = { get: vi.fn(() => ({value:'a'.repeat(64)})), delete: vi.fn() };
    const r = await GET({cookies} as never);
    expect(r.status).toBe(status);
    expect(await r.text()).toBe('');
    if(status===401 || status===403)expect(cookies.delete).toHaveBeenCalledWith('fge_invitado',{path:'/invitado'});
    else expect(cookies.delete).not.toHaveBeenCalled();
  });
});
