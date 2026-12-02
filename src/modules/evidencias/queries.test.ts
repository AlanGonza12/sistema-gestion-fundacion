import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { listarEvidenciasPorOrigen, obtenerEvidencia, tipoArchivo } from './queries';

type Respuesta = { data: unknown; error: unknown };

/**
 * Cliente falso: registra las llamadas del constructor y resuelve la consulta
 * con `consulta` y la funcion de autores con `autores`.
 */
function clienteFalso(consulta: Respuesta, autores: Respuesta = { data: [], error: null }) {
  const llamadas: [string, unknown[]][] = [];
  const cadena: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'is', 'order', 'maybeSingle']) {
    cadena[metodo] = (...args: unknown[]) => {
      llamadas.push([metodo, args]);
      return cadena;
    };
  }
  cadena.then = (resolver: (v: unknown) => unknown) => Promise.resolve(consulta).then(resolver);
  const rpcs: unknown[] = [];
  const cliente = {
    from: () => cadena,
    rpc: (_nombre: string, args: unknown) => {
      rpcs.push(args);
      return Promise.resolve(autores);
    },
  } as unknown as SupabaseClient<Database>;
  return { cliente, llamadas, rpcs };
}

const FILA = {
  id: 'e1',
  origen_tipo: 'accion',
  origen_id: 'a1',
  descripcion: 'Entrega de alimentos',
  nombre_archivo: 'entrega.webp',
  mime_type: 'image/webp',
  tamano_bytes: 512_000,
  publicable: false,
  creado_en: '2026-10-09T15:00:00Z',
  subida_por: 'u1',
  consentimiento: [{ incluye_menores: true, creado_en: '2026-10-09T15:00:01Z' }],
};

describe('listarEvidenciasPorOrigen (RF47)', () => {
  it('no pide la ruta del objeto: solo el servidor que firma la necesita', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [], error: null });
    await listarEvidenciasPorOrigen(cliente, 'accion', 'a1');
    const columnas = String(llamadas.find(([m]) => m === 'select')?.[1][0]);
    expect(columnas).not.toContain('ruta_storage');
    expect(columnas).not.toContain('*');
  });

  it('filtra por origen, excluye las eliminadas y ordena de la más reciente a la más antigua', async () => {
    const { cliente, llamadas } = clienteFalso({ data: [], error: null });
    await listarEvidenciasPorOrigen(cliente, 'acta', 'x1');
    expect(llamadas).toContainEqual(['eq', ['origen_tipo', 'acta']]);
    expect(llamadas).toContainEqual(['eq', ['origen_id', 'x1']]);
    expect(llamadas).toContainEqual(['is', ['eliminado_en', null]]);
    expect(llamadas).toContainEqual(['order', ['creado_en', { ascending: false }]]);
  });

  it('con soloPublicables filtra lo que puede salir del sistema (RF84)', async () => {
    const sinFiltro = clienteFalso({ data: [], error: null });
    await listarEvidenciasPorOrigen(sinFiltro.cliente, 'accion', 'a1');
    expect(sinFiltro.llamadas).not.toContainEqual(['eq', ['publicable', true]]);

    const conFiltro = clienteFalso({ data: [], error: null });
    await listarEvidenciasPorOrigen(conFiltro.cliente, 'accion', 'a1', { soloPublicables: true });
    expect(conFiltro.llamadas).toContainEqual(['eq', ['publicable', true]]);
  });

  it('muestra el autor y el consentimiento, y pide cada autor una sola vez', async () => {
    const { cliente, rpcs } = clienteFalso(
      { data: [FILA, { ...FILA, id: 'e2' }], error: null },
      { data: [{ id: 'u1', nombre: 'Coordinador Chile' }], error: null },
    );
    const [evidencia] = await listarEvidenciasPorOrigen(cliente, 'accion', 'a1');
    expect(evidencia.autor).toBe('Coordinador Chile');
    expect(evidencia.tipoArchivo).toBe('imagen');
    expect(evidencia.consentimiento).toEqual({ incluyeMenores: true, declaradoEn: '2026-10-09T15:00:01Z' });
    expect(rpcs).toEqual([{ p_ids: ['u1'] }]);
  });

  it('sin permiso para ver autores (Invitado) los deja vacíos y no falla', async () => {
    const { cliente } = clienteFalso(
      { data: [{ ...FILA, publicable: true, consentimiento: null }], error: null },
      { data: null, error: { code: '42501', message: 'denegado' } },
    );
    const [evidencia] = await listarEvidenciasPorOrigen(cliente, 'accion', 'a1');
    expect(evidencia.autor).toBeNull();
    expect(evidencia.consentimiento).toBeNull();
  });

  it('un error de la base no se confunde con una lista vacía', async () => {
    const { cliente } = clienteFalso({ data: null, error: { code: '500', message: 'caida' } });
    await expect(listarEvidenciasPorOrigen(cliente, 'accion', 'a1')).rejects.toThrow('No se pudieron cargar');
  });
});

describe('obtenerEvidencia', () => {
  it('devuelve null cuando no existe o la cuenta no la ve', async () => {
    const { cliente } = clienteFalso({ data: null, error: null });
    expect(await obtenerEvidencia(cliente, 'e9')).toBeNull();
  });

  it('acepta el consentimiento como objeto', async () => {
    const { cliente } = clienteFalso({
      data: { ...FILA, consentimiento: { incluye_menores: false, creado_en: '2026-10-09T15:00:01Z' } },
      error: null,
    });
    expect((await obtenerEvidencia(cliente, 'e1'))?.consentimiento?.incluyeMenores).toBe(false);
  });
});

describe('tipoArchivo', () => {
  it('clasifica imagen, video, PDF y el resto', () => {
    expect(tipoArchivo('image/webp')).toBe('imagen');
    expect(tipoArchivo('video/mp4')).toBe('video');
    expect(tipoArchivo('application/pdf')).toBe('pdf');
    expect(tipoArchivo('application/zip')).toBe('otro');
  });
});
