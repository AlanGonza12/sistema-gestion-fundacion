import { describe, it, expect, vi } from 'vitest';
import {
  guardarExpedienteLegal,
  actualizarEstadoDocumentoLegal,
  marcarDocumentoCargado,
  crearRutaDocumentoLegal,
  obtenerContextoSubidaLegal,
} from './mutations';
import { TIPOS_DOCUMENTO_LEGAL } from './schemas';

describe('legal/mutations (RF29-RF32)', () => {
  it('guardarExpedienteLegal resuelve pais_id de la organizacion, hace upsert y asegura docs', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'organizaciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { pais_id: 'pais-1' }, error: null }),
          };
        }
        if (tabla === 'expedientes_legales') {
          return {
            upsert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'exp-1' }, error: null }),
              }),
            }),
          };
        }
        if (tabla === 'documentos_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockResolvedValue({ data: [{ tipo: TIPOS_DOCUMENTO_LEGAL.IDENTIDAD_REPRESENTANTE }], error: null }),
            insert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        return {};
      }),
    } as any;

    const res = await guardarExpedienteLegal(client, {
      organizacionId: 'org-1',
      personalidadJuridica: 'si',
    });

    expect(res).toEqual({ id: 'exp-1' });
  });

  it('crearRutaDocumentoLegal genera una ruta válida con UUID y formato esperado', () => {
    const ruta = crearRutaDocumentoLegal({
      paisId: 'p1',
      organizacionId: 'o1',
      expedienteId: 'e1',
      tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
    });

    expect(ruta).toMatch(/^p1\/o1\/e1\/estatutos\/[0-9a-f-]+\.pdf$/);
  });

  it('obtenerContextoSubidaLegal retorna paisId y expedienteId', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'organizaciones') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { pais_id: 'p1' }, error: null }),
          };
        }
        if (tabla === 'expedientes_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'e1' }, error: null }),
          };
        }
        return {};
      }),
    } as any;

    const contexto = await obtenerContextoSubidaLegal(client, 'org-1');
    expect(contexto).toEqual({ paisId: 'p1', expedienteId: 'e1' });
  });

  it('marcarDocumentoCargado actualiza el estado a cargado y asigna rutaStorage', async () => {
    const docActualizado = { id: 'doc-1', estado: 'cargado', ruta_storage: 'ruta/doc.pdf' };
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'expedientes_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'e1' }, error: null }),
          };
        }
        if (tabla === 'documentos_legales') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: docActualizado, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await marcarDocumentoCargado(client, {
      organizacionId: 'org-1',
      tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
      rutaStorage: 'ruta/doc.pdf',
    });

    expect(res).toEqual(docActualizado);
  });

  it('actualizarEstadoDocumentoLegal rechaza si el documento ya tiene un archivo cargado', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'expedientes_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'e1' }, error: null }),
          };
        }
        if (tabla === 'documentos_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: 'd1', ruta_storage: 'existente.pdf' },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    await expect(
      actualizarEstadoDocumentoLegal(client, {
        organizacionId: 'org-1',
        tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
        estado: 'pendiente',
      })
    ).rejects.toThrow('El documento tiene un archivo cargado');
  });

  it('actualizarEstadoDocumentoLegal actualiza el estado si no tiene archivo', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'expedientes_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'e1' }, error: null }),
          };
        }
        if (tabla === 'documentos_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: 'd1', ruta_storage: null },
                  error: null,
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'd1', estado: 'no_aplica' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await actualizarEstadoDocumentoLegal(client, {
      organizacionId: 'org-1',
      tipo: TIPOS_DOCUMENTO_LEGAL.ESTATUTOS,
      estado: 'no_aplica',
    });

    expect(res).toEqual({ id: 'd1', estado: 'no_aplica' });
  });
});
