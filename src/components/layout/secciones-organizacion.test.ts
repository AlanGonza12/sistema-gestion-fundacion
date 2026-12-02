import { describe, expect, it } from 'vitest';
import { ROLES } from '@/lib/constants';
import { seccionesOrganizacion } from './secciones-organizacion';

const ID = 'org-1';

describe('seccionesOrganizacion (RF21)', () => {
  it('las secciones implementadas tienen enlace y las futuras permanecen deshabilitadas', () => {
    const conEnlace = seccionesOrganizacion(ID, ROLES.COORDINADOR, 'ficha')
      .filter((s) => s.href !== null)
      .map((s) => s.clave);
    expect(conEnlace).toEqual(['ficha', 'diagnostico', 'legal', 'programas', 'planes', 'acciones', 'actas', 'compromisos', 'donaciones']);
  });

  it('las secciones de fases posteriores aparecen deshabilitadas, no ocultas', () => {
    const evidencias = seccionesOrganizacion(ID, ROLES.COORDINADOR, 'ficha').find((s) => s.clave === 'evidencias');
    expect(evidencias).toMatchObject({ href: null });
  });

  it('una seccion se habilita cuando llega su fase', () => {
    const evidencias = seccionesOrganizacion(ID, ROLES.COORDINADOR, 'ficha', 3).find((s) => s.clave === 'evidencias');
    expect(evidencias?.href).toBe(`/app/organizaciones/${ID}/evidencias`);
  });

  it('el Invitado no ve actas, compromisos ni donaciones, ni siquiera deshabilitadas (RF70)', () => {
    const claves = seccionesOrganizacion(ID, ROLES.INVITADO, 'ficha').map((s) => s.clave);
    expect(claves).not.toContain('actas');
    expect(claves).not.toContain('compromisos');
    expect(claves).not.toContain('donaciones');
    expect(claves).toContain('planes');
  });

  it('el Coordinador y el Administrador ven las once secciones', () => {
    expect(seccionesOrganizacion(ID, ROLES.COORDINADOR, 'ficha')).toHaveLength(11);
    expect(seccionesOrganizacion(ID, ROLES.ADMINISTRADOR, 'ficha')).toHaveLength(11);
  });

  it('marca solo la seccion actual', () => {
    const actuales = seccionesOrganizacion(ID, ROLES.COORDINADOR, 'planes').filter((s) => s.actual);
    expect(actuales.map((s) => s.clave)).toEqual(['planes']);
  });
});
