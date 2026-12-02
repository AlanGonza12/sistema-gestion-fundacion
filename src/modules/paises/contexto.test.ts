import { describe, expect, it } from 'vitest';
import {
  combinarPaises,
  etiquetaAcceso,
  seleccionarPaisActivo,
  type PaisConsultable,
} from './contexto';

const activos = [
  { id: 'ar', codigo: 'AR', nombre: 'Argentina', zona_horaria: 'America/Argentina/Buenos_Aires' },
  { id: 'cl', codigo: 'CL', nombre: 'Chile', zona_horaria: 'America/Santiago' },
  { id: 'uy', codigo: 'UY', nombre: 'Uruguay', zona_horaria: 'America/Montevideo' },
];

describe('combinarPaises (RF18, HU08)', () => {
  it('ofrece los tres paises a un Coordinador aunque solo escriba en uno', () => {
    const paises = combinarPaises(activos, [{ id: 'cl', es_principal: true }]);
    expect(paises.map((p) => p.codigo)).toEqual(['CL', 'AR', 'UY']);
  });

  it('marca la escritura solo en el pais principal y en la cobertura vigente', () => {
    const paises = combinarPaises(activos, [
      { id: 'cl', es_principal: true },
      { id: 'uy', es_principal: false },
    ]);
    const escritura = Object.fromEntries(paises.map((p) => [p.codigo, p.puedeEscribir]));
    expect(escritura).toEqual({ CL: true, AR: false, UY: true });
  });

  it('pone primero el pais principal y ordena el resto por nombre', () => {
    const paises = combinarPaises(activos, [{ id: 'uy', es_principal: true }]);
    expect(paises.map((p) => p.codigo)).toEqual(['UY', 'AR', 'CL']);
  });

  it('un pais operable que ya no esta activo no aparece', () => {
    const paises = combinarPaises(activos.slice(0, 2), [{ id: 'uy', es_principal: false }]);
    expect(paises.map((p) => p.codigo)).not.toContain('UY');
  });
});

describe('seleccionarPaisActivo', () => {
  const paises = [{ id: 'cl' }, { id: 'ar' }];

  it('un Coordinador puede dejar elegido un pais de solo consulta', () => {
    expect(seleccionarPaisActivo(paises, 'ar', 'cl')).toBe('ar');
  });

  it('vuelve al pais principal si el elegido ya no esta disponible', () => {
    expect(seleccionarPaisActivo(paises, 'uy', 'cl')).toBe('cl');
  });

  it('usa el primer pais para un Administrador sin pais principal', () => {
    expect(seleccionarPaisActivo(paises, undefined, null)).toBe('cl');
  });

  it('no inventa un contexto cuando no hay paises', () => {
    expect(seleccionarPaisActivo([], 'ar', 'cl')).toBeNull();
  });
});

describe('etiquetaAcceso', () => {
  const base: PaisConsultable = {
    id: 'x', codigo: 'X', nombre: 'X', zonaHoraria: 'UTC', esPrincipal: false, puedeEscribir: false,
  };

  it('distingue pais principal, cobertura y solo consulta (HU04)', () => {
    expect(etiquetaAcceso({ ...base, esPrincipal: true, puedeEscribir: true }, false)).toBe('tu país');
    expect(etiquetaAcceso({ ...base, puedeEscribir: true }, false)).toBe('cobertura temporal');
    expect(etiquetaAcceso(base, false)).toBe('solo consulta');
  });

  it('el Administrador escribe en todos y no necesita marca', () => {
    expect(etiquetaAcceso({ ...base, puedeEscribir: true }, true)).toBeNull();
  });
});
