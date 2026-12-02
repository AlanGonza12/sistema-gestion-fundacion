import { describe, it, expect, vi } from 'vitest';
import { ActionError, type ActionAPIContext } from 'astro:actions';
import { legalActions } from './legal';

vi.mock('@/modules/legal/mutations', () => ({
  guardarExpedienteLegal: vi.fn().mockResolvedValue({ id: 'exp-1' }),
  actualizarEstadoDocumentoLegal: vi.fn().mockResolvedValue({ id: 'doc-1', estado: 'no_aplica' }),
  obtenerContextoSubidaLegal: vi.fn().mockResolvedValue({
    paisId: '00000000-0000-0000-0000-000000000001',
    expedienteId: '00000000-0000-0000-0000-000000000002',
    activo: true,
  }),
  crearRutaDocumentoLegal: vi.fn().mockReturnValue(
    '00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/estatutos/doc.pdf'
  ),
  marcarDocumentoCargado: vi.fn().mockResolvedValue({ id: 'doc-1', estado: 'cargado' }),
}));

vi.mock('@/lib/storage-privado', () => ({
  firmarDocumentoPrivado: vi.fn().mockResolvedValue({ signedUrl: 'https://storage/signed' }),
}));

describe('actions/legal — expediente y documentos legales (RF29-RF32)', () => {
  it('rechaza guardar expediente sin sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect(
      (legalActions.guardar as unknown as { handler: Function }).handler(
        {
          organizacionId: '00000000-0000-0000-0000-000000000001',
          personalidadJuridica: 'vigente',
        },
        ctx
      )
    ).rejects.toThrow(ActionError);
  });

  it('guarda expediente correctamente con usuario en sesión', async () => {
    const ctx = { locals: { user: { id: 'u1' }, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (legalActions.guardar as unknown as { handler: Function }).handler(
      {
        organizacionId: '00000000-0000-0000-0000-000000000001',
        personalidadJuridica: 'vigente',
      },
      ctx
    );
    expect(res).toEqual({ ok: true, expedienteId: 'exp-1' });
  });

  it('actualiza estado del documento legal', async () => {
    const ctx = { locals: { user: { id: 'u1' }, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (legalActions.actualizarEstado as unknown as { handler: Function }).handler(
      {
        organizacionId: '00000000-0000-0000-0000-000000000001',
        tipo: 'estatutos',
        estado: 'no_aplica',
      },
      ctx
    );
    expect(res).toEqual({ ok: true, documento: { id: 'doc-1', estado: 'no_aplica' } });
  });

  it('rechaza descargar documento si no hay sesión', async () => {
    const ctx = { locals: { user: null } } as unknown as ActionAPIContext;
    await expect(
      (legalActions.descargar as unknown as { handler: Function }).handler(
        {
          documentoId: '00000000-0000-0000-0000-000000000001',
        },
        ctx
      )
    ).rejects.toThrow(ActionError);
  });

  it('descarga documento correctamente en sesión', async () => {
    const ctx = { locals: { user: { id: 'u1' }, supabase: {} } } as unknown as ActionAPIContext;
    const res = await (legalActions.descargar as unknown as { handler: Function }).handler(
      {
        documentoId: '00000000-0000-0000-0000-000000000001',
      },
      ctx
    );
    expect(res).toEqual({ url: 'https://storage/signed' });
  });

  it('solicitarSubida genera URL firmada de subida', async () => {
    const supabase = {
      storage: {
        from: vi.fn().mockReturnValue({
          createSignedUploadUrl: vi.fn().mockResolvedValue({
            data: { path: 'path/doc.pdf', token: 'token-123' },
            error: null,
          }),
        }),
      },
    };
    const ctx = { locals: { user: { id: 'u1' }, supabase } } as unknown as ActionAPIContext;

    const res = await (legalActions.solicitarSubida as unknown as { handler: Function }).handler(
      {
        organizacionId: '00000000-0000-0000-0000-000000000001',
        tipo: 'estatutos',
        nombreArchivo: 'estatutos.pdf',
        tamanoBytes: 1024,
      },
      ctx
    );

    expect(res).toEqual({
      rutaStorage: expect.any(String),
      path: 'path/doc.pdf',
      token: 'token-123',
    });
  });

  it('confirmarSubida valida existencia en storage y marca documento como cargado', async () => {
    const rutaValida =
      '00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/estatutos/doc.pdf';
    const supabase = {
      storage: {
        from: vi.fn().mockReturnValue({
          list: vi.fn().mockResolvedValue({
            data: [
              {
                name: 'doc.pdf',
                metadata: { mimetype: 'application/pdf', size: 2048 },
              },
            ],
            error: null,
          }),
        }),
      },
    };
    const ctx = { locals: { user: { id: 'u1' }, supabase } } as unknown as ActionAPIContext;

    const res = await (legalActions.confirmarSubida as unknown as { handler: Function }).handler(
      {
        organizacionId: '00000000-0000-0000-0000-000000000001',
        tipo: 'estatutos',
        rutaStorage: rutaValida,
      },
      ctx
    );

    expect(res).toEqual({
      ok: true,
      documento: { id: 'doc-1', estado: 'cargado' },
    });
  });
});
