import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { actualizarCotizacion, consultarBandejaCotizaciones, crearSolicitudCotizacion, listarCotizaciones, listarOrganizacionesCotizacion, listarProductosCotizacion } from './persistencia';

function clienteRpc(data: unknown = null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc, cliente: { rpc } as unknown as SupabaseClient<Database> };
}

describe('persistencia de cotizaciones: errores públicos', () => {
  const porEstado = { solicitada: 21, en_gestion: 2, cotizada: 0, cerrada: 1, rechazada: 0 };
  it('consulta búsqueda y conteos en el servidor conservando territorio, estado y página', async () => {
    const { cliente, rpc } = clienteRpc({ solicitudes: [], total: 21, hayMas: true, porEstado });
    const paisId = '56000000-0000-4000-8000-000000000001';
    expect(await consultarBandejaCotizaciones(cliente, { busqueda: '  Persona  ', paisId, estado: 'solicitada', pagina: 2 })).toEqual({ solicitudes: [], total: 21, hayMas: true, porEstado });
    expect(rpc).toHaveBeenCalledWith('consultar_bandeja_cotizaciones', { p_busqueda: 'Persona', p_pais_id: paisId, p_estado: 'solicitada', p_pagina: 2 });
  });
  it.each([{ total: -1, hayMas: false, porEstado, solicitudes: [] }, { total: 0, hayMas: false, porEstado: {}, solicitudes: [] }, { total: 0, hayMas: false, porEstado, solicitudes: [null] }])('rechaza conteos o detalle malformados sin ocultar el fallo', async data => {
    await expect(consultarBandejaCotizaciones(clienteRpc(data).cliente, {})).rejects.toMatchObject({ status: 503 });
  });
  it('rechaza búsquedas enormes y páginas fuera de rango antes de llamar al servidor', async () => {
    const { cliente, rpc } = clienteRpc();
    await expect(consultarBandejaCotizaciones(cliente, { busqueda: 'x'.repeat(201) })).rejects.toThrow();
    await expect(consultarBandejaCotizaciones(cliente, { pagina: 1000001 })).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
  it.each(['PGRST202', '08006', '57014', 'XX000', undefined])('devuelve 503 sin detalle interno ante %s', async (code) => {
    const { cliente } = clienteRpc(null, { code, message: 'detalle SQL interno', details: 'datos internos', hint: 'ruta interna' });
    await expect(listarOrganizacionesCotizacion(cliente)).rejects.toMatchObject({ status: 503, message: 'No se pudo completar la operación de cotizaciones. Intenta más tarde.' });
  });

  it.each([['42501', 403], ['22023', 400], ['P0002', 404]])('traduce %s sin reenviar mensajes del servidor', async (code, status) => {
    const { cliente } = clienteRpc(null, { code, message: 'detalle SQL interno' });
    const error = await actualizarCotizacion(cliente, 'id', 'cerrada').catch((fallo: unknown) => fallo);
    expect(error).toMatchObject({ status });
    expect(String(error)).not.toContain('detalle SQL interno');
  });

  it('convierte rechazos del transporte en 503', async () => {
    const { cliente, rpc } = clienteRpc();
    rpc.mockRejectedValue(new Error('detalle de red interno'));
    await expect(listarProductosCotizacion(cliente)).rejects.toMatchObject({ status: 503, message: 'No se pudo conectar con cotizaciones. Intenta más tarde.' });
  });

  it.each([null, {}, [{ id: 'dato interno inválido' }]])('clasifica el catálogo malformado como fallo de servidor', async (data) => {
    await expect(listarOrganizacionesCotizacion(clienteRpc(data).cliente)).rejects.toMatchObject({ status: 503, message: 'Respuesta inválida del servidor.' });
  });

  it.each([{ hayMas: false }, { solicitudes: [null], hayMas: false }, { solicitudes: [], hayMas: 'no' }, { solicitudes: [{ cantidad_estimada: 'NaN' }], hayMas: false }])('rechaza listados malformados en vez de ocultar filas', async (data) => {
    await expect(listarCotizaciones(clienteRpc(data).cliente, {})).rejects.toMatchObject({ status: 503, message: 'Respuesta inválida del servidor.' });
  });

  it('no transforma errores de entrada en fallos de servidor ni llama a la RPC', async () => {
    const { cliente, rpc } = clienteRpc();
    await expect(crearSolicitudCotizacion(cliente, { paisId: 'inválido' } as never)).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('conserva las respuestas válidas y los filtros enviados al servidor', async () => {
    const { cliente, rpc } = clienteRpc({ solicitudes: [], hayMas: false });
    expect(await listarCotizaciones(cliente, { estado: 'cerrada', pagina: 2 })).toEqual({ solicitudes: [], hayMas: false });
    expect(rpc).toHaveBeenCalledWith('listar_cotizaciones', { p_estado: 'cerrada', p_pais_id: null, p_pagina: 2, p_limite: 20 });
  });
});
