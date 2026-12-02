import { describe, expect, it } from 'vitest';
import { crearProgramaSchema, lineaProgramaSchema, cambiarEstadoProgramaSchema, actualizarProgramaSchema } from './schemas';

const valido = {
  nombre: 'Programa comunitario',
  objetivoGeneral: 'Fortalecer la organización.',
  objetivosEspecificos: 'Mejorar la gestión.',
  descripcion: 'Acompañamiento comunitario.',
  resultadosEsperados: 'Organización fortalecida.',
  referenciasOdsEsg: '',
  lineas: JSON.stringify([
    { nombre: 'Capacitación', resultadoEsperado: 'Equipo capacitado.', orden: 1 },
  ]),
};

describe('crearProgramaSchema (RF13, RF72)', () => {
  it('acepta un Programa con objetivo y una línea con resultado', () => {
    expect(crearProgramaSchema.safeParse(valido).success).toBe(true);
  });

  it('rechaza un Programa sin objetivo general', () => {
    expect(crearProgramaSchema.safeParse({ ...valido, objetivoGeneral: '' }).success).toBe(false);
  });

  it('rechaza un Programa sin objetivos específicos', () => {
    expect(crearProgramaSchema.safeParse({ ...valido, objetivosEspecificos: '' }).success).toBe(false);
  });

  it('rechaza un Programa sin líneas', () => {
    expect(crearProgramaSchema.safeParse({ ...valido, lineas: '[]' }).success).toBe(false);
  });

  it('rechaza una línea sin resultado esperado', () => {
    const lineas = JSON.stringify([{ nombre: 'Capacitación', resultadoEsperado: '', orden: 1 }]);
    expect(crearProgramaSchema.safeParse({ ...valido, lineas }).success).toBe(false);
  });

  it('acepta lineas pasadas directamente como array (no string)', () => {
    const datos = {
      ...valido,
      lineas: [{ nombre: 'Capacitación', resultadoEsperado: 'Equipo capacitado.', orden: 1 }],
    };
    expect(crearProgramaSchema.safeParse(datos).success).toBe(true);
  });

  it('devuelve el valor tal cual si leerLineas recibe un JSON inválido como string', () => {
    // leerLineas intenta JSON.parse; si falla devuelve el string crudo
    // → el schema de array fallará con ese string
    const datos = { ...valido, lineas: 'json invalido {{' };
    expect(crearProgramaSchema.safeParse(datos).success).toBe(false);
  });

  it('rechaza imagen con tipo diferente a WebP', () => {
    const imagen = new File(['data'], 'foto.png', { type: 'image/png' });
    const datos = { ...valido, imagen };
    expect(crearProgramaSchema.safeParse(datos).success).toBe(false);
  });

  it('rechaza imagen con tamaño superior a 600 KB', () => {
    const bytes = new Uint8Array(614_401);
    const imagen = new File([bytes], 'foto.webp', { type: 'image/webp' });
    const datos = { ...valido, imagen };
    expect(crearProgramaSchema.safeParse(datos).success).toBe(false);
  });

  it('acepta imagen WebP dentro del límite de tamaño', () => {
    const bytes = new Uint8Array(1024);
    const imagen = new File([bytes], 'foto.webp', { type: 'image/webp' });
    const datos = { ...valido, imagen };
    expect(crearProgramaSchema.safeParse(datos).success).toBe(true);
  });

  it('acepta imagen undefined (campo opcional)', () => {
    const datos = { ...valido, imagen: undefined };
    expect(crearProgramaSchema.safeParse(datos).success).toBe(true);
  });

  it('transforma un archivo de tamaño 0 en undefined', () => {
    const imagen = new File([], 'vacio.webp', { type: 'image/webp' });
    const res = crearProgramaSchema.safeParse({ ...valido, imagen });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.imagen).toBeUndefined();
  });
});

describe('lineaProgramaSchema', () => {
  it('acepta una línea con id opcional', () => {
    const res = lineaProgramaSchema.safeParse({
      id: '00000000-0000-4000-8000-000000000001',
      nombre: 'Línea A',
      resultadoEsperado: 'Resultado esperado de prueba.',
      orden: 1,
    });
    expect(res.success).toBe(true);
  });

  it('acepta una línea sin id', () => {
    const res = lineaProgramaSchema.safeParse({
      nombre: 'Línea B',
      resultadoEsperado: 'Resultado esperado.',
      orden: 2,
    });
    expect(res.success).toBe(true);
  });

  it('rechaza orden fuera del rango [1-100]', () => {
    expect(lineaProgramaSchema.safeParse({ nombre: 'L', resultadoEsperado: 'R', orden: 0 }).success).toBe(false);
    expect(lineaProgramaSchema.safeParse({ nombre: 'L', resultadoEsperado: 'R', orden: 101 }).success).toBe(false);
  });
});

describe('cambiarEstadoProgramaSchema', () => {
  it('acepta estado activo', () => {
    const res = cambiarEstadoProgramaSchema.safeParse({ id: '00000000-0000-4000-8000-000000000001', estado: 'activo' });
    expect(res.success).toBe(true);
  });

  it('rechaza estado desconocido', () => {
    const res = cambiarEstadoProgramaSchema.safeParse({ id: '00000000-0000-0000-0000-000000000001', estado: 'borrador' });
    expect(res.success).toBe(false);
  });
});

describe('actualizarProgramaSchema', () => {
  it('exige id UUID válido', () => {
    const datos = {
      id: 'no-es-uuid',
      nombre: 'Programa',
      objetivoGeneral: 'General',
      objetivosEspecificos: 'Específicos',
      descripcion: 'Descripción',
      resultadosEsperados: 'Resultados',
      lineas: JSON.stringify([{ nombre: 'L', resultadoEsperado: 'R', orden: 1 }]),
    };
    expect(actualizarProgramaSchema.safeParse(datos).success).toBe(false);
  });
});
