import { describe, expect, it } from 'vitest';
import { asociarIndicadorSchema, actualizarResultadoIndicadorSchema } from './schemas';

const base = {
  accionId: '10000000-0000-4000-8000-000000000001',
  indicadorId: 'numero_beneficiarios',
};

describe('Indicadores (RF49-RF51, RF85, RNF28)', () => {
  it('exige una meta no negativa al asociar', () => {
    expect(asociarIndicadorSchema.safeParse({ ...base, meta: '10' }).success).toBe(true);
    expect(asociarIndicadorSchema.safeParse({ ...base, meta: -1 }).success).toBe(false);
    expect(asociarIndicadorSchema.safeParse({ ...base, meta: 'invalido' }).success).toBe(false);
  });

  it('permite registrar el resultado después y limpiar un resultado anterior', () => {
    expect(actualizarResultadoIndicadorSchema.parse({ ...base, resultado: '12' }).resultado).toBe(12);
    expect(actualizarResultadoIndicadorSchema.parse({ ...base, resultado: '' }).resultado).toBeNull();
  });

  it('rechaza indicadores fuera del catálogo cerrado', () => {
    expect(asociarIndicadorSchema.safeParse({ ...base, indicadorId: 'indicador_inventado', meta: 1 }).success).toBe(false);
  });
});

