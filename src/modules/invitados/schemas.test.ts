import { describe, expect, it } from 'vitest';
import { consultaInvitadoSchema, decisionInvitadoSchema, solicitudInvitadoSchema } from './schemas';

const id = 'a1000000-0000-4000-8000-000000000001';
describe('solicitud y entradas de Invitado (RF09/RF12)', () => {
  it('exige únicamente nombre y correo; normaliza sin crear permisos', () => {
    expect(solicitudInvitadoSchema.parse({ nombre: ' Ana Pérez ', correo: ' ANA@EJEMPLO.TEST ', rol: 'administrador' }))
      .toEqual({ nombre: 'Ana Pérez', correo: 'ana@ejemplo.test', institucion: null, motivo: null });
  });
  it.each([{ nombre: '', correo: 'a@b.test' }, { nombre: ' ', correo: 'a@b.test' },
    { nombre: 'Ana', correo: 'invalido' }, { nombre: 'Ana', correo: '' }])('rechaza obligatorios inválidos %j', (input) => {
    expect(solicitudInvitadoSchema.safeParse(input).success).toBe(false);
  });
  it('recorta opcionales y rechaza excesos', () => {
    expect(solicitudInvitadoSchema.parse({ nombre: 'Ana', correo: 'a@b.test', institucion: ' ', motivo: ' Consulta ' }).motivo)
      .toBe('Consulta');
    expect(solicitudInvitadoSchema.safeParse({ nombre: 'Ana', correo: 'a@b.test', motivo: 'x'.repeat(2001) }).success).toBe(false);
  });
  it('decidir requiere identificador y una de las dos decisiones', () => {
    expect(decisionInvitadoSchema.safeParse({ solicitudId: id, decision: 'aprobar' }).success).toBe(true);
    expect(decisionInvitadoSchema.safeParse({ solicitudId: id, decision: 'revocar' }).success).toBe(false);
  });
  it('no admite categorías internas ni omitir los padres de navegación', () => {
    expect(consultaInvitadoSchema.safeParse({ paisId: id, categoria: 'actas' }).success).toBe(false);
    expect(consultaInvitadoSchema.safeParse({ paisId: id, categoria: 'acciones' }).success).toBe(false);
    expect(consultaInvitadoSchema.safeParse({ paisId: id, categoria: 'acciones', organizacionId: id, planId: id }).success).toBe(false);
    expect(consultaInvitadoSchema.parse({ paisId: id, categoria: 'planes', organizacionId: id }).pagina).toBe(1);
  });
});
