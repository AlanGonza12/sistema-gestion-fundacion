import { describe, it, expect } from 'vitest';
import {
  ETIQUETA_TIPO_ORGANIZACION,
  ETIQUETA_TITULAR,
  ETIQUETA_TIPO_TELEFONO,
  opcionesDe,
} from './presentacion';

describe('organizaciones/presentacion (RF22, RF24)', () => {
  it('contiene etiquetas descriptivas para los tipos de organización', () => {
    expect(ETIQUETA_TIPO_ORGANIZACION['comedor_solidario_merendero']).toBe('Comedor solidario o merendero');
  });

  it('contiene etiquetas para los titulares de contacto', () => {
    expect(ETIQUETA_TITULAR['persona_responsable']).toBe('Persona responsable');
  });

  it('contiene etiquetas para tipo de teléfono', () => {
    expect(ETIQUETA_TIPO_TELEFONO['movil']).toBe('Móvil');
  });

  it('opcionesDe transforma el mapa en lista de valor y etiqueta para selectores', () => {
    const opciones = opcionesDe({ a: 'Opción A', b: 'Opción B' });
    expect(opciones).toEqual([
      { valor: 'a', etiqueta: 'Opción A' },
      { valor: 'b', etiqueta: 'Opción B' },
    ]);
  });
});
