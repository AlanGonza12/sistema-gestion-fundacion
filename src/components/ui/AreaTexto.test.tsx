// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import AreaTexto from './AreaTexto';

afterEach(() => {
  cleanup();
});

describe('Componente AreaTexto', () => {
  it('actualiza el contador de caracteres al escribir', () => {
    render(<AreaTexto label="Comentarios" maxLength={100} />);
    const textarea = screen.getByRole('textbox');
    
    expect(screen.getByText('0/100')).toBeDefined();
    
    fireEvent.change(textarea, { target: { value: 'Hola' } });
    expect(screen.getByText('4/100')).toBeDefined();
  });
});