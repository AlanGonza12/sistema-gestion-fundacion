import { ROLES, type Rol } from '@/lib/constants';

/**
 * Reglas de navegacion protegida.
 *
 * Esto no reemplaza RLS: solo decide redirecciones y experiencia de usuario.
 * Se separa del middleware para poder probar los casos de Fase 0 sin levantar
 * Astro ni Supabase.
 */

export const RUTAS_PUBLICAS = [
  '/',
  '/nosotros',
  '/programas',
  '/cotizacion',
  '/solicitar-acceso',
  '/login',
  '/restablecer-password',
  '/invitado',
] as const;

const PREFIJO_APP = '/app';

/**
 * Secciones que la matriz de visibilidad deja fuera del Invitado: datos de
 * contacto y antecedentes de terceros (RF70). RLS ya le devuelve vacio; esto
 * evita mostrarle una pantalla que no le corresponde.
 */
const RUTAS_SOLO_PERSONAL = ['/app/actas', '/app/compromisos'] as const;
const PREFIJO_ADMIN = '/admin';

export type ContextoAcceso = {
  pathname: string;
  method: string;
  autenticado: boolean;
  rol: Rol | null;
};

export function esRutaPublica(pathname: string): boolean {
  return RUTAS_PUBLICAS.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

export function resolverRedireccionAcceso({
  pathname,
  method,
  autenticado,
  rol,
}: ContextoAcceso): string | null {
  if (pathname.startsWith(PREFIJO_APP) && !autenticado) {
    return `/login?redirect=${encodeURIComponent(pathname)}`;
  }

  if (pathname.startsWith(PREFIJO_APP) && autenticado && !rol) {
    return '/login';
  }

  if (pathname.startsWith(PREFIJO_ADMIN)) {
    if (!autenticado) return '/login';
    if (rol !== ROLES.ADMINISTRADOR) return '/app';
  }

  if (
    rol === ROLES.INVITADO &&
    RUTAS_SOLO_PERSONAL.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`))
  ) {
    return '/app';
  }

  if (rol === ROLES.INVITADO && pathname.startsWith(PREFIJO_APP)) {
    const esConsulta = method.toUpperCase() === 'GET';
    if (!esConsulta) return '/app';
  }

  return null;
}
