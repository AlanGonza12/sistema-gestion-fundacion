// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Boton from './Boton';

afterEach(() => {
  cleanup();
});

describe('Componente Boton', () => {
  it('muestra estado de carga, texto alternativo y se deshabilita', () => {
    render(<Boton cargando={true}>Guardar</Boton>);
    const boton = screen.getByRole('button');
    
    expect(boton.textContent).toBe('Cargando…');
    expect(boton.hasAttribute('disabled')).toBe(true);
    expect(boton.getAttribute('aria-busy')).toBe('true');
  });

  it('aplica la clase de la variante peligro correctamente', () => {
    render(<Boton variante="peligro">Eliminar</Boton>);
    const boton = screen.getByRole('button');
    expect(boton.className).toContain('text-urgencia-rojo');
  });
});