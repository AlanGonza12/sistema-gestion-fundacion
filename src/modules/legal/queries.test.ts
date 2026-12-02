import { describe, it, expect, vi } from 'vitest';
import {
  obtenerExpedienteLegal,
  listarDocumentosLegales,
  obtenerDocumentoLegal,
  obtenerExpedienteLegalCompleto,
} from './queries';

describe('legal/queries — lectura del expediente legal (RF29-RF32)', () => {
  it('obtenerExpedienteLegal devuelve el registro correspondiente', async () => {
    const mock = { id: 'exp-1', organizacion_id: 'org-1' };
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await obtenerExpedienteLegal(client, 'org-1');
    expect(res).toEqual(mock);
  });

  it('listarDocumentosLegales devuelve documentos ordenados por tipo', async () => {
    const mock = [{ id: 'doc-1', tipo: 'estatutos' }];
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await listarDocumentosLegales(client, 'exp-1');
    expect(res).toEqual(mock);
  });

  it('obtenerDocumentoLegal devuelve el documento por id', async () => {
    const mock = { id: 'doc-1', tipo: 'estatutos' };
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: mock, error: null }),
      }),
    } as any;

    const res = await obtenerDocumentoLegal(client, 'doc-1');
    expect(res).toEqual(mock);
  });

  it('obtenerExpedienteLegalCompleto devuelve vacíos si no existe expediente', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as any;

    const res = await obtenerExpedienteLegalCompleto(client, 'org-sin-exp');
    expect(res).toEqual({ expediente: null, documentos: [] });
  });

  it('obtenerExpedienteLegalCompleto devuelve expediente y sus documentos', async () => {
    const exp = { id: 'exp-1', organizacion_id: 'org-1' };
    const docs = [{ id: 'doc-1', tipo: 'estatutos' }];

    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'expedientes_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: exp, error: null }),
          };
        }
        if (tabla === 'documentos_legales') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: docs, error: null }),
          };
        }
        return {};
      }),
    } as any;

    const res = await obtenerExpedienteLegalCompleto(client, 'org-1');
    expect(res).toEqual({ expediente: exp, documentos: docs });
  });
});
