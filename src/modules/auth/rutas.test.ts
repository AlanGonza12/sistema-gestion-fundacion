import { describe, expect, it } from 'vitest';
import { ROLES } from '@/lib/constants';
import { esRutaPublica, resolverRedireccionAcceso } from './rutas';

describe('rutas publicas', () => {
  it('reconoce el sitio publico y las pantallas de acceso', () => {
    expect(esRutaPublica('/')).toBe(true);
    expect(esRutaPublica('/login')).toBe(true);
    expect(esRutaPublica('/restablecer-password/nueva')).toBe(true);
    expect(esRutaPublica('/app')).toBe(false);
    expect(esRutaPublica('/admin')).toBe(false);
  });
});

describe('resolverRedireccionAcceso', () => {
  it('redirige /app a login cuando no hay sesion', () => {
    expect(
      resolverRedireccionAcceso({
        pathname: '/app',
        method: 'GET',
        autenticado: false,
        rol: null,
      })
    ).toBe('/login?redirect=%2Fapp');
  });

  it('redirige /admin a login cuando no hay sesion', () => {
    expect(
      resolverRedireccionAcceso({
        pathname: '/admin',
        method: 'GET',
        autenticado: false,
        rol: null,
      })
    ).toBe('/login');
  });

  it('rechaza a un Coordinador que intenta entrar a /admin', () => {
    expect(
      resolverRedireccionAcceso({
        pathname: '/admin/usuarios',
        method: 'GET',
        autenticado: true,
        rol: ROLES.COORDINADOR,
      })
    ).toBe('/app');
  });

  it('permite al Administrador entrar a /admin', () => {
    expect(
      resolverRedireccionAcceso({
        pathname: '/admin/usuarios',
        method: 'GET',
        autenticado: true,
        rol: ROLES.ADMINISTRADOR,
      })
    ).toBeNull();
  });

  it('expulsa de /app a un usuario autenticado sin perfil activo', () => {
    expect(
      resolverRedireccionAcceso({
        pathname: '/app',
        method: 'GET',
        autenticado: true,
        rol: null,
      })
    ).toBe('/login');
  });

  it('deja al Invitado consultar con GET pero rechaza escrituras', () => {
    expect(
      resolverRedireccionAcceso({
        pathname: '/app',
        method: 'GET',
        autenticado: true,
        rol: ROLES.INVITADO,
      })
    ).toBeNull();

    expect(
      resolverRedireccionAcceso({
        pathname: '/app/organizaciones',
        method: 'POST',
        autenticado: true,
        rol: ROLES.INVITADO,
      })
    ).toBe('/app');
  });

  it('el Invitado no entra a Actas ni Compromisos, ni siquiera a consultar (RF70)', () => {
    for (const pathname of ['/app/actas', '/app/actas/9', '/app/compromisos', '/app/compromisos/9']) {
      expect(resolverRedireccionAcceso({ pathname, method: 'GET', autenticado: true, rol: ROLES.INVITADO })).toBe('/app');
    }
    expect(
      resolverRedireccionAcceso({ pathname: '/app/actas-otra', method: 'GET', autenticado: true, rol: ROLES.INVITADO })
    ).toBeNull();
    expect(
      resolverRedireccionAcceso({ pathname: '/app/actas', method: 'GET', autenticado: true, rol: ROLES.COORDINADOR })
    ).toBeNull();
  });
});
