import { ROLES, type Rol } from '@/lib/constants';

/**
 * Matriz de visibilidad de la informacion por rol.
 *
 * Requerimientos: RF12, RF70, RF91, RF93 · seccion "Visibilidad de la
 * informacion por rol" del documento.
 *
 * Esta tabla es la traduccion literal de esa seccion. Se declara aqui, en un
 * solo lugar, porque RF70 exige aplicarla EN EL SERVIDOR: la restriccion debe
 * mantenerse aunque la peticion llegue fuera de la interfaz.
 *
 * ADVERTENCIA: este archivo NO es la frontera de seguridad. La frontera son
 * las politicas RLS de PostgreSQL (RNF38). Esta matriz sirve para decidir que
 * se serializa hacia el cliente y que se muestra en cada vista; una fila que
 * el rol no deba ver no debe llegar siquiera desde la base de datos.
 */

/** Categorias de informacion reconocidas por el documento. */
export const CATEGORIAS = {
  INSTITUCIONAL: 'institucional',
  CIFRAS_AGREGADAS: 'cifras_agregadas',
  MULTIMEDIA_PUBLICABLE: 'multimedia_publicable',
  ORGANIZACION_IDENTIFICACION: 'organizacion_identificacion',
  ORGANIZACION_DESCRIPCION: 'organizacion_descripcion',
  PLANES: 'planes',
  ACCIONES: 'acciones',
  EVIDENCIAS_NO_PUBLICABLES: 'evidencias_no_publicables',
  DATOS_CONTACTO: 'datos_contacto',
  EXPEDIENTE_LEGAL: 'expediente_legal',
  ACTAS: 'actas',
  COMPROMISOS: 'compromisos',
  IDENTIDAD_DONANTE: 'identidad_donante',
  COTIZACIONES: 'cotizaciones',
  AUDITORIA: 'auditoria',
} as const;

export type Categoria = (typeof CATEGORIAS)[keyof typeof CATEGORIAS];

/** Roles que pueden consultar cada categoria. */
const MATRIZ: Record<Categoria, readonly Rol[]> = {
  [CATEGORIAS.INSTITUCIONAL]: [
    ROLES.VISITANTE,
    ROLES.INVITADO,
    ROLES.COORDINADOR,
    ROLES.ADMINISTRADOR,
  ],
  [CATEGORIAS.CIFRAS_AGREGADAS]: [
    ROLES.VISITANTE,
    ROLES.INVITADO,
    ROLES.COORDINADOR,
    ROLES.ADMINISTRADOR,
  ],
  [CATEGORIAS.MULTIMEDIA_PUBLICABLE]: [
    ROLES.VISITANTE,
    ROLES.INVITADO,
    ROLES.COORDINADOR,
    ROLES.ADMINISTRADOR,
  ],
  [CATEGORIAS.ORGANIZACION_IDENTIFICACION]: [
    ROLES.INVITADO,
    ROLES.COORDINADOR,
    ROLES.ADMINISTRADOR,
  ],
  [CATEGORIAS.ORGANIZACION_DESCRIPCION]: [
    ROLES.INVITADO,
    ROLES.COORDINADOR,
    ROLES.ADMINISTRADOR,
  ],
  [CATEGORIAS.PLANES]: [ROLES.INVITADO, ROLES.COORDINADOR, ROLES.ADMINISTRADOR],
  // Invitado consulta el avance del Plan, sin el desglose operativo acordado en la revisión de T02.
  [CATEGORIAS.ACCIONES]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],

  // A partir de aqui, el Invitado queda fuera: son datos personales,
  // documentos de identidad o antecedentes de terceros.
  [CATEGORIAS.EVIDENCIAS_NO_PUBLICABLES]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],
  [CATEGORIAS.DATOS_CONTACTO]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],
  [CATEGORIAS.EXPEDIENTE_LEGAL]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],
  [CATEGORIAS.ACTAS]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],
  [CATEGORIAS.COMPROMISOS]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],
  [CATEGORIAS.IDENTIDAD_DONANTE]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],

  // El formulario de cotizacion es publico (RF86), pero las solicitudes ya
  // recibidas solo las consultan los roles internos (RF100).
  [CATEGORIAS.COTIZACIONES]: [ROLES.COORDINADOR, ROLES.ADMINISTRADOR],

  // Solo el Administrador (RF65).
  [CATEGORIAS.AUDITORIA]: [ROLES.ADMINISTRADOR],
};

/**
 * Responde si un rol puede consultar una categoria de informacion.
 *
 * Un usuario sin sesion se trata como Visitante: es el unico rol que no
 * requiere cuenta.
 */
export function puedeVer(rol: Rol | null, categoria: Categoria): boolean {
  // RF70: una categoría manipulada en ejecución se deniega, incluidas claves del prototipo.
  if (!esCategoria(categoria)) return false;
  return MATRIZ[categoria].includes(rol ?? ROLES.VISITANTE);
}

export function esCategoria(valor: unknown): valor is Categoria {
  return typeof valor === 'string' && Object.hasOwn(MATRIZ, valor);
}

export class VisibilidadDenegadaError extends Error {
  readonly status = 403;

  constructor() {
    super('No autorizado');
    this.name = 'VisibilidadDenegadaError';
  }
}

/** RF70: se invoca antes de consultar; el rol proviene del contexto verificado del servidor. */
export function exigirCategoria(rol: Rol | null, categoria: unknown): asserts categoria is Categoria {
  if (!esCategoria(categoria) || !puedeVer(rol, categoria)) throw new VisibilidadDenegadaError();
}

/** Categorias visibles para un rol. Util para armar menus y navegacion. */
export function categoriasVisibles(rol: Rol | null): Categoria[] {
  const efectivo = rol ?? ROLES.VISITANTE;
  return (Object.keys(MATRIZ) as Categoria[]).filter((c) => MATRIZ[c].includes(efectivo));
}
