import { describe, expect, it } from 'vitest';
import { colorInstitucionalRgb, PLANTILLA_INSTITUCIONAL as plantilla } from './plantilla-institucional';

describe('contrato visual institucional S5-T12', () => {
  it('comparte los colores de marca y un recurso local público', () => {
    expect(plantilla.colores).toMatchObject({ primario: '#4c4688', oscuro: '#251c42', acento: '#199d6b' });
    expect(plantilla.logo.src).toBe('/brand/logo-reportes.png');
    expect(colorInstitucionalRgb(plantilla.colores.primario)).toEqual([76 / 255, 70 / 255, 136 / 255]);
    expect(() => colorInstitucionalRgb('red')).toThrow();
  });
  it('usa Lato y congela todos los tokens compartidos', () => {
    expect(plantilla.tipografia.familia).toBe('Lato');
    expect(Object.isFrozen(plantilla)).toBe(true);
    for (const valor of Object.values(plantilla)) {
      if (typeof valor === 'object') expect(Object.isFrozen(valor)).toBe(true);
    }
  });
});
