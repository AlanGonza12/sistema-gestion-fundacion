/** RF10/RNF6: el reloj de persistencia decide; esta función presenta el estado. */
export function estadoAccesoInvitado(acceso: {
  primerUso: string | null; vencimiento: string | null; revocadoEn: string | null;
}, ahora = new Date()): 'sin_usar' | 'vigente' | 'vencido' | 'revocado' {
  if (acceso.revocadoEn) return 'revocado';
  if (!acceso.primerUso) return 'sin_usar';
  const vencimiento = acceso.vencimiento ? Date.parse(acceso.vencimiento) : NaN;
  return Number.isFinite(vencimiento) && vencimiento > ahora.getTime() ? 'vigente' : 'vencido';
}

/** Transiciones de la solicitud; emisión/envío y vigencia son estados separados. */
export function puedeDecidirSolicitud(estado: string) { return estado === 'pendiente'; }
