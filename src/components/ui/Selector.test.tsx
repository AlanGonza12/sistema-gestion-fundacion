// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Selector from './Selector';

afterEach(() => {
  cleanup();
});

describe('Componente Selector', () => {
  it('muestra el placeholder y está deshabilitado por defecto si no hay valor', () => {
    const opciones = [{ valor: '1', etiqueta: 'Uno' }];
    render(<Selector label="Prueba" opciones={opciones} />);
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    
    expect(select.value).toBe('');
    const placeholder = screen.getByRole('option', { name: 'Seleccione una opción' }) as HTMLOptionElement;
    expect(placeholder.disabled).toBe(true);
  });

  it('acepta un valor controlado sin mezclarlo con defaultValue', () => {
    const opciones = [{ valor: '1', etiqueta: 'Uno' }, { valor: '2', etiqueta: 'Dos' }];
    render(<Selector label="Prueba" opciones={opciones} value="2" onChange={() => {}} />);
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('2');
  });

  it('con un id propio la etiqueta sigue asociada', () => {
    render(<Selector label="País" id="pais" opciones={[{ valor: 'cl', etiqueta: 'Chile' }]} />);
    expect(screen.getByLabelText('País')).toBeDefined();
  });

  it('se deshabilita y avisa cuando no hay opciones', () => {
    render(<Selector label="Vacío" opciones={[]} />);
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    
    expect(select.disabled).toBe(true);
    expect(screen.getByRole('option', { name: 'No hay opciones disponibles' })).toBeDefined();
  });
});