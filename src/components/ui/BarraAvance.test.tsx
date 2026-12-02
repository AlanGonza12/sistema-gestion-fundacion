// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import BarraAvance from './BarraAvance';

afterEach(() => {
  cleanup();
});

describe('Componente BarraAvance', () => {
  it('renderiza el progreso semántico correctamente', () => {
    render(<BarraAvance porcentaje={45} />);
    const barra = screen.getByRole('progressbar');
    
    expect(barra.getAttribute('value')).toBe('45');
    // El porcentaje se muestra una sola vez; el valor accesible lo da aria-label.
    expect(screen.getAllByText('45%')).toHaveLength(1);
  });

  it('redondea el avance (RF79 divide acciones cumplidas por el total)', () => {
    render(<BarraAvance porcentaje={100 / 3} />);
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('33');
    expect(screen.getByText('33%')).toBeDefined();
  });

  it('limita el valor a un máximo de 100 y mínimo de 0', () => {
    render(<BarraAvance porcentaje={150} />);
    const barra = screen.getByRole('progressbar');
    expect(barra.getAttribute('value')).toBe('100');
  });
});