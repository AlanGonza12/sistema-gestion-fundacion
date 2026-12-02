// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import EstadoVacio from './EstadoVacio';

afterEach(() => {
  cleanup();
});

describe('Componente EstadoVacio', () => {
  it('renderiza el mensaje correctamente', () => {
    render(<EstadoVacio mensaje="No hay datos registrados" />);
    expect(screen.getByText('No hay datos registrados')).toBeDefined();
  });

  it('renderiza la acción si es proporcionada', () => {
    render(<EstadoVacio mensaje="Vacio" accion={<button>Crear</button>} />);
    expect(screen.getByRole('button', { name: 'Crear' })).toBeDefined();
  });
});