import { describe, it, expect } from 'vitest';
import { seguimiento, fechaTexto, periodo, estados } from './presentacion';

describe('components/acciones/presentacion', () => {
  it('estados contiene las variantes esperadas por estado de accion', () => {
    expect(estados.no_iniciada.texto).toBe('No iniciada');
    expect(estados.cumplida.variante).toBe('verde');
  });

  it('seguimiento devuelve null para acciones cumplidas o canceladas', () => {
    expect(seguimiento({ estado: 'cumplida' } as any)).toBeNull();
    expect(seguimiento({ estado: 'cancelada' } as any)).toBeNull();
  });

  it('seguimiento identifica acciones vencidas o por vencer', () => {
    expect(seguimiento({ estado: 'en_progreso', vencida: true } as any)).toEqual({
      texto: 'Vencida',
      variante: 'rojo',
    });
    expect(seguimiento({ estado: 'en_progreso', vencida: false, urgencia: 'rojo' } as any)).toEqual({
      texto: 'Vence pronto',
      variante: 'rojo',
    });
    expect(seguimiento({ estado: 'en_progreso', vencida: false, urgencia: 'amarillo' } as any)).toEqual({
      texto: 'Próxima a vencer',
      corto: 'Por vencer',
      variante: 'amarillo',
    });
    expect(seguimiento({ estado: 'en_progreso', vencida: false, urgencia: 'verde' } as any)).toEqual({
      texto: 'A tiempo',
      variante: 'verde',
    });
  });

  it('fechaTexto formatea fecha UTC correctamente y devuelve raya en null', () => {
    expect(fechaTexto(null)).toBe('—');
    expect(fechaTexto('2026-11-15')).toContain('2026');
  });

  it('periodo formatea rangos de fechas adecuadamente', () => {
    expect(periodo('2026-11-15', '2026-11-15')).toContain('2026');
    expect(periodo('2026-11-01', '2026-11-15')).toContain('1–');
    expect(periodo('2026-10-01', '2026-11-15')).toContain(' a ');
  });
});
