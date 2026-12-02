import { describe, expect, it } from 'vitest';

import {
  actualizarEstadoDocumentoSchema,
  expedienteLegalSchema,
  metadatosArchivoLegalSchema,
  solicitarSubidaDocumentoLegalSchema,
  TIPOS_DOCUMENTO_LEGAL,
} from './schemas';

import {
  ESTADOS_DOCUMENTO,
  LIMITES_ARCHIVO,
  PERSONALIDAD_JURIDICA,
} from '@/lib/constants';

const ORGANIZACION_ID = '11111111-1111-4111-8111-111111111111';

describe('expedienteLegalSchema', () => {
  it('acepta un expediente legal valido', () => {
    const resultado = expedienteLegalSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      personalidadJuridica: PERSONALIDAD_JURIDICA.SI,
      tipoPersonalidad: 'Fundación',
      numeroRegistro: 'RUT 76.123.456-7',
      fechaConstitucion: '2024-05-10',
      vigenciaDirectiva: '2027-05-10',
    });

    expect(resultado.success).toBe(true);
  });

  it('acepta guardar el expediente con campos opcionales vacios', () => {
    const resultado = expedienteLegalSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      personalidadJuridica: PERSONALIDAD_JURIDICA.NO,
      tipoPersonalidad: '',
      numeroRegistro: '',
      fechaConstitucion: '',
      vigenciaDirectiva: '',
    });

    expect(resultado.success).toBe(true);

    if (resultado.success) {
      expect(resultado.data.tipoPersonalidad).toBeUndefined();
      expect(resultado.data.numeroRegistro).toBeUndefined();
      expect(resultado.data.fechaConstitucion).toBeUndefined();
      expect(resultado.data.vigenciaDirectiva).toBeUndefined();
    }
  });

  it('rechaza una personalidad juridica fuera de las opciones permitidas', () => {
    const resultado = expedienteLegalSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      personalidadJuridica: 'desconocida',
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza una fecha con formato invalido', () => {
    const resultado = expedienteLegalSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      personalidadJuridica: PERSONALIDAD_JURIDICA.EN_PROCESO,
      fechaConstitucion: '10-05-2024',
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza un id de organizacion invalido', () => {
    const resultado = expedienteLegalSchema.safeParse({
      organizacionId: 'organizacion-123',
      personalidadJuridica: PERSONALIDAD_JURIDICA.SI,
    });

    expect(resultado.success).toBe(false);
  });
});

describe('actualizarEstadoDocumentoSchema', () => {
  it('permite asignar Pendiente manualmente', () => {
    const resultado = actualizarEstadoDocumentoSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      tipo: TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE,
      estado: ESTADOS_DOCUMENTO.PENDIENTE,
    });

    expect(resultado.success).toBe(true);
  });

  it('permite asignar No aplica manualmente', () => {
    const resultado = actualizarEstadoDocumentoSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
      estado: ESTADOS_DOCUMENTO.NO_APLICA,
    });

    expect(resultado.success).toBe(true);
  });

  it('impide asignar Cargado manualmente', () => {
    const resultado = actualizarEstadoDocumentoSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      tipo: TIPOS_DOCUMENTO_LEGAL.IDENTIFICACION_LEGAL,
      estado: ESTADOS_DOCUMENTO.CARGADO,
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza un tipo de documento desconocido', () => {
    const resultado = actualizarEstadoDocumentoSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      tipo: 'documento_inventado',
      estado: ESTADOS_DOCUMENTO.PENDIENTE,
    });

    expect(resultado.success).toBe(false);
  });
});

describe('metadatosArchivoLegalSchema', () => {
  it('acepta un archivo PDF menor a 10 MB', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'estatutos.pdf',
      tipoMime: 'application/pdf',
      tamanoBytes: 2 * 1024 * 1024,
    });

    expect(resultado.success).toBe(true);
  });

  it('acepta un PDF de exactamente 10 MB', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'documento-legal.pdf',
      tipoMime: 'application/pdf',
      tamanoBytes: LIMITES_ARCHIVO.DOCUMENTO_LEGAL_MAX_BYTES,
    });

    expect(resultado.success).toBe(true);
  });

  it('rechaza un PDF que supera los 10 MB', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'documento-grande.pdf',
      tipoMime: 'application/pdf',
      tamanoBytes:
        LIMITES_ARCHIVO.DOCUMENTO_LEGAL_MAX_BYTES + 1,
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza una imagen aunque pese menos de 10 MB', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'cedula.jpg',
      tipoMime: 'image/jpeg',
      tamanoBytes: 500_000,
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza un DOCX aunque pese menos de 10 MB', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'estatutos.docx',
      tipoMime:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      tamanoBytes: 500_000,
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza un archivo con MIME PDF pero extension distinta', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'archivo.txt',
      tipoMime: 'application/pdf',
      tamanoBytes: 500_000,
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza un archivo vacio', () => {
    const resultado = metadatosArchivoLegalSchema.safeParse({
      nombre: 'estatutos.pdf',
      tipoMime: 'application/pdf',
      tamanoBytes: 0,
    });

    expect(resultado.success).toBe(false);
  });
});

describe('solicitarSubidaDocumentoLegalSchema', () => {
  it('acepta una solicitud valida de subida', () => {
    const resultado = solicitarSubidaDocumentoLegalSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
      archivo: {
        nombre: 'estatutos.pdf',
        tipoMime: 'application/pdf',
        tamanoBytes: 1_500_000,
      },
    });

    expect(resultado.success).toBe(true);
  });

  it('rechaza la solicitud si el archivo no cumple las reglas', () => {
    const resultado = solicitarSubidaDocumentoLegalSchema.safeParse({
      organizacionId: ORGANIZACION_ID,
      tipo: TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE,
      archivo: {
        nombre: 'cedula.png',
        tipoMime: 'image/png',
        tamanoBytes: 800_000,
      },
    });

    expect(resultado.success).toBe(false);
  });
});