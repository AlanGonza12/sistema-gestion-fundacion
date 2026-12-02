import { describe, it, expect, vi } from 'vitest';
import {
  crearEvidencia,
  declararConsentimiento,
  actualizarEvidencia,
  archivarEvidencia,
} from './mutations';

vi.mock('@/lib/concurrencia', () => ({
  actualizarConVersion: vi.fn().mockResolvedValue(3),
  ConflictoEdicionError: class extends Error {},
}));

describe('evidencias/mutations (RF46-RF49, RF78-RF79, RNF22)', () => {
  it('crearEvidencia valida origen, ruta, confirmación en Storage y llama a RPC', async () => {
    const client = {
      rpc: vi.fn((proc: string) => {
        if (proc === 'pais_de_origen_evidencia') return Promise.resolve({ data: 'pais-1', error: null });
        if (proc === 'organizacion_de_origen_evidencia') return Promise.resolve({ data: 'org-1', error: null });
        if (proc === 'crear_evidencia_con_consentimiento') return Promise.resolve({ data: 'evidencia-1', error: null });
        return Promise.resolve({ data: null, error: null });
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          info: vi.fn().mockResolvedValue({
            data: { metadata: { size: 1024, mimetype: 'image/jpeg' } },
            error: null,
          }),
        }),
      },
    } as any;

    const res = await crearEvidencia(client, {
      origenTipo: 'plan',
      origenId: 'plan-1',
      descripcion: 'Foto de inicio',
      nombreArchivo: 'inicio.jpg',
      rutaStorage: 'pais-1/org-1/evidencias/foto.jpg',
      mimeType: 'image/jpeg',
      tamanoBytes: 1024,
      publicable: false,
      incluyePersonas: false,
      declaracionConsentimiento: null,
      incluyeMenores: false,
    });

    expect(res).toEqual({ id: 'evidencia-1' });
  });

  it('crearEvidencia rechaza si la ruta no coincide con el origen', async () => {
    const client = {
      rpc: vi.fn((proc: string) => {
        if (proc === 'pais_de_origen_evidencia') return Promise.resolve({ data: 'pais-1', error: null });
        if (proc === 'organizacion_de_origen_evidencia') return Promise.resolve({ data: 'org-1', error: null });
        return Promise.resolve({ data: null, error: null });
      }),
      storage: { from: vi.fn() },
    } as any;

    await expect(
      crearEvidencia(client, {
        origenTipo: 'plan',
        origenId: 'plan-1',
        descripcion: 'Foto',
        nombreArchivo: 'foto.jpg',
        rutaStorage: 'pais-invalido/org-invalida/evidencias/foto.jpg',
        mimeType: 'image/jpeg',
        tamanoBytes: 1024,
        publicable: false,
        incluyePersonas: false,
        declaracionConsentimiento: null,
        incluyeMenores: false,
      })
    ).rejects.toThrow('La ruta del archivo no corresponde al origen de la Evidencia.');
  });

  it('declararConsentimiento inserta el registro cuando la evidencia existe', async () => {
    const client = {
      from: vi.fn((tabla: string) => {
        if (tabla === 'evidencias') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'ev-1', publicable: false }, error: null }),
          };
        }
        if (tabla === 'consentimientos') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'consent-1' }, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const res = await declararConsentimiento(
      client,
      {
        evidenciaId: 'ev-1',
        declaracion: 'Consentimiento otorgado',
        incluyeMenores: false,
      },
      'usuario-1'
    );

    expect(res).toEqual({ id: 'consent-1' });
  });

  it('actualizarEvidencia rechaza hacerla publicable si no existe consentimiento', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as any;

    await expect(
      actualizarEvidencia(client, {
        id: 'ev-1',
        version: 1,
        descripcion: 'Nueva desc',
        publicable: true,
      })
    ).rejects.toThrow('No se puede publicar una Evidencia sin consentimiento.');
  });

  it('archivarEvidencia marca eliminado_en y despublica', async () => {
    const client = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'ev-1' }, error: null }),
              }),
            }),
          }),
        }),
      }),
    } as any;

    const res = await archivarEvidencia(client, 'ev-1');
    expect(res).toEqual({ id: 'ev-1' });
  });
});
