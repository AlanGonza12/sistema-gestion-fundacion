import { describe, expect, it } from 'vitest';
import { estadoAccesoInvitado } from './estado';

const acceso = { primerUso: '2026-10-21T12:00:00Z', vencimiento: '2026-10-22T12:00:00Z', revocadoEn: null };
describe('vigencia de Invitado (RNF6/RF69)', () => {
  it('es vigente antes del corte y vencido en el instante exacto o después', () => {
    expect(estadoAccesoInvitado(acceso, new Date('2026-10-22T11:59:59.999Z'))).toBe('vigente');
    expect(estadoAccesoInvitado(acceso, new Date('2026-10-22T12:00:00Z'))).toBe('vencido');
    expect(estadoAccesoInvitado(acceso, new Date('2026-10-23T12:00:00Z'))).toBe('vencido');
  });
  it('revocar prevalece aunque falten horas para vencer', () => {
    expect(estadoAccesoInvitado({ ...acceso, revocadoEn: '2026-10-21T13:00:00Z' }, new Date('2026-10-21T14:00:00Z'))).toBe('revocado');
  });
  it('sin primer uso no ha empezado el plazo; datos temporales incompletos deniegan vigencia', () => {
    expect(estadoAccesoInvitado({ ...acceso, primerUso: null, vencimiento: null })).toBe('sin_usar');
    expect(estadoAccesoInvitado({ ...acceso, vencimiento: null })).toBe('vencido');
    expect(estadoAccesoInvitado({ ...acceso, vencimiento: 'fecha inválida' })).toBe('vencido');
  });
});
