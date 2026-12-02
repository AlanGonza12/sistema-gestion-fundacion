// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ asociarRespaldo: vi.fn() }));
vi.mock('./_clienteActions', () => ({ actions: { donaciones: mocks } }));
import FormularioRespaldo from './_FormularioRespaldo';

const id = '86000000-0000-4000-8000-000000000001';
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe('asociación de archivo privado en el detalle', () => {
  it('una carga rechazada muestra el error y habilita recuperación sin modificar la Donación', async () => {
    mocks.asociarRespaldo.mockResolvedValue({ error: { message: 'La carga no está completa.' } });
    render(<FormularioRespaldo donacionId={id} evidencias={[{ id, nombre_archivo: 'comprobante.pdf' }]} />);
    fireEvent.change(screen.getByLabelText(/Archivo privado/), { target: { value: id } });
    fireEvent.change(screen.getByLabelText(/Tipo de respaldo/), { target: { value: 'comprobante' } });
    fireEvent.click(screen.getByRole('button', { name: 'Asociar respaldo' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('no está completa'));
    expect((screen.getByRole('button', { name: 'Asociar respaldo' }) as HTMLButtonElement).disabled).toBe(false);
    expect(mocks.asociarRespaldo).toHaveBeenCalledWith({ donacionId: id, evidenciaId: id, tipoRespaldo: 'comprobante' });
  });
  it('un fallo de conexión mantiene seleccionados archivo y tipo', async () => {
    mocks.asociarRespaldo.mockRejectedValue(new Error('red'));
    render(<FormularioRespaldo donacionId={id} evidencias={[{ id, nombre_archivo: 'comprobante.pdf' }]} />);
    const archivo = screen.getByLabelText(/Archivo privado/) as HTMLSelectElement;
    const tipo = screen.getByLabelText(/Tipo de respaldo/) as HTMLSelectElement;
    fireEvent.change(archivo, { target: { value: id } });
    fireEvent.change(tipo, { target: { value: 'certificado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Asociar respaldo' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('conserva sus datos y estado'));
    expect(archivo.value).toBe(id);
    expect(tipo.value).toBe('certificado');
  });
});
