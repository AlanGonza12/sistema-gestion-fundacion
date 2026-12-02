import { describe, expect, it } from 'vitest';
import { resumirIndicadores } from './resumen';

const CATALOGO = [
  { id: 'numero_beneficiarios', nombre: 'Número de beneficiarios', unidad: 'personas' },
  { id: 'numero_raciones', nombre: 'Número de raciones', unidad: 'raciones' },
];

describe('resumirIndicadores (RF49-RF51)', () => {
  it('suma metas y resultados del mismo indicador, que comparten unidad', () => {
    const [beneficiarios] = resumirIndicadores(CATALOGO, [
      { indicador_id: 'numero_beneficiarios', meta: 40, resultado: 30 },
      { indicador_id: 'numero_beneficiarios', meta: 60, resultado: 50 },
    ]);
    expect(beneficiarios).toMatchObject({ acciones: 2, meta: 100, resultado: 80, porcentaje: 80, unidad: 'personas' });
  });

  it('un resultado pendiente no se cuenta como cero logrado: se informa aparte', () => {
    const [beneficiarios] = resumirIndicadores(CATALOGO, [
      { indicador_id: 'numero_beneficiarios', meta: 40, resultado: null },
      { indicador_id: 'numero_beneficiarios', meta: 10, resultado: 10 },
    ]);
    expect(beneficiarios).toMatchObject({ meta: 50, resultado: 10, sinResultado: 1 });
  });

  it('muestra todo el catalogo, tambien los indicadores sin metas', () => {
    const resumen = resumirIndicadores(CATALOGO, []);
    expect(resumen.map((r) => r.id)).toEqual(['numero_beneficiarios', 'numero_raciones']);
    expect(resumen[1]).toMatchObject({ acciones: 0, meta: 0, porcentaje: null });
  });

  it('el porcentaje no supera 100 cuando el resultado excede la meta', () => {
    const [beneficiarios] = resumirIndicadores(CATALOGO, [{ indicador_id: 'numero_beneficiarios', meta: 10, resultado: 25 }]);
    expect(beneficiarios.porcentaje).toBe(100);
  });
});
