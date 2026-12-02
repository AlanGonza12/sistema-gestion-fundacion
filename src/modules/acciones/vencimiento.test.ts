import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ESTADOS_ACCION } from '@/lib/constants';
import { fechaLocal } from '@/lib/fechas';
import { prepararAccion, type AccionConsulta } from './queries';
import { diasRestantes, estaVencida } from './urgencia';

/**
 * Vencimiento por dia de calendario y por pais (RF80, RNF30).
 *
 * Las fechas llegan de PostgreSQL como AAAA-MM-DD. Convertirlas con
 * new Date() las vuelve medianoche UTC, y con la hora local de Chile caen en
 * el dia anterior: una Accion que vence hoy aparecia vencida. Se fija la zona
 * del proceso en Chile para que la prueba falle con esa conversion en
 * cualquier equipo, tambien en uno configurado en UTC.
 */
const ZONA_ORIGINAL = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'America/Santiago';
});
afterAll(() => {
  process.env.TZ = ZONA_ORIGINAL;
});

const EN_DESARROLLO = ESTADOS_ACCION.EN_DESARROLLO;

const ZONAS = {
  CL: 'America/Santiago',
  AR: 'America/Argentina/Buenos_Aires',
  UY: 'America/Montevideo',
} as const;

function accion(fechaTermino: string, zona: string): AccionConsulta {
  return {
    fecha_termino: fechaTermino,
    estado: EN_DESARROLLO,
    pais: { zona_horaria: zona },
  } as unknown as AccionConsulta;
}

describe('fechas AAAA-MM-DD como dia de calendario', () => {
  it('una Accion que vence hoy no esta vencida, a cualquier hora del dia local', () => {
    expect(estaVencida('2026-10-06', EN_DESARROLLO, new Date(2026, 9, 6, 0, 1))).toBe(false);
    expect(estaVencida('2026-10-06', EN_DESARROLLO, new Date(2026, 9, 6, 23, 59))).toBe(false);
    expect(estaVencida('2026-10-06', EN_DESARROLLO, '2026-10-06')).toBe(false);
  });

  it('vence recien al dia siguiente', () => {
    expect(estaVencida('2026-10-06', EN_DESARROLLO, '2026-10-07')).toBe(true);
    expect(diasRestantes('2026-10-06', '2026-10-07')).toBe(-1);
  });

  it('cuenta los dias sin desplazarse por el cambio de horario', () => {
    // Chile adelanta la hora el primer domingo de septiembre.
    expect(diasRestantes('2026-09-07', '2026-09-05')).toBe(2);
    expect(diasRestantes('2026-04-06', '2026-04-04')).toBe(2);
  });
});

describe('hoy segun el pais de la Accion', () => {
  // 16 de junio 03:30 UTC: en Chile (UTC-4 en invierno) son las 23:30 del 15;
  // en Argentina y Uruguay (UTC-3), las 00:30 del 16.
  const INSTANTE = new Date('2026-06-16T03:30:00Z');

  it('la fecha local de cada pais es la esperada', () => {
    expect(fechaLocal(ZONAS.CL, INSTANTE)).toBe('2026-06-15');
    expect(fechaLocal(ZONAS.AR, INSTANTE)).toBe('2026-06-16');
    expect(fechaLocal(ZONAS.UY, INSTANTE)).toBe('2026-06-16');
  });

  it('en Chile la Accion que vence el 15 sigue a tiempo; en Argentina y Uruguay ya vencio', () => {
    expect(prepararAccion(accion('2026-06-15', ZONAS.CL), INSTANTE).vencida).toBe(false);
    expect(prepararAccion(accion('2026-06-15', ZONAS.AR), INSTANTE).vencida).toBe(true);
    expect(prepararAccion(accion('2026-06-15', ZONAS.UY), INSTANTE).vencida).toBe(true);
  });

  it('el reloj del servidor en UTC no adelanta el vencimiento', () => {
    // 6 de octubre 23:30 en los tres paises (UTC-3); el servidor ya esta en el 7.
    const noche = new Date('2026-10-07T02:30:00Z');
    for (const zona of Object.values(ZONAS)) {
      expect(prepararAccion(accion('2026-10-06', zona), noche).vencida).toBe(false);
    }
  });
});
