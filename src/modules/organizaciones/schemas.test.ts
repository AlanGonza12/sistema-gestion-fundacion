import { describe, expect, it } from 'vitest';
import { LIMITES_TEXTO, TIPOS_ORGANIZACION } from '@/lib/constants';
import { organizacionSchema } from './schemas';

// Pruebas del sprint 1 para organizaciones/schemas.ts (docs/proyecto/fases.md, Fase 1).

const valida = {
  nombre: 'Comedor Los Aromos',
  representante: 'María Pérez',
  telefono: { numero: '+56 9 1234 5678', tipo: 'movil', titular: 'representante_legal' },
  correo: { posee: false },
  redesSociales: { posee: false },
  paisId: '6f1c2b1e-8a3d-4c5e-9f00-1a2b3c4d5e6f',
  region: 'Metropolitana',
  comuna: 'Maipú',
  direccion: 'Pasaje 1 #123',
  tipo: TIPOS_ORGANIZACION.COMEDOR_MERENDERO,
  publicoObjetivo: 'Familias del sector',
  beneficiariosAtendidos: 120,
  descripcion: 'Comedor que entrega almuerzos de lunes a viernes.',
};

const errores = (datos: unknown) => {
  const r = organizacionSchema.safeParse(datos);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('organizacionSchema (HU09)', () => {
  it('acepta una organización válida', () => {
    expect(errores(valida)).toEqual([]);
  });

  it('rechaza un nombre vacío o de solo espacios', () => {
    expect(errores({ ...valida, nombre: '' })).toContain('nombre');
    expect(errores({ ...valida, nombre: '   ' })).toContain('nombre');
  });

  it('rechaza un correo mal formado', () => {
    const correo = { posee: true, direccion: 'no-es-correo', titular: 'organizacion' };
    expect(errores({ ...valida, correo })).toContain('correo.direccion');
  });

  it('rechaza beneficiarios negativos, decimales o no numéricos (RNF28)', () => {
    expect(errores({ ...valida, beneficiariosAtendidos: -1 })).toContain('beneficiariosAtendidos');
    expect(errores({ ...valida, beneficiariosAtendidos: 2.5 })).toContain('beneficiariosAtendidos');
    expect(errores({ ...valida, beneficiariosAtendidos: Number.NaN })).toContain('beneficiariosAtendidos');
  });
});

describe('contactos con titular (RF22, RF23)', () => {
  it('exige el tipo de línea y el titular del teléfono', () => {
    expect(errores({ ...valida, telefono: { numero: '123' } })).toEqual(
      expect.arrayContaining(['telefono.tipo', 'telefono.titular'])
    );
  });

  it('exige el titular del correo cuando lo posee', () => {
    const correo = { posee: true, direccion: 'contacto@aromos.cl' };
    expect(errores({ ...valida, correo })).toContain('correo.titular');
  });

  it('admite la marca «No posee» en correo y redes', () => {
    expect(errores({ ...valida, correo: { posee: false }, redesSociales: { posee: false } })).toEqual([]);
  });

  it('con redes exige al menos un enlace válido', () => {
    expect(errores({ ...valida, redesSociales: { posee: true, enlaces: [] } })).toContain('redesSociales.enlaces');
    expect(errores({ ...valida, redesSociales: { posee: true, enlaces: ['aromos'] } })).toContain(
      'redesSociales.enlaces.0'
    );
  });
});

describe('tipo «Otra» (RF24)', () => {
  const otra = { ...valida, tipo: TIPOS_ORGANIZACION.OTRA };

  it('sin especificar el tipo se rechaza', () => {
    expect(errores(otra)).toContain('tipoOtro');
    expect(errores({ ...otra, tipoOtro: '   ' })).toContain('tipoOtro');
  });

  it('acepta hasta el límite y rechaza un carácter más', () => {
    const limite = LIMITES_TEXTO.TIPO_ORGANIZACION_OTRA;
    expect(errores({ ...otra, tipoOtro: 'x'.repeat(limite) })).toEqual([]);
    expect(errores({ ...otra, tipoOtro: 'x'.repeat(limite + 1) })).toContain('tipoOtro');
  });

  it('con otro tipo no exige especificación', () => {
    expect(errores({ ...valida, tipoOtro: undefined })).toEqual([]);
  });
});
