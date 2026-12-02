// @vitest-environment jsdom
/**
 * Pruebas de renderizado de FormAltaPais (RF04).
 * Solo se verifica la estructura y etiquetas accesibles del formulario;
 * no se envía a la red ni se llama a actions reales.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import FormAltaPais from './FormAltaPais';

// Las actions de Astro no existen en el entorno de Node: las neutralizamos.
vi.mock('astro:actions', () => ({
  actions: {
    paises: { crear: vi.fn().mockResolvedValue({ error: null }) },
  },
}));

afterEach(() => cleanup());

describe('FormAltaPais (RF04)', () => {
  it('muestra el encabezado "Alta de país"', () => {
    render(<FormAltaPais />);
    expect(screen.getByRole('heading', { name: /alta de pa[íi]s/i })).toBeTruthy();
  });

  it('contiene los cuatro campos requeridos por RF04', () => {
    render(<FormAltaPais />);
    expect(screen.getByPlaceholderText(/Ej: Paraguay/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Ej: PY/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/\+595/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/America\/Asuncion/i)).toBeTruthy();
  });

  it('el botón de envío dice "Registrar país" en estado inicial', () => {
    render(<FormAltaPais />);
    expect(screen.getByRole('button', { name: /registrar pa[íi]s/i })).toBeTruthy();
  });

  it('el botón no está deshabilitado en estado inicial', () => {
    render(<FormAltaPais />);
    const boton = screen.getByRole('button', { name: /registrar pa[íi]s/i }) as HTMLButtonElement;
    expect(boton.disabled).toBe(false);
  });
});
