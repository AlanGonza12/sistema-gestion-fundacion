import { describe, expect, it, vi } from 'vitest';
import { consumirEnlaceInvitado, consultarSesionInvitado } from './sesion';
import type { ClienteInvitados } from './persistencia';

const token = 'a'.repeat(64);
const sesion = { accesoId: 'a1000000-0000-4000-8000-000000000001', nombre: 'Ana',
  primerUso: '2026-10-21T12:00:00Z', vencimiento: '2026-10-22T12:00:00Z' };
function entorno() {
  const rpc = vi.fn().mockResolvedValue({ data: sesion, error: null });
  return { rpc, cliente: { rpc } as unknown as ClienteInvitados };
}
describe('sesión de Invitado (RF10/RF69)', () => {
  it('intercambia el enlace por un secreto diferente; la base recibe la prueba de posesión', async () => {
    const { rpc, cliente } = entorno();
    const resultado = await consumirEnlaceInvitado(cliente, { token });
    expect(resultado.secretoSesion).not.toBe(token);
    expect(rpc).toHaveBeenCalledWith('consumir_enlace_invitado', {
      p_token: token, p_sesion: resultado.secretoSesion,
    });
    expect(resultado.sesion).toEqual(sesion);
  });
  it('un enlace usado o revocado rechazado por base no produce una sesión', async () => {
    const { rpc, cliente } = entorno(); rpc.mockResolvedValue({ data: null, error: { code: '42501' } });
    await expect(consumirEnlaceInvitado(cliente, { token })).rejects.toMatchObject({ status: 403 });
  });
  it('revalida en cada consulta sin prolongar vigencia ni reutilizar un resultado anterior', async () => {
    const { rpc, cliente } = entorno();
    expect(await consultarSesionInvitado(cliente, token)).toEqual(sesion);
    rpc.mockResolvedValue({ data: null, error: { code: '42501' } });
    await expect(consultarSesionInvitado(cliente, token)).rejects.toMatchObject({ status: 403 });
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls.every(([nombre]) => nombre === 'consultar_sesion_invitado')).toBe(true);
  });
  it('un RPC ausente o una respuesta incompleta falla cerrado', async () => {
    const { rpc, cliente } = entorno(); rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' } });
    await expect(consultarSesionInvitado(cliente, token)).rejects.toMatchObject({ status: 503 });
    rpc.mockResolvedValueOnce({ data: { ...sesion, vencimiento: null }, error: null });
    await expect(consultarSesionInvitado(cliente, token)).rejects.toMatchObject({ status: 503 });
  });
  it.each([undefined, '', 'x', '../sesion'])('una cookie inválida %s no consulta base', async (secreto) => {
    const { rpc, cliente } = entorno();
    await expect(consultarSesionInvitado(cliente, secreto)).rejects.toMatchObject({ status: 401 });
    expect(rpc).not.toHaveBeenCalled();
  });
});
