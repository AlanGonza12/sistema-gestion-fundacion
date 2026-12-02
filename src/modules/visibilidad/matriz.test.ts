import { describe, expect, it } from 'vitest';
import { ROLES, type Rol } from '@/lib/constants';
import {
  CATEGORIAS, categoriasVisibles, esCategoria, exigirCategoria, puedeVer,
  VisibilidadDenegadaError, type Categoria,
} from './matriz';

// RF70: expectativas independientes de la implementación, tomadas de la tabla del documento.
const PUBLICAS = ['institucional', 'cifras_agregadas', 'multimedia_publicable'];
const INVITADO = [...PUBLICAS, 'organizacion_identificacion', 'organizacion_descripcion', 'planes'];
const PERSONAL = [...INVITADO, 'acciones', 'evidencias_no_publicables', 'datos_contacto', 'expediente_legal',
  'actas', 'compromisos', 'identidad_donante', 'cotizaciones'];
const CASOS: [Rol | null, string[]][] = [
  [null, PUBLICAS], [ROLES.VISITANTE, PUBLICAS], [ROLES.INVITADO, INVITADO],
  [ROLES.COORDINADOR, PERSONAL], [ROLES.ADMINISTRADOR, [...PERSONAL, 'auditoria']],
];

describe('matriz de visibilidad en servidor (RF12/RF70/RF93)', () => {
  for (const [rol, permitidas] of CASOS) {
    describe(`rol ${rol ?? 'sin sesión'}`, () => {
      for (const categoria of Object.values(CATEGORIAS)) {
        it(`${categoria}: ${permitidas.includes(categoria) ? 'permite' : 'deniega'}`, () => {
          expect(puedeVer(rol, categoria)).toBe(permitidas.includes(categoria));
          if (permitidas.includes(categoria)) expect(() => exigirCategoria(rol, categoria)).not.toThrow();
          else expect(() => exigirCategoria(rol, categoria)).toThrow(VisibilidadDenegadaError);
        });
      }
      it('enumera exactamente las categorías previstas', () => {
        expect(categoriasVisibles(rol).sort()).toEqual([...permitidas].sort());
      });
    });
  }

  it.each(['__proto__', 'constructor', 'toString', '', 'administrador', null, undefined, {}, []])(
    'rechaza la categoría manipulada %j incluso para administrador', (valor) => {
      expect(esCategoria(valor)).toBe(false);
      expect(puedeVer(ROLES.ADMINISTRADOR, valor as Categoria)).toBe(false);
      expect(() => exigirCategoria(ROLES.ADMINISTRADOR, valor)).toThrow(VisibilidadDenegadaError);
    },
  );

  it('un rol no reconocido no obtiene permisos por coincidencias de nombre', () => {
    expect(puedeVer('superadmin' as Rol, CATEGORIAS.INSTITUCIONAL)).toBe(false);
    expect(categoriasVisibles('superadmin' as Rol)).toEqual([]);
  });
});
