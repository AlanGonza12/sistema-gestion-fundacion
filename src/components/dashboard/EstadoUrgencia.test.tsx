// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import EstadoUrgencia, { textoPlazo } from './EstadoUrgencia';
import { ESTADOS_ACCION, URGENCIA, type Urgencia } from '@/lib/constants';
import { calcularUrgencia, diasRestantes } from '@/modules/acciones/urgencia';

afterEach(() => {
  cleanup();
});

const NIVELES: [Urgencia, string][] = [
  [URGENCIA.VERDE, 'A tiempo'],
  [URGENCIA.AMARILLO, 'Próxima a vencer'],
  [URGENCIA.ROJO, 'Vence pronto'],
];

describe('EstadoUrgencia', () => {
  it.each([
    ['2026-10-12', 'Vencida', URGENCIA.ROJO],
    ['2026-10-13', 'Vence pronto', URGENCIA.ROJO],
    ['2026-10-18', 'Vence pronto', URGENCIA.ROJO],
    ['2026-10-19', 'Próxima a vencer', URGENCIA.AMARILLO],
    ['2026-10-28', 'Próxima a vencer', URGENCIA.AMARILLO],
    ['2026-10-29', 'A tiempo', URGENCIA.VERDE],
  ])('distingue el límite de fecha %s con texto y color', (fecha, texto, nivel) => {
    const hoy = '2026-10-13';
    const { container } = render(<EstadoUrgencia
      urgencia={calcularUrgencia(fecha, ESTADOS_ACCION.EN_DESARROLLO, hoy)}
      diasRestantes={diasRestantes(fecha, hoy)}
    />);
    expect(screen.getByText(texto)).toBeTruthy();
    expect(container.querySelector('[data-urgencia]')?.getAttribute('data-urgencia')).toBe(nivel);
  });
  it.each(NIVELES)('el nivel %s muestra la etiqueta de texto «%s» (RNF13)', (urgencia, texto) => {
    const { container } = render(<EstadoUrgencia urgencia={urgencia} />);
    const indicador = container.querySelector(`[data-urgencia="${urgencia}"]`);
    expect(indicador).not.toBeNull();
    // El significado esta en el texto, no solo en la clase de color.
    expect(indicador?.textContent).toContain(texto);
    expect(screen.getByText(texto)).toBeTruthy();
  });

  it('cada nivel tiene un texto y un icono distintos, para leerse sin distinguir colores', () => {
    const textos = new Set<string>();
    const iconos = new Set<string>();
    for (const [urgencia] of NIVELES) {
      const { container, unmount } = render(<EstadoUrgencia urgencia={urgencia} />);
      textos.add(container.textContent ?? '');
      iconos.add(container.querySelector('svg')?.innerHTML ?? '');
      unmount();
    }
    expect(textos.size).toBe(3);
    expect(iconos.size).toBe(3);
  });

  it('el icono es decorativo y no duplica el nombre accesible', () => {
    const { container } = render(<EstadoUrgencia urgencia={URGENCIA.ROJO} />);
    const icono = container.querySelector('svg');
    expect(icono?.getAttribute('aria-hidden')).toBe('true');
    expect(icono?.getAttribute('focusable')).toBe('false');
  });

  it('muestra el plazo cuando se entrega diasRestantes', () => {
    render(<EstadoUrgencia urgencia={URGENCIA.AMARILLO} diasRestantes={10} />);
    expect(screen.getByText('Vence en 10 días')).toBeTruthy();
  });

  it('una Accion vencida en curso se muestra en rojo con el plazo vencido', () => {
    render(<EstadoUrgencia urgencia={URGENCIA.ROJO} diasRestantes={-3} />);
    expect(screen.getByText('Vencida')).toBeTruthy();
    expect(screen.getByText('Vencida hace 3 días')).toBeTruthy();
  });

  it('no muestra «Vencida» en una Accion terminada (verde con plazo negativo, RF57)', () => {
    const { container } = render(<EstadoUrgencia urgencia={URGENCIA.VERDE} diasRestantes={-4} />);
    expect(container.textContent).toBe('A tiempo');
  });

  it('sin diasRestantes muestra solo la etiqueta', () => {
    const { container } = render(<EstadoUrgencia urgencia={URGENCIA.VERDE} diasRestantes={null} />);
    expect(container.textContent).toBe('A tiempo');
  });

  it('una Accion En desarrollo puede mostrarse en los tres niveles segun su fecha (RF90)', () => {
    const hoy = '2026-10-13';
    const casos: [fecha: string, esperado: Urgencia][] = [
      ['2026-11-30', URGENCIA.VERDE],
      ['2026-10-23', URGENCIA.AMARILLO],
      ['2026-10-16', URGENCIA.ROJO],
    ];
    for (const [fecha, esperado] of casos) {
      const urgencia = calcularUrgencia(fecha, ESTADOS_ACCION.EN_DESARROLLO, hoy);
      const { container, unmount } = render(
        <EstadoUrgencia urgencia={urgencia} diasRestantes={diasRestantes(fecha, hoy)} />
      );
      expect(container.querySelector('[data-urgencia]')?.getAttribute('data-urgencia')).toBe(esperado);
      unmount();
    }
  });
});

describe('textoPlazo', () => {
  it.each([
    [-5, 'Vencida hace 5 días'],
    [-1, 'Vencida hace 1 día'],
    [0, 'Vence hoy'],
    [1, 'Vence mañana'],
    [2, 'Vence en 2 días'],
    [15, 'Vence en 15 días'],
  ])('%i días se lee «%s»', (dias, texto) => {
    expect(textoPlazo(dias)).toBe(texto);
  });
});
