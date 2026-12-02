import { describe, it, expect, vi } from 'vitest';
import { registrarLogout, registrarRecuperacionPassword } from './seguridad';

describe('auth/seguridad (RNF4, RF64)', () => {
  it('registrarLogout omite llamada si falta correo o userId', async () => {
    const rpcMock = vi.fn();
    const client = { rpc: rpcMock } as any;

    await registrarLogout(client, null, 'u1', { ip: '127.0.0.1', userAgent: 'test' });
    expect(rpcMock).not.toHaveBeenCalled();

    await registrarLogout(client, 'test@fge.cl', null, { ip: '127.0.0.1', userAgent: 'test' });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('registrarLogout invoca la RPC registrar_logout con los parámetros de contexto', async () => {
    const rpcMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const client = { rpc: rpcMock } as any;

    await registrarLogout(client, 'user@fge.cl', 'u-123', {
      ip: '192.168.1.1',
      userAgent: 'Mozilla/5.0',
    });

    expect(rpcMock).toHaveBeenCalledWith('registrar_logout', {
      p_correo: 'user@fge.cl',
      p_user_id: 'u-123',
      p_ip: '192.168.1.1',
      p_user_agent: 'Mozilla/5.0',
    });
  });

  it('registrarRecuperacionPassword invoca registrar_recuperacion_password', async () => {
    const rpcMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const client = { rpc: rpcMock } as any;

    await registrarRecuperacionPassword(client, 'user@fge.cl', {
      ip: '10.0.0.1',
      userAgent: 'Chrome',
    });

    expect(rpcMock).toHaveBeenCalledWith('registrar_recuperacion_password', {
      p_correo: 'user@fge.cl',
      p_ip: '10.0.0.1',
      p_user_agent: 'Chrome',
    });
  });
});
