import type { DecisionInvitado, EmisionInvitado, SolicitudInvitado } from './schemas';

/** Frontera de persistencia: la base valida identidad, transacciones y reloj. */
export interface RepositorioInvitados {
  solicitar(input: SolicitudInvitado): Promise<void>;
  decidir(input: DecisionInvitado, emision: { tokenHash: string; emisionId: string }): Promise<EmisionInvitado | null>;
  reemitir(solicitudId: string, emision: { tokenHash: string; emisionId: string }): Promise<EmisionInvitado>;
  confirmarEnvio(input: { accesoId: string; emisionId: string; enviado: boolean; proveedorId: string | null }): Promise<void>;
  revocar(solicitudId: string): Promise<void>;
}

export interface CorreoInvitados {
  enviar(input: { correo: string; nombre: string; enlace: string; emisionId: string }): Promise<{ id: string }>;
}
