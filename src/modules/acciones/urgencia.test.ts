import { describe, it, expect } from 'vitest';
import { calcularUrgencia, diasRestantes, estaVencida, etiquetaUrgencia } from './urgencia';
import { ESTADOS_ACCION, URGENCIA } from '@/lib/constants';

/**
 * Pruebas del nivel de urgencia y de la condicion Vencida.
 * Requerimientos: RF57, RF58, RF59, RF80, RF90 · HU15, HU21 · RNF44.
 *
 * Patron a replicar en los demas modulos: las pruebas de reglas de negocio
 * viven junto al codigo que prueban, con extension .test.ts.
 *
 * Se fija una fecha de referencia en vez de usar new Date(), para que el
 * resultado no dependa del dia en que se ejecuten las pruebas.
 */

const HOY = new Date('2026-09-15T10:00:00Z');
const EN_DESARROLLO = ESTADOS_ACCION.EN_DESARROLLO;

function fecha(dias: number): Date {
  const d = new Date(HOY);
  d.setDate(d.getDate() + dias);
  return d;
}

describe('calcularUrgencia', () => {
  it('es verde cuando restan mas de 15 dias', () => {
    expect(calcularUrgencia(fecha(16), EN_DESARROLLO, HOY)).toBe(URGENCIA.VERDE);
    expect(calcularUrgencia(fecha(90), EN_DESARROLLO, HOY)).toBe(URGENCIA.VERDE);
  });

  it('es amarillo cuando restan 15 dias o menos y mas de 5', () => {
    expect(calcularUrgencia(fecha(15), EN_DESARROLLO, HOY)).toBe(URGENCIA.AMARILLO);
    expect(calcularUrgencia(fecha(6), EN_DESARROLLO, HOY)).toBe(URGENCIA.AMARILLO);
  });

  it('es rojo cuando restan 5 dias o menos', () => {
    expect(calcularUrgencia(fecha(5), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
    expect(calcularUrgencia(fecha(1), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
    expect(calcularUrgencia(fecha(0), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
  });

  it('sigue en rojo despues de vencer', () => {
    expect(calcularUrgencia(fecha(-1), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
    expect(calcularUrgencia(fecha(-90), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
  });

  it('respeta los limites exactos de cada tramo', () => {
    // Frontera verde / amarillo en 15 dias, amarillo / rojo en 5.
    expect(calcularUrgencia(fecha(16), EN_DESARROLLO, HOY)).toBe(URGENCIA.VERDE);
    expect(calcularUrgencia(fecha(15), EN_DESARROLLO, HOY)).toBe(URGENCIA.AMARILLO);
    expect(calcularUrgencia(fecha(6), EN_DESARROLLO, HOY)).toBe(URGENCIA.AMARILLO);
    expect(calcularUrgencia(fecha(5), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
  });

  it('es verde en estados terminales aunque la fecha este vencida', () => {
    expect(calcularUrgencia(fecha(-30), ESTADOS_ACCION.CUMPLIDA, HOY)).toBe(URGENCIA.VERDE);
    expect(calcularUrgencia(fecha(-30), ESTADOS_ACCION.CANCELADA, HOY)).toBe(URGENCIA.VERDE);
  });

  it('no falla cuando la accion no tiene fecha de termino', () => {
    expect(calcularUrgencia(null, EN_DESARROLLO, HOY)).toBe(URGENCIA.VERDE);
  });

  it('acepta la fecha como texto ISO', () => {
    expect(calcularUrgencia(fecha(-1).toISOString(), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
  });

  it('no falla ante una fecha invalida', () => {
    expect(calcularUrgencia('no-es-una-fecha', EN_DESARROLLO, HOY)).toBe(URGENCIA.VERDE);
  });

  it('la urgencia depende de la fecha, no del estado de flujo', () => {
    // Misma accion En desarrollo, tres urgencias distintas segun su fecha.
    // Esto es lo que separa los dos ejes (RF90).
    expect(calcularUrgencia(fecha(30), EN_DESARROLLO, HOY)).toBe(URGENCIA.VERDE);
    expect(calcularUrgencia(fecha(10), EN_DESARROLLO, HOY)).toBe(URGENCIA.AMARILLO);
    expect(calcularUrgencia(fecha(-3), EN_DESARROLLO, HOY)).toBe(URGENCIA.ROJO);
  });

  it('el mismo dia de vencimiento produce la misma urgencia en cualquier estado no terminal', () => {
    expect(calcularUrgencia(fecha(10), ESTADOS_ACCION.NO_INICIADA, HOY)).toBe(URGENCIA.AMARILLO);
    expect(calcularUrgencia(fecha(10), ESTADOS_ACCION.EN_DESARROLLO, HOY)).toBe(URGENCIA.AMARILLO);
  });
});

describe('estaVencida', () => {
  it('marca vencida una accion no terminal con fecha pasada', () => {
    expect(estaVencida(fecha(-1), ESTADOS_ACCION.NO_INICIADA, HOY)).toBe(true);
    expect(estaVencida(fecha(-1), ESTADOS_ACCION.EN_DESARROLLO, HOY)).toBe(true);
  });

  it('no marca vencida una accion cuyo plazo aun corre', () => {
    expect(estaVencida(fecha(0), EN_DESARROLLO, HOY)).toBe(false);
    expect(estaVencida(fecha(1), EN_DESARROLLO, HOY)).toBe(false);
  });

  it('no marca vencida una accion Cumplida o Cancelada', () => {
    expect(estaVencida(fecha(-30), ESTADOS_ACCION.CUMPLIDA, HOY)).toBe(false);
    expect(estaVencida(fecha(-30), ESTADOS_ACCION.CANCELADA, HOY)).toBe(false);
  });

  it('no marca vencida una accion sin fecha de termino', () => {
    expect(estaVencida(null, EN_DESARROLLO, HOY)).toBe(false);
  });
});

describe('diasRestantes', () => {
  // Se construyen fechas LOCALES (new Date(anio, mes, dia, hora)) en vez de
  // instantes ISO con Z. La funcion compara dias de calendario locales: un
  // instante UTC como "2026-09-16T00:01Z" cae el dia 15 en Chile (UTC-3), y
  // la prueba estaria midiendo la zona horaria en lugar de la logica.
  const hoyLocal = new Date(2026, 8, 15, 10, 0); // 15 de septiembre de 2026

  it('ignora la hora del dia y cuenta dias de calendario', () => {
    expect(diasRestantes(new Date(2026, 8, 15, 23, 59), hoyLocal)).toBe(0);
    expect(diasRestantes(new Date(2026, 8, 16, 0, 1), hoyLocal)).toBe(1);
    expect(diasRestantes(new Date(2026, 8, 14, 23, 59), hoyLocal)).toBe(-1);
  });

  it('cruza correctamente el cambio de mes', () => {
    expect(diasRestantes(new Date(2026, 9, 1), new Date(2026, 8, 30))).toBe(1);
  });
});

describe('etiquetaUrgencia', () => {
  it('entrega una etiqueta de texto para cada color', () => {
    // RNF13: el nivel de urgencia no puede distinguirse solo por color.
    expect(etiquetaUrgencia(URGENCIA.VERDE)).toBe('A tiempo');
    expect(etiquetaUrgencia(URGENCIA.AMARILLO)).toBe('Por vencer');
    expect(etiquetaUrgencia(URGENCIA.ROJO)).toBe('Requiere atención');
  });
});
