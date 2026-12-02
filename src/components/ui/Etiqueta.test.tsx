// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Etiqueta from './Etiqueta';

afterEach(() => {
  cleanup();
});

describe('Componente Etiqueta', () => {
  it('renderiza el texto y aplica la variante por defecto (neutro)', () => {
    render(<Etiqueta texto="Histórica" />);
    const etiqueta = screen.getByText('Histórica');
    expect(etiqueta.className).toContain('bg-fondo');
  });

  it('aplica los estilos correctos para la variante roja', () => {
    render(<Etiqueta texto="Vencido" variante="rojo" />);
    const etiqueta = screen.getByText('Vencido');
    expect(etiqueta.className).toContain('text-urgencia-rojo');
  });
});