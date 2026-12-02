import { describe, expect, it } from 'vitest';
import { altaPaisSchema, cambiarEstadoPaisSchema, esZonaHorariaValida } from './schemas';

describe('altaPaisSchema (RF04)', () => {
  const valido = {
    nombre: 'Paraguay',
    codigo: 'py',
    codigoTelefonico: '+595',
    zonaHoraria: 'America/Asuncion',
  };

  it('acepta un pais completo y normaliza el codigo ISO a mayusculas', () => {
    const resultado = altaPaisSchema.parse(valido);
    expect(resultado.codigo).toBe('PY');
  });

  it('exige codigo telefonico con «+» y zona horaria IANA', () => {
    expect(altaPaisSchema.safeParse({ ...valido, codigoTelefonico: '595' }).success).toBe(false);
    expect(altaPaisSchema.safeParse({ ...valido, zonaHoraria: 'Marte/Base' }).success).toBe(false);
  });

  it('rechaza codigos ISO que no son dos letras', () => {
    expect(altaPaisSchema.safeParse({ ...valido, codigo: 'PRY' }).success).toBe(false);
    expect(altaPaisSchema.safeParse({ ...valido, codigo: 'P1' }).success).toBe(false);
  });

  it('convierte explicitamente el estado recibido por formulario', () => {
    const id = '10000000-0000-4000-8000-000000000001';
    expect(cambiarEstadoPaisSchema.parse({ id, activo: 'false' }).activo).toBe(false);
    expect(cambiarEstadoPaisSchema.parse({ id, activo: 'true' }).activo).toBe(true);
  });
});

describe('esZonaHorariaValida', () => {
  it('reconoce las zonas de los tres paises iniciales', () => {
    expect(esZonaHorariaValida('America/Santiago')).toBe(true);
    expect(esZonaHorariaValida('America/Argentina/Buenos_Aires')).toBe(true);
    expect(esZonaHorariaValida('America/Montevideo')).toBe(true);
    expect(esZonaHorariaValida('Santiago')).toBe(false);
  });
});
