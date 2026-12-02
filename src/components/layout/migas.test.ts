import { describe, expect, it } from 'vitest';
import { presentarMigas } from './migas';

const PROGRAMA = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

describe('presentarMigas (RF19)', () => {
  const migas = [
    { etiqueta: 'Organizaciones', href: '/app/organizaciones' },
    { etiqueta: 'Comedor Los Aromos', href: '/app/organizaciones/1' },
    { etiqueta: 'Plan de formalización', href: '/app/planes/9' },
  ];

  it('antepone el pais como raiz de la jerarquia', () => {
    const resultado = presentarMigas(migas, {}, { nombre: 'Chile' });
    expect(resultado.map((m) => m.etiqueta)).toEqual([
      'Chile',
      'Organizaciones',
      'Comedor Los Aromos',
      'Plan de formalización',
    ]);
    expect(resultado[0]?.href).toBe('/app');
  });

  it('sin pais conocido presenta solo las migas de la pagina', () => {
    expect(presentarMigas(migas, {}).map((m) => m.etiqueta)).toEqual([
      'Organizaciones',
      'Comedor Los Aromos',
      'Plan de formalización',
    ]);
  });

  it('marca el ultimo nivel como actual y sin enlace', () => {
    expect(presentarMigas(migas, {}, { nombre: 'Chile' }).at(-1)).toMatchObject({
      etiqueta: 'Plan de formalización',
      href: null,
      actual: true,
    });
  });

  it('los niveles superiores conservan el programa filtrado y no la busqueda (RNF27)', () => {
    const resultado = presentarMigas(migas, { programa: PROGRAMA, q: 'aromos' });
    expect(resultado[1]?.href).toBe(`/app/organizaciones/1?programa=${PROGRAMA}`);
  });

  it('un nivel superior sin href se muestra como texto', () => {
    const resultado = presentarMigas([{ etiqueta: 'Planes' }, { etiqueta: 'Nuevo Plan' }], {});
    expect(resultado[0]).toMatchObject({ href: null, actual: false });
  });

  it('en movil colapsa todo salvo los dos ultimos niveles (RNF10)', () => {
    const colapsadas = presentarMigas(migas, {}, { nombre: 'Chile' }).map((m) => m.colapsada);
    expect(colapsadas).toEqual([true, true, false, false]);
  });

  it('con dos niveles no colapsa nada', () => {
    const resultado = presentarMigas([{ etiqueta: 'Planes' }], {}, { nombre: 'Chile' });
    expect(resultado.some((m) => m.colapsada)).toBe(false);
  });

  it('sin migas no presenta nada, ni siquiera el pais', () => {
    expect(presentarMigas([], {}, { nombre: 'Chile' })).toEqual([]);
  });
});
