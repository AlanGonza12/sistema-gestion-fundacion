import { describe, it, expect, vi, beforeEach } from 'vitest';
import { contenidoCorreoInvitado, crearCorreoInvitados } from './correo';

const mockSend = vi.fn();

vi.mock('resend', () => {
  return {
    Resend: class {
      emails = { send: mockSend };
    },
  };
});

describe('invitados/correo (RF10)', () => {
  beforeEach(() => {
    mockSend.mockReset();
  });

  it('contenidoCorreoInvitado genera el texto plano con el nombre y enlace', () => {
    const contenido = contenidoCorreoInvitado('María', 'https://fge.test/invitado/acceder?token=xyz');
    expect(contenido.subject).toContain('Tu acceso de consulta');
    expect(contenido.text).toContain('Hola, María');
    expect(contenido.text).toContain('https://fge.test/invitado/acceder?token=xyz');
  });

  it('crearCorreoInvitados lanza ErrorInvitados si falta apiKey o remitente', async () => {
    const correoSinKey = crearCorreoInvitados(undefined, 'no-reply@fge.cl');
    await expect(
      correoSinKey.enviar({ correo: 'test@fge.cl', nombre: 'Test', enlace: 'https://test', emisionId: 'e1' })
    ).rejects.toThrow('El correo no está configurado.');
  });

  it('crearCorreoInvitados envía correo con idempotencyKey usando Resend', async () => {
    mockSend.mockResolvedValue({ data: { id: 'email-id-123' }, error: null });

    const remitente = 'Fundación Gestionar Esperanzas <contacto@fge.cl>';
    const cliente = crearCorreoInvitados('re_123', remitente);

    const res = await cliente.enviar({
      correo: 'maria@test.cl',
      nombre: 'María',
      enlace: 'https://fge.test/acceso',
      emisionId: 'emision-1',
    });

    expect(res).toEqual({ id: 'email-id-123' });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: remitente,
        to: 'maria@test.cl',
      }),
      { idempotencyKey: 'invitados/emision-1' }
    );
  });
});
