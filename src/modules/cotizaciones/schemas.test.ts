import { describe, expect, it } from 'vitest';
import { solicitudCarritoSchema, solicitudCotizacionSchema } from './schemas';

const base = { organizacionId: '', paisId: '11111111-1111-4111-8111-111111111111', remitenteNombre: ' Ana ', remitenteEmail: ' ANA@EXAMPLE.ORG ', remitenteTelefono: '', producto: 'Alimentos', mensaje: 'Necesitamos una cotización', cantidadEstimada: '10' };

describe('solicitud de cotización', () => {
  it('normaliza campos opcionales y el correo', () => { const resultado = solicitudCotizacionSchema.parse(base); expect(resultado.organizacionId).toBeNull(); expect(resultado.remitenteEmail).toBe('ana@example.org'); expect(resultado.cantidadEstimada).toBe(10); });
  it('acepta cantidad ausente como pendiente', () => expect(solicitudCotizacionSchema.parse({ ...base, cantidadEstimada: '' }).cantidadEstimada).toBeNull());
  it('rechaza correo y cantidad negativa', () => { expect(() => solicitudCotizacionSchema.parse({ ...base, remitenteEmail: 'no' })).toThrow(); expect(() => solicitudCotizacionSchema.parse({ ...base, cantidadEstimada: '-1' })).toThrow(); });
  it('exige un carrito con productos y cantidades positivas', () => {
    const valido = solicitudCarritoSchema.parse({ paisId: base.paisId, items: JSON.stringify([{ productoId: '22222222-2222-4222-8222-222222222222', cantidad: '2' }]), remitenteNombre: 'Ana', remitenteEmail: 'ana@example.org', remitenteTelefono: '', mensaje: 'Detalle' });
    expect(valido.items[0].cantidad).toBe(2);
    expect(() => solicitudCarritoSchema.parse({ paisId: base.paisId, items: '[]', remitenteNombre: 'Ana', remitenteEmail: 'ana@example.org', mensaje: 'Detalle' })).toThrow();
  });
});
