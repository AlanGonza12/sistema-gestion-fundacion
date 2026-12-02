import { describe, expect, it, vi } from 'vitest';
import type { RepositorioInvitados } from './contratos';
import { decidirSolicitudInvitado, reenviarAccesoInvitado, solicitarAccesoInvitado } from './mutations';
import { hashSecretoInvitado } from './secretos';

const id = 'a1000000-0000-4000-8000-000000000001';
function entorno() {
  const emitir = async (_input: unknown, emision: { emisionId: string }) => ({ accesoId: id,
    solicitudId: id, emisionId: emision.emisionId, nombre: 'Ana', correo: 'aprobado@ejemplo.test' });
  const repo = {
    solicitar: vi.fn().mockResolvedValue(undefined), decidir: vi.fn(emitir), reemitir: vi.fn(emitir),
    confirmarEnvio: vi.fn().mockResolvedValue(undefined), revocar: vi.fn().mockResolvedValue(undefined),
  } satisfies RepositorioInvitados;
  return { repo, correo: { enviar: vi.fn().mockResolvedValue({ id: 'mensaje-1' }) } };
}
describe('solicitud, decisión y correo de Invitados', () => {
  it('solicitar persiste datos mínimos y no prepara ni envía enlace', async () => {
    const { repo, correo } = entorno();
    expect(await solicitarAccesoInvitado(repo, { nombre: 'Ana', correo: 'a@b.test' })).toEqual({ ok: true });
    expect(repo.decidir).not.toHaveBeenCalled(); expect(correo.enviar).not.toHaveBeenCalled();
  });
  it('rechazar no envía correo ni expone un enlace', async () => {
    const { repo, correo } = entorno(); repo.decidir.mockResolvedValueOnce(null as never);
    expect(await decidirSolicitudInvitado(repo, correo, { solicitudId: id, decision: 'rechazar' }, 'https://fge.test'))
      .toEqual({ estado: 'rechazada' });
    expect(correo.enviar).not.toHaveBeenCalled(); expect(repo.confirmarEnvio).not.toHaveBeenCalled();
  });
  it('aprueba primero, usa destinatario persistido y solo confirma después de aceptar correo', async () => {
    const { repo, correo } = entorno();
    const resultado = await decidirSolicitudInvitado(repo, correo, {
      solicitudId: id, decision: 'aprobar', correo: 'atacante@ejemplo.test',
    }, 'https://fge.test');
    expect(resultado).toEqual({ estado: 'aprobada', estadoEnvio: 'enviado' });
    const envio = correo.enviar.mock.calls[0][0];
    expect(envio.correo).toBe('aprobado@ejemplo.test');
    const token = new URLSearchParams(new URL(envio.enlace).hash.slice(1)).get('token')!;
    expect(repo.decidir.mock.calls[0][1]).toEqual({ tokenHash: hashSecretoInvitado(token), emisionId: envio.emisionId });
    expect(JSON.stringify(resultado)).not.toContain(token);
    expect(repo.confirmarEnvio).toHaveBeenCalledWith({ accesoId: id, emisionId: envio.emisionId, enviado: true, proveedorId: 'mensaje-1' });
    expect(repo.decidir.mock.invocationCallOrder[0]).toBeLessThan(correo.enviar.mock.invocationCallOrder[0]);
    expect(correo.enviar.mock.invocationCallOrder[0]).toBeLessThan(repo.confirmarEnvio.mock.invocationCallOrder[0]);
  });
  it('un conflicto de decisión impide enviar; un fallo de correo queda como fallido sin exponer secretos', async () => {
    const { repo, correo } = entorno(); repo.decidir.mockRejectedValueOnce(new Error('Conflicto'));
    await expect(decidirSolicitudInvitado(repo, correo, { solicitudId: id, decision: 'aprobar' }, 'https://fge.test')).rejects.toThrow('Conflicto');
    expect(correo.enviar).not.toHaveBeenCalled();
    correo.enviar.mockRejectedValueOnce(new Error('secreto del proveedor'));
    expect(await decidirSolicitudInvitado(repo, correo, { solicitudId: id, decision: 'aprobar' }, 'https://fge.test'))
      .toEqual({ estado: 'aprobada', estadoEnvio: 'fallido' });
    expect(repo.confirmarEnvio).toHaveBeenLastCalledWith(expect.objectContaining({ enviado: false, proveedorId: null }));
  });
  it('reintentar usa otra emisión y otro token sin volver a aprobar', async () => {
    const { repo, correo } = entorno();
    await reenviarAccesoInvitado(repo, correo, { solicitudId: id }, 'https://fge.test');
    await reenviarAccesoInvitado(repo, correo, { solicitudId: id }, 'https://fge.test');
    expect(repo.decidir).not.toHaveBeenCalled();
    expect(repo.reemitir.mock.calls[0][1]).not.toEqual(repo.reemitir.mock.calls[1][1]);
  });
  it('un fallo al confirmar envío no se presenta como envío terminado', async () => {
    const { repo, correo } = entorno(); repo.confirmarEnvio.mockRejectedValueOnce(new Error('Base no disponible'));
    await expect(decidirSolicitudInvitado(repo, correo, { solicitudId: id, decision: 'aprobar' }, 'https://fge.test'))
      .rejects.toThrow('Base no disponible');
  });
});
