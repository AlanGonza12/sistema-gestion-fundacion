import { describe, expect, it } from 'vitest';
import {
  estadoIntentosInicial,
  estaBloqueado,
  limpiarIntentos,
  registrarIntentoFallido,
} from './bloqueo';

const AHORA = new Date('2026-09-16T12:00:00Z');

describe('bloqueo de login', () => {
  it('bloquea tras tres intentos fallidos durante quince minutos', () => {
    const uno = registrarIntentoFallido(estadoIntentosInicial, AHORA);
    const dos = registrarIntentoFallido(uno, AHORA);
    const tres = registrarIntentoFallido(dos, AHORA);

    expect(uno.bloqueadoHasta).toBeNull();
    expect(dos.bloqueadoHasta).toBeNull();
    expect(estaBloqueado(tres, AHORA)).toBe(true);
    expect(tres.bloqueadoHasta?.toISOString()).toBe('2026-09-16T12:15:00.000Z');
  });

  it('deja de bloquear al terminar la ventana', () => {
    const bloqueado = registrarIntentoFallido(
      registrarIntentoFallido(registrarIntentoFallido(estadoIntentosInicial, AHORA), AHORA),
      AHORA
    );

    expect(estaBloqueado(bloqueado, new Date('2026-09-16T12:14:59Z'))).toBe(true);
    expect(estaBloqueado(bloqueado, new Date('2026-09-16T12:15:01Z'))).toBe(false);
  });

  it('limpia los intentos despues de un login exitoso', () => {
    expect(limpiarIntentos()).toEqual(estadoIntentosInicial);
  });
});
