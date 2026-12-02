import { describe, it, expect } from 'vitest';
import { estadoVisibleCompromiso } from './presentacion';

describe('components/compromisos/presentacion', () => {
  it('retorna Cumplido en variante verde cuando el estado es cumplido', () => {
    const res = estadoVisibleCompromiso('cumplido', '2026-11-01');
    expect(res).toEqual({ texto: 'Cumplido', variante: 'verde' });
  });

  it('retorna Vencido en variante roja si hoy supera la fecha y está pendiente', () => {
    const res = estadoVisibleCompromiso('pendiente', '2026-11-01', '2026-11-10');
    expect(res).toEqual({ texto: 'Vencido', variante: 'rojo' });
  });

  it('retorna Pendiente en variante neutro cuando no está vencido', () => {
    const res = estadoVisibleCompromiso('pendiente', '2026-11-20', '2026-11-10');
    expect(res).toEqual({ texto: 'Pendiente', variante: 'neutro' });
  });
});
