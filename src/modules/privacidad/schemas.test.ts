import { describe, expect, it } from 'vitest';
import {
  crearSolicitudPrivacidadSchema,
  resolverSolicitudPrivacidadSchema,
} from './schemas';

const base = {
  tipo: 'acceso',
  solicitante: 'Persona solicitante',
  datosAfectados: 'Evidencia fotográfica de una actividad.',
  detalle: 'Solicita conocer qué datos personales conserva la Fundación.',
  paisId: '10000000-0000-4000-8000-000000000001',
  responsableId: '10000000-0000-4000-8000-000000000002',
};

describe('Solicitudes RF99', () => {
  it('acepta una solicitud trazable de datos personales', () => {
    expect(crearSolicitudPrivacidadSchema.safeParse(base).success).toBe(true);
  });

  it('rechaza datos afectados o detalle vacíos', () => {
    expect(crearSolicitudPrivacidadSchema.safeParse({ ...base, datosAfectados: '' }).success).toBe(false);
    expect(crearSolicitudPrivacidadSchema.safeParse({ ...base, detalle: '' }).success).toBe(false);
  });

  it('exige una resolución para cerrar la solicitud', () => {
    expect(resolverSolicitudPrivacidadSchema.safeParse({
      id: base.paisId,
      version: 1,
      estado: 'resuelta',
      resolucion: 'Se entregó el registro solicitado.',
      responsableId: base.responsableId,
    }).success).toBe(true);
    expect(resolverSolicitudPrivacidadSchema.safeParse({
      id: base.paisId,
      version: 1,
      estado: 'resuelta',
      resolucion: '',
      responsableId: base.responsableId,
    }).success).toBe(false);
  });
});
