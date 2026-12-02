// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import SelectorLineaAccion from './SelectorLineaAccion';

afterEach(() => cleanup());

const LINEAS = [
  { id: 'l1', nombre: 'Inicio de actividades', archivada: false },
  { id: 'l2', nombre: 'Domicilio comercial', archivada: true },
];

describe('SelectorLineaAccion (RF103)', () => {
  it('es opcional: parte en «Sin línea de acción» y su etiqueta está asociada', () => {
    render(<SelectorLineaAccion lineas={LINEAS} />);
    const selector = screen.getByLabelText('Línea de acción') as HTMLSelectElement;
    expect(selector.value).toBe('');
    expect(screen.getByRole('option', { name: 'Sin línea de acción' })).toBeDefined();
  });

  it('no ofrece una línea archivada para una asignación nueva', () => {
    render(<SelectorLineaAccion lineas={LINEAS} />);
    expect(screen.queryByRole('option', { name: /Domicilio comercial/ })).toBeNull();
  });

  it('conserva la línea archivada que la Acción ya tiene, marcada como histórica', () => {
    render(<SelectorLineaAccion lineas={LINEAS} actual="l2" />);
    const selector = screen.getByLabelText('Línea de acción') as HTMLSelectElement;
    expect(selector.value).toBe('l2');
    expect(screen.getByRole('option', { name: 'Domicilio comercial (histórica)' })).toBeDefined();
  });
});
