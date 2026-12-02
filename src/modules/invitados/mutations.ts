import type { CorreoInvitados, RepositorioInvitados } from './contratos';
import { decisionInvitadoSchema, gestionarAccesoInvitadoSchema, solicitudInvitadoSchema,
  type SolicitudInvitadoInput } from './schemas';
import { enlaceInvitado, nuevaEmisionInvitado } from './secretos';
import { ErrorInvitados } from './errores';

export async function solicitarAccesoInvitado(repo: RepositorioInvitados, input: SolicitudInvitadoInput) {
  await repo.solicitar(solicitudInvitadoSchema.parse(input));
  return { ok: true as const };
}

async function enviarEmision(repo: RepositorioInvitados, correo: CorreoInvitados,
  emision: NonNullable<Awaited<ReturnType<RepositorioInvitados['decidir']>>>, token: string, siteUrl: string) {
  let proveedorId: string;
  try {
    const resultado = await correo.enviar({ correo: emision.correo, nombre: emision.nombre,
      enlace: enlaceInvitado(siteUrl, token), emisionId: emision.emisionId });
    proveedorId = resultado.id;
  } catch {
    await repo.confirmarEnvio({ accesoId: emision.accesoId, emisionId: emision.emisionId,
      enviado: false, proveedorId: null });
    return { estadoEnvio: 'fallido' as const };
  }
  // Hasta esta confirmación el enlace está inhabilitado en persistencia.
  await repo.confirmarEnvio({ accesoId: emision.accesoId, emisionId: emision.emisionId,
    enviado: true, proveedorId });
  return { estadoEnvio: 'enviado' as const };
}

export async function decidirSolicitudInvitado(repo: RepositorioInvitados, correo: CorreoInvitados,
  input: unknown, siteUrl: string) {
  const decision = decisionInvitadoSchema.parse(input);
  const secreto = nuevaEmisionInvitado();
  const emision = await repo.decidir(decision, { tokenHash: secreto.tokenHash, emisionId: secreto.emisionId });
  if (decision.decision === 'rechazar') return { estado: 'rechazada' as const };
  if (!emision || emision.solicitudId !== decision.solicitudId || emision.emisionId !== secreto.emisionId) {
    throw new ErrorInvitados('No se pudo preparar el acceso aprobado.', 503);
  }
  const resultado = await enviarEmision(repo, correo, emision, secreto.token, siteUrl);
  return { estado: 'aprobada' as const, ...resultado };
}

export async function reenviarAccesoInvitado(repo: RepositorioInvitados, correo: CorreoInvitados,
  input: unknown, siteUrl: string) {
  const { solicitudId } = gestionarAccesoInvitadoSchema.parse(input);
  const secreto = nuevaEmisionInvitado();
  const emision = await repo.reemitir(solicitudId, { tokenHash: secreto.tokenHash, emisionId: secreto.emisionId });
  if (emision.solicitudId !== solicitudId || emision.emisionId !== secreto.emisionId) {
    throw new ErrorInvitados('No se pudo preparar el reenvío.', 503);
  }
  return enviarEmision(repo, correo, emision, secreto.token, siteUrl);
}

export async function revocarAccesoInvitado(repo: RepositorioInvitados, input: unknown) {
  const { solicitudId } = gestionarAccesoInvitadoSchema.parse(input);
  await repo.revocar(solicitudId);
  return { ok: true as const };
}
