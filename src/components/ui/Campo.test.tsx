// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Campo from './Campo';

afterEach(() => {
  cleanup();
});

describe('Componente Campo', () => {
  it('muestra el mensaje de error y marca el input como aria-invalid', () => {
    render(<Campo label="Correo" error="Correo inválido" />);
    const input = screen.getByRole('textbox');
    const error = screen.getByRole('alert');
    
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(error.textContent).toBe('Correo inválido');
    expect(input.className).toContain('border-urgencia-rojo');
  });

  it('muestra texto de ayuda cuando no hay error', () => {
    render(<Campo label="Clave" ayuda="Mínimo 8 caracteres" />);
    expect(screen.getByText('Mínimo 8 caracteres')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});