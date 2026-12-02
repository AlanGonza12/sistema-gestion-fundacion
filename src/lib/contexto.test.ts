import { describe, expect, it } from 'vitest';
import { BUSQUEDA_MAX_CARACTERES, conContexto, leerContexto } from './contexto';

const PROGRAMA = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const OTRO_PROGRAMA = '0b7d9e2a-4c1f-4e8b-a3d2-5f6e7a8b9c0d';

describe('leerContexto', () => {
  it('lee programa y busqueda validos', () => {
    const params = new URLSearchParams({ programa: PROGRAMA, q: 'Maipú' });
    expect(leerContexto(params)).toEqual({ programa: PROGRAMA, q: 'Maipú' });
  });

  it('descarta un programa que no es uuid en vez de fallar', () => {
    const params = new URLSearchParams({ programa: 'formalizacion', q: 'maipu' });
    expect(leerContexto(params)).toEqual({ q: 'maipu' });
  });

  it('ignora el antiguo parametro de pais: el pais vive en la sesion', () => {
    expect(leerContexto(new URLSearchParams({ pais: PROGRAMA }))).toEqual({});
  });

  it('trata una busqueda vacia o de solo espacios como ausente', () => {
    expect(leerContexto(new URLSearchParams({ q: '   ' }))).toEqual({});
  });

  it('descarta una busqueda mas larga que el limite', () => {
    const q = 'a'.repeat(BUSQUEDA_MAX_CARACTERES + 1);
    expect(leerContexto(new URLSearchParams({ q }))).toEqual({});
  });
});

describe('conContexto (RNF27)', () => {
  it('propaga el programa a un enlace sin parametros', () => {
    expect(conContexto('/app/planes', { programa: PROGRAMA })).toBe(
      `/app/planes?programa=${PROGRAMA}`
    );
  });

  it('no propaga la busqueda por nombre', () => {
    expect(conContexto('/app/planes', { programa: PROGRAMA, q: 'maipu' })).toBe(
      `/app/planes?programa=${PROGRAMA}`
    );
  });

  it('no pisa un programa que el enlace ya trae', () => {
    expect(conContexto(`/app/planes?programa=${OTRO_PROGRAMA}`, { programa: PROGRAMA })).toBe(
      `/app/planes?programa=${OTRO_PROGRAMA}`
    );
  });

  it('conserva los demas parametros y el ancla del enlace', () => {
    expect(conContexto('/app/planes?organizacion=x#avance', { programa: PROGRAMA })).toBe(
      `/app/planes?organizacion=x&programa=${PROGRAMA}#avance`
    );
  });

  it('deja el enlace intacto con un contexto vacio', () => {
    expect(conContexto('/app', {})).toBe('/app');
  });
});
