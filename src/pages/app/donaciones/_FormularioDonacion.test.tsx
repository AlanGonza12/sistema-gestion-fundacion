// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { donacionSchema } from '@/modules/donaciones/schemas';

const mocks = vi.hoisted(() => ({ crear: vi.fn(), actualizar: vi.fn() }));
vi.mock('./_clienteActions', () => ({ actions: { donaciones: mocks }, isInputError: () => false }));
import FormularioDonacion from './_FormularioDonacion';

const id = '86000000-0000-4000-8000-000000000001';
const valores = donacionSchema.parse({ organizacionId: id, fecha: '2026-10-09', donante: 'Donante ficticio', tipoDonante: 'Empresa', origen: 'Campaña', tipo: 'producto', descripcion: 'Cajas', estado: 'comprometida', cantidad: 2, unidad: 'cajas' });
const props = { organizaciones: [{ id, nombre: 'Receptora' }], programas: [{ id, nombre: 'Programa global' }], fechaInicial: '2026-10-09' };
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('formulario de Donaciones', () => {
  it('asocia etiquetas, mantiene Programa opcional y no envía campos inválidos', async () => {
    render(<FormularioDonacion {...props} />);
    expect(screen.getByLabelText('Programa relacionado (opcional)')).toBeDefined();
    const donante = screen.getByLabelText(/Donante/);
    fireEvent.submit(donante.closest('form')!);
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(donante.getAttribute('aria-invalid')).toBe('true');
    expect(mocks.crear).not.toHaveBeenCalled();
  });
  it('mantiene datos tras una caída de conexión y permite volver a guardar', async () => {
    mocks.actualizar.mockRejectedValue(new Error('sin conexión'));
    render(<FormularioDonacion {...props} existente={{ id, version: 3, valores }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Tus datos siguen'));
    expect((screen.getByLabelText(/Donante/) as HTMLInputElement).value).toBe('Donante ficticio');
    expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(false);
    expect(mocks.actualizar).toHaveBeenCalledWith(expect.objectContaining({ id, version: 3, organizacionId: id }));
  });
  it('un conflicto bloquea reintentos y ofrece recargar sin sobrescribir', async () => {
    mocks.actualizar.mockResolvedValue({ error: { code: 'CONFLICT', message: 'Otra persona guardó cambios.' } });
    render(<FormularioDonacion {...props} existente={{ id, version: 3, valores }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Recargar página' })).toBeDefined());
    expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText(/Donante/) as HTMLInputElement).value).toBe('Donante ficticio');
    expect(mocks.actualizar).toHaveBeenCalledTimes(1);
  });
});
