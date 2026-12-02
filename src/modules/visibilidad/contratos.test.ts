import { describe, expect, it } from 'vitest';
import { CATEGORIAS, VisibilidadDenegadaError } from './matriz';
import { serializarListado, serializarRegistro, type CategoriaConContrato } from './contratos';

const id = '11111111-1111-4111-8111-111111111111';
const pais = { id, codigo: 'CL', nombre: 'Chile', correo: 'secreto@fge.test', perfiles: [{ nombre: 'Persona privada' }] };
const privado = {
  correo: 'secreto@fge.test', telefono: '+56911111111', direccion: 'Dirección privada',
  representante: 'Persona privada', responsable: { nombre: 'Persona privada', correo: 'secreto@fge.test' },
  consentimiento: { incluyeMenores: true }, ruta_storage: 'ruta-privada',
  documentos: [{ ruta: 'expediente.pdf' }], donantes: [{ nombre: 'Donante privado' }],
};
const ejemplos: [CategoriaConContrato, Record<string, unknown>][] = [
  ['institucional', { id, nombre: 'Programa', descripcion: 'Descripción institucional',
    lineas: [{ id, nombre: 'Acompañamiento', resultadoEsperado: 'Resultado', ...privado }] }],
  ['cifras_agregadas', { pais, organizaciones: 2, beneficiarios: 80, accionesEjecutadas: 3 }],
  ['multimedia_publicable', { id, tipoArchivo: 'imagen', nombreArchivo: 'Persona privada.webp',
    descripcion: 'Persona privada', origenId: id, subida_por: id, signedUrl: 'https://ejemplo.test/privado' }],
  ['organizacion_identificacion', { id, nombre: 'Centro', tipo: 'centro_comunitario', pais, region: 'Región', comuna: 'Comuna' }],
  ['organizacion_descripcion', { id, descripcion: 'Descripción general', publicoObjetivo: 'Familias', beneficiariosAtendidos: 80 }],
  ['planes', { id, nombre: 'Plan', objetivoGeneral: 'Objetivo', estado: 'activo', porcentajeAvance: 25 }],
  ['acciones', { id, nombre: 'Acción', fechaInicio: '2026-10-01', fechaTermino: '2026-10-31', estado: 'en_desarrollo' }],
];

describe('contratos de salida compartidos (RF12/RF70/RF91/RF93)', () => {
  it.each(ejemplos)('%s: elimina campos privados y relaciones anidadas', (categoria, ejemplo) => {
    const fuente = { ...ejemplo, ...privado };
    if (categoria === 'acciones') {
      expect(() => serializarRegistro('invitado', categoria, fuente)).toThrow(VisibilidadDenegadaError);
      return;
    }
    const salida = serializarRegistro('invitado', categoria, fuente);
    const json = JSON.stringify(salida);
    for (const valor of ['secreto@', '+569', 'Dirección privada', 'Persona privada', 'ruta-privada',
      'expediente.pdf', 'Donante privado', 'signedUrl']) expect(json).not.toContain(valor);
    expect(fuente.correo).toBe('secreto@fge.test');
    expect(salida).not.toBe(fuente);
  });

  it('el visitante solo obtiene las tres categorías públicas, sin filas de gestión', () => {
    for (const [categoria, ejemplo] of ejemplos) {
      if (['institucional', 'cifras_agregadas', 'multimedia_publicable'].includes(categoria)) {
        expect(() => serializarRegistro(null, categoria, ejemplo)).not.toThrow();
      } else expect(() => serializarRegistro(null, categoria, ejemplo)).toThrow(VisibilidadDenegadaError);
    }
  });

  it('un contrato externo sigue recortando columnas aunque lo invoque el administrador', () => {
    expect(serializarRegistro('administrador', 'multimedia_publicable', { id, tipoArchivo: 'video', ...privado }))
      .toEqual({ id, tipoArchivo: 'video' });
  });

  it('una categoría interna sin contrato nunca devuelve el objeto completo', () => {
    expect(() => serializarRegistro('administrador', 'datos_contacto' as CategoriaConContrato, privado)).toThrow();
    expect(() => serializarRegistro('invitado', 'datos_contacto' as CategoriaConContrato, privado))
      .toThrow(VisibilidadDenegadaError);
  });

  it('deniega antes de acceder a los campos de una fila restringida', () => {
    const fuente = Object.defineProperty({}, 'id', { get() { throw new Error('Se leyó la fila'); } });
    expect(() => serializarRegistro(null, 'planes', fuente)).toThrow(VisibilidadDenegadaError);
  });

  it('admite listas vacías, rechaza una fila inválida y limita la página a 500 filas', () => {
    const fila = { id, tipoArchivo: 'imagen' };
    expect(serializarListado(null, 'multimedia_publicable', [])).toEqual([]);
    expect(() => serializarListado(null, 'multimedia_publicable', [fila, { id: 'inválido', tipoArchivo: 'imagen' }])).toThrow();
    expect(serializarListado(null, 'multimedia_publicable', Array(500).fill(fila))).toHaveLength(500);
    expect(() => serializarListado(null, 'multimedia_publicable', Array(501).fill(fila))).toThrow();
  });

  it.each([-1, 1.5, Infinity, NaN, '20'])('rechaza un agregado manipulado: %s', (organizaciones) => {
    expect(() => serializarRegistro(null, 'cifras_agregadas', {
      pais, organizaciones, beneficiarios: 80, accionesEjecutadas: 3,
    })).toThrow();
  });

  it('no acepta PDF ni otro tipo como multimedia pública', () => {
    expect(() => serializarRegistro(null, 'multimedia_publicable', { id, tipoArchivo: 'pdf' })).toThrow();
  });

  it('valida fechas de calendario reales y su orden sin convertirlas a UTC', () => {
    const accion = { id, nombre: 'Acción', estado: 'no_iniciada', fechaInicio: '2026-10-01', fechaTermino: '2026-10-31' };
    expect(serializarRegistro('coordinador', 'acciones', accion)).toEqual(accion);
    expect(() => serializarRegistro('coordinador', 'acciones', { ...accion, fechaInicio: '2026-02-30' })).toThrow();
    expect(() => serializarRegistro('coordinador', 'acciones', { ...accion, fechaTermino: '2026-09-30' })).toThrow();
  });

  it('no clampa ni disimula un porcentaje de avance inválido', () => {
    const plan = ejemplos.find(([categoria]) => categoria === CATEGORIAS.PLANES)![1];
    expect(() => serializarRegistro('invitado', 'planes', { ...plan, porcentajeAvance: 101 })).toThrow();
  });
});
