// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, it, expect } from 'vitest';
import ListadoSeguimiento, { type AccionSeguimiento } from './ListadoSeguimiento';
afterEach(cleanup);

const mockProxima: AccionSeguimiento = {
  id: 'acc-1',
  nombre: 'Capacitación en terreno',
  fechaVencimiento: '2026-10-25',
  estado: 'en_desarrollo',
  nivelUrgencia: 'amarillo',
  organizacionId: 'org-1',
  organizacionNombre: 'Organización Sol',
  programaId: 'prog-1',
  programaNombre: 'Programa Educación',
  planId: 'plan-1',
  planNombre: 'Plan Anual 2026',
};

const mockVencida: AccionSeguimiento = {
  id: 'acc-2',
  nombre: 'Entrega de informe',
  fechaVencimiento: '2026-10-10',
  estado: 'no_iniciada',
  nivelUrgencia: 'rojo',
  organizacionId: 'org-1',
  organizacionNombre: 'Organización Sol',
  programaId: 'prog-1',
  programaNombre: 'Programa Educación',
  planId: 'plan-1',
  planNombre: 'Plan Anual 2026',
};

describe('ListadoSeguimiento', () => {
  it('muestra estado de carga skeleton', () => {
    render(<ListadoSeguimiento loading={true} />);
    expect(screen.getByTestId('listado-seguimiento-loading')).toBeInTheDocument();
  });

  it('muestra mensaje de error si ocurre un fallo', () => {
    render(<ListadoSeguimiento error="Error al obtener seguimiento" />);
    expect(screen.getByTestId('listado-seguimiento-error')).toBeInTheDocument();
    expect(screen.getByText('Error al obtener seguimiento')).toBeInTheDocument();
  });

  it('excluye acciones cumplidas o canceladas del listado de vencidas', () => {
    const accionCumplida: AccionSeguimiento = { ...mockVencida, id: 'acc-3', estado: 'cumplida' };
    render(<ListadoSeguimiento accionesVencidas={[mockVencida, accionCumplida]} />);

    expect(screen.getByText('Entrega de informe')).toBeInTheDocument();
    expect(screen.queryByText('acc-3')).not.toBeInTheDocument();
  });

  it('enlaza correctamente al detalle conservando contexto de Organización, Programa y Plan', () => {
    render(<ListadoSeguimiento accionesProximas={[mockProxima]} currentPais="CL" />);

    const enlace = screen.getByRole('link', { name: /Ver detalle de la acción Capacitación en terreno/i });
    expect(enlace).toHaveAttribute(
      'href',
      '/app/planes/plan-1/acciones/acc-1'
    );
  });
  it('distingue vencidas de próximas críticas y conserva el amarillo por vencer', () => {
    const critica = { ...mockProxima, id: 'critica', nombre: 'Vence hoy', nivelUrgencia: 'rojo' as const };
    render(<ListadoSeguimiento accionesVencidas={[mockVencida]} accionesProximas={[critica, mockProxima]} />);
    const vencida = screen.getByRole('heading', { name: mockVencida.nombre }).closest('li')!;
    const hoy = screen.getByRole('heading', { name: 'Vence hoy' }).closest('li')!;
    const proxima = screen.getByRole('heading', { name: mockProxima.nombre }).closest('li')!;
    expect(within(vencida).getByText('Vencida')).toBeInTheDocument();
    expect(within(hoy).getByText('Vence pronto')).toBeInTheDocument();
    expect(within(proxima).getByText('Próxima a vencer')).toBeInTheDocument();
  });
});
