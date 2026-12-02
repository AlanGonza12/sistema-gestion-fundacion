import { describe, expect, it } from 'vitest';
import { actualizarDonacionSchema, donacionSchema } from './schemas';

const base = {
  organizacionId: '85000000-0000-4000-8000-000000000001',
  fecha: '2026-10-09', donante: 'Donante ficticio', tipoDonante: 'Empresa',
  origen: 'Campaña ficticia', tipo: 'producto', descripcion: 'Alimentos de prueba',
  estado: 'comprometida', cantidad: 10, unidad: 'cajas', valorEstimado: 15000,
  moneda: 'CLP', metodoValorizacion: 'Precio de referencia',
};

describe('Donaciones (SCRUM-44, RF52–RF55/RNF28)', () => {
  it.each(['dinero', 'producto', 'servicio', 'insumos', 'otro'])('acepta %s sin imponer campos por tipo no acordados', (tipo) => {
    expect(donacionSchema.safeParse({ ...base, tipo }).success).toBe(true);
  });
  it.each(['comprometida', 'recibida', 'entregada', 'cerrada'])('acepta estado %s sin transiciones inventadas', (estado) => {
    expect(donacionSchema.safeParse({ ...base, estado }).success).toBe(true);
  });
  it.each(['donante', 'tipoDonante', 'origen', 'descripcion', 'organizacionId', 'fecha'])('exige %s en servidor', (campo) => {
    expect(donacionSchema.safeParse({ ...base, [campo]: '' }).success).toBe(false);
  });
  it.each(['cantidad', 'valorEstimado'])('rechaza negativo, infinito, NaN y booleano en %s', (campo) => {
    for (const value of [-1, Infinity, NaN, true, 'texto']) {
      expect(donacionSchema.safeParse({ ...base, [campo]: value }).success).toBe(false);
    }
  });
  it('no convierte campos opcionales vacios en cero', () => {
    const input = donacionSchema.parse({ ...base, cantidad: '', unidad: '', valorEstimado: '', moneda: '', metodoValorizacion: '', programaId: '' });
    expect(input.cantidad).toBeNull();
    expect(input.valorEstimado).toBeNull();
    expect(input.programaId).toBeNull();
  });
  it('cero sigue exigiendo unidad, moneda y metodo', () => {
    expect(donacionSchema.safeParse({ ...base, cantidad: 0, unidad: '' }).success).toBe(false);
    expect(donacionSchema.safeParse({ ...base, valorEstimado: 0, moneda: '' }).success).toBe(false);
    expect(donacionSchema.safeParse({ ...base, valorEstimado: 0, metodoValorizacion: '' }).success).toBe(false);
  });
  it('convierte los valores del formulario y conserva la moneda sin conversion monetaria', () => {
    const input = donacionSchema.parse({ ...base, cantidad: '2.5', valorEstimado: '19.90', moneda: 'usd' });
    expect(input.cantidad).toBe(2.5);
    expect(input.valorEstimado).toBe(19.9);
    expect(input.moneda).toBe('USD');
  });
  it('rechaza fechas imposibles, identificadores y catalogos ajenos', () => {
    for (const patch of [{ fecha: '2026-02-30' }, { programaId: 'inexistente' }, { tipo: 'alimento' }, { estado: 'pendiente' }]) {
      expect(donacionSchema.safeParse({ ...base, ...patch }).success).toBe(false);
    }
  });
  it('la edición mantiene reglas de valorización y exige versión entera positiva', () => {
    const edicion = { ...base, id: base.organizacionId, version: 1 };
    expect(actualizarDonacionSchema.safeParse(edicion).success).toBe(true);
    for (const version of [undefined, 0, -1, 1.5, '1']) expect(actualizarDonacionSchema.safeParse({ ...edicion, version }).success).toBe(false);
    expect(actualizarDonacionSchema.safeParse({ ...edicion, metodoValorizacion: '' }).success).toBe(false);
  });
});
