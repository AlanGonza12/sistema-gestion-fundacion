// @vitest-environment jsdom
/**
 * Pruebas de renderizado de FormAltaCoordinador (RF03).
 * Verifica accesibilidad y comportamiento inicial del formulario;
 * no llama a actions reales.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import FormAltaCoordinador from './FormAltaCoordinador';

vi.mock('astro:actions', () => ({
  actions: {
    usuarios: { crear: vi.fn().mockResolvedValue({ error: null }) },
  },
}));

afterEach(() => cleanup());

const PAISES = [
  { id: '00000000-0000-0000-0000-000000000001', nombre: 'Chile' },
  { id: '00000000-0000-0000-0000-000000000002', nombre: 'Argentina' },
];

describe('FormAltaCoordinador (RF03)', () => {
  it('muestra el encabezado "Alta de Coordinador"', () => {
    render(<FormAltaCoordinador paises={PAISES} />);
    expect(screen.getByRole('heading', { name: /alta de coordinador/i })).toBeTruthy();
  });

  it('lista los países disponibles en el selector', () => {
    render(<FormAltaCoordinador paises={PAISES} />);
    expect(screen.getByRole('option', { name: 'Chile' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Argentina' })).toBeTruthy();
  });

  it('el botón está habilitado cuando hay países disponibles', () => {
    render(<FormAltaCoordinador paises={PAISES} />);
    const boton = screen.getByRole('button', { name: /crear cuenta/i }) as HTMLButtonElement;
    expect(boton.disabled).toBe(false);
  });

  it('muestra advertencia y deshabilita el botón cuando no hay países', () => {
    render(<FormAltaCoordinador paises={[]} />);
    const boton = screen.getByRole('button', { name: /crear cuenta/i }) as HTMLButtonElement;
    expect(boton.disabled).toBe(true);
    expect(screen.getByText(/registre al menos un pa[íi]s/i)).toBeTruthy();
  });

  it('el campo contraseña usa type="password" (RNF2)', () => {
    render(<FormAltaCoordinador paises={PAISES} />);
    const inputs = document.querySelectorAll('input[type="password"]');
    expect(inputs.length).toBeGreaterThan(0);
  });
});
