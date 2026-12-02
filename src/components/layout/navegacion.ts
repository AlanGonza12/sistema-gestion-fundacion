import { ROLES, type Rol } from '@/lib/constants';

export type EnlaceMenu = {
  href: string;
  texto: string;
  /** Activo solo en la ruta exacta; sin esto, tambien en sus subrutas. */
  exacta?: boolean;
};

/**
 * Entradas del menú principal por rol.
 *
 * Se mantiene una navegación lateral limpia enfocada en los módulos núcleo:
 * Inicio, Organizaciones y Planes de Intervención. Actas, Compromisos y Evidencias
 * se abren desde sus registros; Donaciones desde la Organización.
 */
export function enlacesMenu(rol: Rol | null): EnlaceMenu[] {
  const gestion: EnlaceMenu[] = [
    { href: '/app', texto: 'Inicio', exacta: true },
    { href: '/app/organizaciones', texto: 'Organizaciones' },
    { href: '/app/planes', texto: 'Planes de intervención' },
  ];

  if (rol === ROLES.ADMINISTRADOR || rol === ROLES.COORDINADOR) {
    gestion.push(
      { href: '/app/cotizaciones', texto: 'Cotizaciones' },
      { href: '/app/reportes', texto: 'Reportes' },
    );
  }

  if (rol !== ROLES.ADMINISTRADOR) return gestion;

  // Accesos exclusivos de administración
  return [
    ...gestion,
    { href: '/admin/usuarios', texto: 'Usuarios' },
    { href: '/admin/paises', texto: 'Países' },
    { href: '/admin/coberturas', texto: 'Coberturas' },
    { href: '/admin/programas', texto: 'Programas' },
    { href: '/admin/invitados', texto: 'Invitados' },
    { href: '/admin/auditoria', texto: 'Auditoría' },
  ];
}

export function esEnlaceActivo(enlace: EnlaceMenu, pathname: string): boolean {
  const ruta = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  if (ruta === enlace.href) return true;
  return !enlace.exacta && ruta.startsWith(`${enlace.href}/`);
}
