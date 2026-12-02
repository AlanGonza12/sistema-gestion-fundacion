// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Aviso from './Aviso';

afterEach(() => {
  cleanup();
});

describe('Componente Aviso', () => {
  it('muestra el mensaje y el título correctamente', () => {
    render(<Aviso titulo="Atención" mensaje="Operación exitosa" tipo="exito" />);
    expect(screen.getByText('Atención')).toBeDefined();
    expect(screen.getByText('Operación exitosa')).toBeDefined();
  });

  it('solo el error interrumpe al lector de pantalla', () => {
    render(<Aviso mensaje="Guardado" tipo="exito" />);
    expect(screen.getByRole('status')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
    cleanup();

    render(<Aviso mensaje="No se pudo guardar" tipo="error" />);
    expect(screen.getByRole('alert')).toBeDefined();
  });
});