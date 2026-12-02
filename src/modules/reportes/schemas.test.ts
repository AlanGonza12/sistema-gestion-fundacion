import { describe, expect, it } from 'vitest';
import { filtrosReporteSchema } from './schemas';

describe('S4-T06: Esquema Zod de filtros para reportes (RF61)', () => {
  it('acepta un rango de fechas válido con fechas en formato YYYY-MM-DD', () => {
    const input = {
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-12-31',
    };
    const resultado = filtrosReporteSchema.safeParse(input);
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.fechaInicio).toBe('2026-01-01');
      expect(resultado.data.fechaTermino).toBe('2026-12-31');
    }
  });

  it('acepta fechas iguales (mismo día de inicio y término)', () => {
    const input = {
      fechaInicio: '2026-05-15',
      fechaTermino: '2026-05-15',
    };
    const resultado = filtrosReporteSchema.safeParse(input);
    expect(resultado.success).toBe(true);
  });

  it('rechaza rangos incoherentes donde fechaTermino es anterior a fechaInicio', () => {
    const input = {
      fechaInicio: '2026-06-01',
      fechaTermino: '2026-05-31',
    };
    const resultado = filtrosReporteSchema.safeParse(input);
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const errorTermino = resultado.error.issues.find((issue) =>
        issue.path.includes('fechaTermino')
      );
      expect(errorTermino).toBeDefined();
      expect(errorTermino?.message).toContain(
        'La fecha de término no puede ser anterior a la fecha de inicio'
      );
    }
  });

  it('rechaza formatos de fecha que no sigan YYYY-MM-DD', () => {
    const formatosInvalidos = ['01-01-2026', '2026/01/01', '2026-1-1', 'ayer', ''];
    for (const formato of formatosInvalidos) {
      const resultado = filtrosReporteSchema.safeParse({
        fechaInicio: formato,
        fechaTermino: '2026-12-31',
      });
      expect(resultado.success).toBe(false);
    }
  });

  it('rechaza días de calendario inexistentes como 2026-02-30', () => {
    const resultado = filtrosReporteSchema.safeParse({
      fechaInicio: '2026-02-30',
      fechaTermino: '2026-03-01',
    });
    expect(resultado.success).toBe(false);
  });

  it('acepta UUIDs válidos para país, organización y programa', () => {
    const input = {
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-06-30',
      paisId: '00000000-0000-4000-8000-0000000000c1',
      organizacionId: '30000000-0000-4000-8000-000000000001',
      programaId: '40000000-0000-4000-8000-000000000001',
      indicadoresIds: ['acciones_ejecutadas', 'numero_beneficiarios'],
    };
    const resultado = filtrosReporteSchema.safeParse(input);
    expect(resultado.success).toBe(true);
  });

  it('rechaza UUIDs malformados en los filtros opcionales', () => {
    const input = {
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-06-30',
      paisId: 'pais-no-uuid',
    };
    const resultado = filtrosReporteSchema.safeParse(input);
    expect(resultado.success).toBe(false);
  });

  it('permite valores null o undefined en los filtros opcionales', () => {
    const input = {
      fechaInicio: '2026-01-01',
      fechaTermino: '2026-06-30',
      paisId: null,
      organizacionId: null,
      programaId: undefined,
    };
    const resultado = filtrosReporteSchema.safeParse(input);
    expect(resultado.success).toBe(true);
  });

  it.each(['', 'indicador_arbitrario', '50000000-0000-4000-8000-000000000001'])('rechaza IDs ajenos al catálogo cerrado: %s', (id) => {
    const resultado = filtrosReporteSchema.safeParse({
      fechaInicio: '2026-01-01', fechaTermino: '2026-12-31', indicadoresIds: [id],
    });
    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(resultado.error.issues[0].path).toEqual(['indicadoresIds', 0]);
  });

  it('acepta todos sin selección y hasta 100 claves de catálogo; rechaza 101', () => {
    const filtros = { fechaInicio: '2026-01-01', fechaTermino: '2026-12-31' };
    const ids = Array.from({ length: 101 }, () => 'numero_beneficiarios');
    expect(filtrosReporteSchema.safeParse({ ...filtros, indicadoresIds: [] }).success).toBe(true);
    expect(filtrosReporteSchema.safeParse({ ...filtros, indicadoresIds: ids.slice(0, 100) }).success).toBe(true);
    expect(filtrosReporteSchema.safeParse({ ...filtros, indicadoresIds: ids }).success).toBe(false);
  });
});
