// @vitest-environment jsdom
/**
 * Pruebas de TarjetasDashboard (RF16, RF17).
 * Verifica los cuatro estados del componente: carga, error, vacío y con datos.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import TarjetasDashboard, { type MetricasDashboard } from './TarjetasDashboard';

afterEach(() => cleanup());

const METRICAS_BASE: MetricasDashboard = {
  paisId: 'cl',
  nombrePais: 'Chile',
  organizacionesActivas: 5,
  planesActivos: 3,
  porcentajeAvance: 72,
  organizacionesList: [
    { id: 'org-1', nombre: 'Org Sur', planesCount: 2 },
  ],
};

describe('TarjetasDashboard (RF16, RF17)', () => {
  it('muestra el esqueleto animado de carga cuando loading=true', () => {
    render(<TarjetasDashboard loading currentPais="Chile" />);
    expect(document.querySelector('[data-testid="loading-skeleton"]')).toBeTruthy();
  });

  it('muestra el mensaje de error con rol alert cuando se recibe un error', () => {
    render(<TarjetasDashboard error="Fallo de red" currentPais="Chile" />);
    const alerta = document.querySelector('[role="alert"]');
    expect(alerta).toBeTruthy();
    expect(alerta?.textContent).toContain('Fallo de red');
  });

  it('ofrece el botón "Reintentar" cuando se pasa onRetry junto al error', () => {
    const onRetry = () => { /* no-op */ };
    render(<TarjetasDashboard error="Error" currentPais="Chile" onRetry={onRetry} />);
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeTruthy();
  });

  it('muestra el estado vacío con el nombre del país cuando no hay datos', () => {
    render(<TarjetasDashboard currentPais="Uruguay" />);
    expect(document.querySelector('[data-testid="dashboard-empty"]')).toBeTruthy();
    expect(screen.getByText(/Uruguay/)).toBeTruthy();
  });

  it('renderiza las métricas cuando recibe datos completos', () => {
    render(<TarjetasDashboard metricas={METRICAS_BASE} currentPais="Chile" />);
    expect(screen.getByTestId('metric-orgs').textContent).toBe('5');
    expect(screen.getByTestId('metric-planes').textContent).toBe('3');
    expect(screen.getByTestId('metric-avance').textContent).toBe('72%');
  });

  it('lista las organizaciones en el resumen cuando mostrarOrganizaciones=true', () => {
    render(<TarjetasDashboard metricas={METRICAS_BASE} currentPais="Chile" mostrarOrganizaciones />);
    expect(screen.getByText('Org Sur')).toBeTruthy();
  });

  it('oculta el resumen de organizaciones cuando mostrarOrganizaciones=false', () => {
    render(<TarjetasDashboard metricas={METRICAS_BASE} currentPais="Chile" mostrarOrganizaciones={false} />);
    expect(screen.queryByText('Org Sur')).toBeNull();
  });
});
