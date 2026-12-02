import { INTENTOS_FALLIDOS_MAX, MINUTOS_BLOQUEO } from '@/lib/constants';

export type EstadoIntentosLogin = {
  fallidos: number;
  bloqueadoHasta: Date | null;
};

export const estadoIntentosInicial: EstadoIntentosLogin = {
  fallidos: 0,
  bloqueadoHasta: null,
};

/**
 * Regla pura de bloqueo de login (RNF4).
 *
 * La persistencia debe vivir en una tabla de seguridad o mecanismo equivalente
 * acordado en Fase 0. Esta funcion existe para que la regla no quede mezclada
 * con Supabase Auth ni con la interfaz.
 */
export function registrarIntentoFallido(
  estado: EstadoIntentosLogin,
  ahora: Date = new Date()
): EstadoIntentosLogin {
  if (estaBloqueado(estado, ahora)) return estado;

  const fallidos = estado.fallidos + 1;
  const bloqueadoHasta =
    fallidos >= INTENTOS_FALLIDOS_MAX
      ? new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60 * 1000)
      : null;

  return { fallidos, bloqueadoHasta };
}

export function limpiarIntentos(): EstadoIntentosLogin {
  return estadoIntentosInicial;
}

export function estaBloqueado(
  estado: EstadoIntentosLogin,
  ahora: Date = new Date()
): boolean {
  return estado.bloqueadoHasta !== null && estado.bloqueadoHasta > ahora;
}
