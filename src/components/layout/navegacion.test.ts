
import { describe, expect, it } from 'vitest';
import { ROLES } from '@/lib/constants';
import { enlacesMenu, esEnlaceActivo } from './navegacion';

describe('enlacesMenu', () => {
  const rutasGestion = [
    '/app',
    '/app/organizaciones',
    '/app/planes',
  ];

  it('el Coordinador ve los módulos principales sin administración', () => {
    const rutas = enlacesMenu(ROLES.COORDINADOR).map((e) => e.href);
    expect(rutas).toEqual([...rutasGestion, '/app/cotizaciones', '/app/reportes']);

  });

  it('ofrece Cotizaciones solo al Administrador y Coordinador', () => {
    for (const rol of [ROLES.ADMINISTRADOR, ROLES.COORDINADOR]) {
      expect(enlacesMenu(rol).map(e => e.href)).toContain('/app/cotizaciones');
    }
    for (const rol of [ROLES.INVITADO, null]) {
      expect(enlacesMenu(rol).map(e => e.href)).not.toContain('/app/cotizaciones');
    }
  });

  it('el Invitado ve solo los módulos principales (RF70)', () => {
    const rutas = enlacesMenu(ROLES.INVITADO).map((e) => e.href);

    expect(rutas).toEqual(rutasGestion);
    expect(rutas).not.toContain('/app/actas');
    expect(rutas).not.toContain('/app/compromisos');
  });

  it('el Administrador ve los módulos principales y la administración', () => {
    const rutas = enlacesMenu(ROLES.ADMINISTRADOR).map((e) => e.href);

    for (const ruta of rutasGestion) {
      expect(rutas).toContain(ruta);
    }

    expect(rutas).toContain('/admin/usuarios');
    expect(rutas).toContain('/admin/paises');
    expect(rutas).toContain('/admin/coberturas');
    expect(rutas).toContain('/admin/programas');
    expect(rutas).toContain('/admin/invitados');
  });
});

describe('esEnlaceActivo', () => {
  const panel = { href: '/app', texto: 'Panel', exacta: true };
  const planes = { href: '/app/planes', texto: 'Planes' };

  it('el Panel solo se marca en su ruta exacta', () => {
    expect(esEnlaceActivo(panel, '/app')).toBe(true);
    expect(esEnlaceActivo(panel, '/app/planes')).toBe(false);
  });

  it('una sección se marca también en sus subrutas', () => {
    expect(esEnlaceActivo(planes, '/app/planes/9')).toBe(true);
    expect(esEnlaceActivo(planes, '/app/planes/')).toBe(true);
  });

  it('compara por segmentos y no por prefijo de texto', () => {
    expect(esEnlaceActivo(planes, '/app/planes-archivados')).toBe(false);
  });
});
