import type { Rol } from '@/lib/constants';
import {
  CATEGORIAS,
  puedeVer,
  type Categoria,
} from '@/modules/visibilidad/matriz';

/**
 * Antecedentes que se consultan desde una Organizacion (RF21, HU08, HU10).
 *
 * El orden sigue la jerarquia del documento.
 *
 * Las secciones de fases futuras se muestran deshabilitadas mientras
 * no exista todavía su pantalla.
 *
 * Una sección puede marcarse explícitamente como disponible cuando
 * ya fue implementada en la rama actual aunque pertenezca a una fase
 * posterior del plan general.
 */
export type ClaveSeccion =
  | 'ficha'
  | 'diagnostico'
  | 'legal'
  | 'programas'
  | 'planes'
  | 'acciones'
  | 'actas'
  | 'compromisos'
  | 'evidencias'
  | 'indicadores'
  | 'donaciones';

type DefinicionSeccion = {
  clave: ClaveSeccion;
  etiqueta: string;

  /** Categoria de la matriz de visibilidad que protege la seccion. */
  categoria: Categoria;

  /** Fase del plan general que construye la pantalla. */
  fase: number;

  /**
   * Permite habilitar una sección ya implementada sin activar
   * automáticamente todas las demás secciones de esa misma fase.
   */
  disponible?: boolean;

  ruta: (organizacionId: string) => string;
};

const SECCIONES: readonly DefinicionSeccion[] = [
  {
    clave: 'ficha',
    etiqueta: 'Ficha',
    categoria: CATEGORIAS.ORGANIZACION_IDENTIFICACION,
    fase: 1,
    ruta: (id) => `/app/organizaciones/${id}`,
  },

  {
    clave: 'diagnostico',
    etiqueta: 'Diagnóstico',
    categoria: CATEGORIAS.ORGANIZACION_DESCRIPCION,
    fase: 1,
    ruta: (id) =>
      `/app/organizaciones/${id}/diagnostico`,
  },

  {
    clave: 'legal',
    etiqueta: 'Expediente legal',
    categoria: CATEGORIAS.EXPEDIENTE_LEGAL,
    fase: 2,

    ruta: (id) =>
      `/app/organizaciones/${id}/legal`,
  },

  {
    clave: 'programas',
    etiqueta: 'Programas',
    categoria: CATEGORIAS.PLANES,
    fase: 1,
    ruta: (id) =>
      `/app/organizaciones/${id}/programas`,
  },

  {
    clave: 'planes',
    etiqueta: 'Planes de Intervención',
    categoria: CATEGORIAS.PLANES,
    fase: 1,
    ruta: (id) =>
      `/app/planes?organizacion=${id}`,
  },

  {
    clave: 'acciones',
    etiqueta: 'Acciones',
    categoria: CATEGORIAS.ACCIONES,
    fase: 2,
    ruta: (id) =>
      `/app/organizaciones/${id}/acciones`,
  },

  {
    clave: 'actas',
    etiqueta: 'Actas',
    categoria: CATEGORIAS.ACTAS,
    fase: 2,
    ruta: (id) =>
      `/app/organizaciones/${id}/actas`,
  },

  {
    clave: 'compromisos',
    etiqueta: 'Compromisos',
    categoria: CATEGORIAS.COMPROMISOS,
    fase: 2,
    ruta: (id) =>
      `/app/organizaciones/${id}/compromisos`,
  },

  {
    clave: 'evidencias',
    etiqueta: 'Evidencias',
    categoria: CATEGORIAS.MULTIMEDIA_PUBLICABLE,
    fase: 3,
    ruta: (id) =>
      `/app/organizaciones/${id}/evidencias`,
  },

  {
    clave: 'indicadores',
    etiqueta: 'Indicadores',
    categoria: CATEGORIAS.CIFRAS_AGREGADAS,
    fase: 3,
    ruta: (id) =>
      `/app/organizaciones/${id}/indicadores`,
  },

  {
    clave: 'donaciones',
    etiqueta: 'Donaciones',
    categoria: CATEGORIAS.IDENTIDAD_DONANTE,
    fase: 3,
    // RF21/RF54: el módulo ya existe y reemplaza su entrada lateral.
    disponible: true,
    ruta: (id) =>
      `/app/organizaciones/${id}/donaciones`,
  },
];

/**
 * Fase en curso: habilita las secciones construidas hasta ella. En la Fase 2
 * llegan Expediente legal, Acciones, Actas y Compromisos.
 */
export const FASE_ACTUAL = 2;

export type SeccionOrganizacion = {
  clave: ClaveSeccion;
  etiqueta: string;

  /** null cuando la seccion aun no existe. */
  href: string | null;

  actual: boolean;
};

/**
 * Secciones que el rol puede ver, en orden.
 *
 * Las secciones prohibidas por la matriz ni siquiera se muestran.
 * La seguridad real continúa viviendo en RLS.
 */
export function seccionesOrganizacion(
  organizacionId: string,
  rol: Rol | null,
  actual: ClaveSeccion,
  faseActual: number = FASE_ACTUAL
): SeccionOrganizacion[] {
  return SECCIONES
    .filter((seccion) =>
      puedeVer(
        rol,
        seccion.categoria
      )
    )
    .map((seccion) => {
      const habilitada =
        seccion.disponible === true ||
        seccion.fase <= faseActual;

      return {
        clave: seccion.clave,
        etiqueta: seccion.etiqueta,
        href: habilitada
          ? seccion.ruta(organizacionId)
          : null,
        actual:
          seccion.clave === actual,
      };
    });
}
