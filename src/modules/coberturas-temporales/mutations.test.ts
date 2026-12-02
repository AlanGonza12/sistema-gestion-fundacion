import { describe, expect, it, vi } from 'vitest';
import { otorgarCobertura, extenderCobertura, revocarCobertura, validarExtension } from './mutations';
import type { CoberturaTemporal } from './schemas';

const actual = {
  id: '10000000-0000-4000-8000-000000000001',
  coordinador_id: '10000000-0000-4000-8000-000000000002',
  pais_id: '10000000-0000-4000-8000-000000000003',
  motivo: 'Ausencia',
  desde: '2026-09-20',
  hasta: '2026-09-25',
  hasta_anterior: null,
  revocada_en: null,
  otorgada_por: '10000000-0000-4000-8000-000000000004',
  creado_en: '2026-09-20T12:00:00Z',
} satisfies CoberturaTemporal;

describe('extension de cobertura', () => {
  it('solo permite mover hacia adelante una cobertura vigente', () => {
    expect(() => validarExtension(actual, '2026-09-26', '2026-09-23')).not.toThrow();
    expect(() => validarExtension(actual, '2026-09-25', '2026-09-23')).toThrow();
    expect(() => validarExtension(actual, '2026-09-24', '2026-09-23')).toThrow();
  });

  it('rechaza coberturas futuras, caducadas o revocadas', () => {
    expect(() => validarExtension(actual, '2026-09-30', '2026-09-19')).toThrow();
    expect(() => validarExtension(actual, '2026-09-30', '2026-09-26')).toThrow();
    expect(() => validarExtension(
      { ...actual, revocada_en: '2026-09-21T12:00:00Z' },
      '2026-09-30',
      '2026-09-23'
    )).toThrow();
  });
});

/* ------------------------------------------------------------------ */
/* Helpers para mocks de Supabase                                      */
/* ------------------------------------------------------------------ */

const ID_COB = '10000000-0000-4000-8000-000000000001';
const ID_COORD = '10000000-0000-4000-8000-000000000002';
const ID_PAIS = '10000000-0000-4000-8000-000000000003';
const ID_OTRO_PAIS = '20000000-0000-4000-8000-000000000003';
const ID_ADM = '10000000-0000-4000-8000-000000000004';

const coberturaVigente: CoberturaTemporal = {
  id: ID_COB,
  coordinador_id: ID_COORD,
  pais_id: ID_OTRO_PAIS,
  motivo: 'Vacaciones',
  desde: '2026-01-01',
  hasta: '2026-12-31',
  hasta_anterior: null,
  revocada_en: null,
  otorgada_por: ID_ADM,
  creado_en: '2026-01-01T12:00:00Z',
};

/** Fila de zona horaria adjunta a la cobertura (maybeSingle) */
const coberturaConZona = { ...coberturaVigente, pais: { zona_horaria: 'UTC' } };

/**
 * Crea un cliente Supabase con tablas configurables.
 * Cada llamada a `.from(tabla)` devuelve un builder cuya ejecución
 * resuelve con el valor indicado en `respuestas`.
 */
function mkClient(respuestas: Record<string, { data: unknown; error: unknown }> = {}) {
  const builders: Record<string, unknown> = {};

  const makeBuilder = (tabla: string) => {
    const res = respuestas[tabla] ?? { data: null, error: null };
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'is', 'insert', 'update', 'order', 'maybeSingle', 'single']) {
      builder[m] = (..._args: unknown[]) => builder;
    }
    // Permite tanto await directo como then-able
    builder.then = (cb: (v: unknown) => unknown) => Promise.resolve(res).then(cb);
    builder.maybeSingle = () => Promise.resolve(res);
    builder.single = () => Promise.resolve(res);
    builders[tabla] = builder;
    return builder;
  };

  return {
    from: vi.fn((tabla: string) => makeBuilder(tabla)),
  } as any;
}

/* ------------------------------------------------------------------ */
/* otorgarCobertura                                                    */
/* ------------------------------------------------------------------ */

describe('otorgarCobertura', () => {
  const inputValido = {
    coordinadorId: ID_COORD,
    paisId: ID_OTRO_PAIS,
    motivo: 'Cobertura por ausencia',
    desde: '2026-09-20',
    hasta: '2026-09-30',
  };

  it('rechaza cuando el coordinador no existe o está inactivo', async () => {
    const client = mkClient({
      perfiles: { data: null, error: null },
      paises: { data: { id: ID_OTRO_PAIS }, error: null },
      cobertura_temporal: { data: coberturaVigente, error: null },
    });
    await expect(otorgarCobertura(client, inputValido, ID_ADM))
      .rejects.toThrow('Coordinador activo');
  });

  it('rechaza cuando el pais adicional es igual al país principal del coordinador', async () => {
    const client = mkClient({
      perfiles: { data: { id: ID_COORD, rol: 'coordinador', pais_id: ID_OTRO_PAIS, activo: true }, error: null },
      paises: { data: { id: ID_OTRO_PAIS }, error: null },
      cobertura_temporal: { data: coberturaVigente, error: null },
    });
    await expect(otorgarCobertura(client, inputValido, ID_ADM))
      .rejects.toThrow('distinto del país principal');
  });

  it('rechaza cuando el país adicional no existe o no está activo', async () => {
    const client = mkClient({
      perfiles: { data: { id: ID_COORD, rol: 'coordinador', pais_id: ID_PAIS, activo: true }, error: null },
      paises: { data: null, error: null },
      cobertura_temporal: { data: coberturaVigente, error: null },
    });
    await expect(otorgarCobertura(client, inputValido, ID_ADM))
      .rejects.toThrow('país activo');
  });

  it('traduce código 42501 a mensaje comprensible de permisos', async () => {
    const client = mkClient({
      perfiles: { data: { id: ID_COORD, rol: 'coordinador', pais_id: ID_PAIS, activo: true }, error: null },
      paises: { data: { id: ID_OTRO_PAIS }, error: null },
      cobertura_temporal: { data: null, error: { code: '42501' } },
    });
    await expect(otorgarCobertura(client, inputValido, ID_ADM))
      .rejects.toThrow('Solo el Administrador');
  });

  it('traduce código 23505 a mensaje de conflicto de cobertura vigente', async () => {
    const client = mkClient({
      perfiles: { data: { id: ID_COORD, rol: 'coordinador', pais_id: ID_PAIS, activo: true }, error: null },
      paises: { data: { id: ID_OTRO_PAIS }, error: null },
      cobertura_temporal: { data: null, error: { code: '23505' } },
    });
    await expect(otorgarCobertura(client, inputValido, ID_ADM))
      .rejects.toThrow('cobertura vigente');
  });
});

/* ------------------------------------------------------------------ */
/* extenderCobertura                                                   */
/* ------------------------------------------------------------------ */

describe('extenderCobertura', () => {
  it('rechaza cuando la cobertura no existe', async () => {
    const client = mkClient({
      cobertura_temporal: { data: null, error: { message: 'not found' } },
    });
    await expect(extenderCobertura(client, { id: ID_COB, hasta: '2026-10-10' }))
      .rejects.toThrow('No se encontró la cobertura');
  });

  it('rechaza extender con nuevo hasta igual al actual', async () => {
    const client = mkClient({
      cobertura_temporal: { data: coberturaConZona, error: null },
    });
    await expect(extenderCobertura(client, { id: ID_COB, hasta: '2026-12-31' }))
      .rejects.toThrow('posterior al actual');
  });

  it('rechaza extender una cobertura ya revocada', async () => {
    const revocada = { ...coberturaConZona, revocada_en: '2026-09-21T00:00:00Z' };
    const client = mkClient({
      cobertura_temporal: { data: revocada, error: null },
    });
    await expect(extenderCobertura(client, { id: ID_COB, hasta: '2026-10-10' }))
      .rejects.toThrow('vigente');
  });
});

/* ------------------------------------------------------------------ */
/* revocarCobertura                                                    */
/* ------------------------------------------------------------------ */

describe('revocarCobertura', () => {
  it('rechaza revocar una cobertura ya caducada', async () => {
    // hasta < hoy → caducada
    const caducada = { ...coberturaConZona, hasta: '2026-01-01' };
    const client = mkClient({
      cobertura_temporal: { data: caducada, error: null },
    });
    await expect(revocarCobertura(client, { id: ID_COB }))
      .rejects.toThrow('caducó o fue revocada');
  });

  it('rechaza revocar una cobertura ya revocada', async () => {
    const revocada = { ...coberturaConZona, revocada_en: '2026-09-21T00:00:00Z' };
    const client = mkClient({
      cobertura_temporal: { data: revocada, error: null },
    });
    await expect(revocarCobertura(client, { id: ID_COB }))
      .rejects.toThrow('caducó o fue revocada');
  });

  it('rechaza cuando la cobertura no existe', async () => {
    const client = mkClient({
      cobertura_temporal: { data: null, error: { message: 'not found' } },
    });
    await expect(revocarCobertura(client, { id: ID_COB }))
      .rejects.toThrow('No se encontró la cobertura');
  });
});
