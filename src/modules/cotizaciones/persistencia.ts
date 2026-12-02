import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { z } from 'zod';
import { ErrorCotizaciones } from './errores';
import { filtrosBandejaSchema, detalleCotizacionSchema, estadosCotizacion } from './schemas';
import { cotizacionAdministrativaSchema, filtrosCotizacionSchema, organizacionCotizacionSchema, productoCotizacionSchema, solicitudCarritoSchema, solicitudCotizacionSchema, type SolicitudCarritoInput, type SolicitudCotizacionInput } from './schemas';

type Cliente = SupabaseClient<Database>;
type RespuestaRpc = { data: unknown; error: { message?: string; code?: string } | null };

async function rpc(cliente: Cliente, funcion: string, parametros: Record<string, unknown>): Promise<unknown> {
  let resultado: RespuestaRpc;
  try {
    resultado = await (cliente as unknown as { rpc: (nombre: string, args: Record<string, unknown>) => Promise<RespuestaRpc> }).rpc(funcion, parametros);
  } catch {
    throw new ErrorCotizaciones('No se pudo conectar con cotizaciones. Intenta más tarde.', 503);
  }
  if (resultado.error) {
    switch (resultado.error.code) {
      case '42501': throw new ErrorCotizaciones('No tienes permiso para realizar esta operación.', 403);
      case '22023': throw new ErrorCotizaciones('Los datos de la solicitud no son válidos. Revísalos e intenta nuevamente.', 400);
      case 'P0002': throw new ErrorCotizaciones('La cotización no está disponible.', 404);
      default: throw new ErrorCotizaciones('No se pudo completar la operación de cotizaciones. Intenta más tarde.', 503);
    }
  }
  return resultado.data;
}

export async function listarOrganizacionesCotizacion(cliente: Cliente) {
  const datos = await rpc(cliente, 'listar_organizaciones_cotizacion', {});
  const validado = zArray(organizacionCotizacionSchema, datos);
  return validado;
}

export async function listarProductosCotizacion(cliente: Cliente, paisId?: string) {
  const datos = await rpc(cliente, 'listar_productos_cotizacion', { p_pais_id: paisId ?? null });
  return zArray(productoCotizacionSchema, datos);
}

export async function crearSolicitudCotizacion(cliente: Cliente, input: SolicitudCotizacionInput) {
  const datos = solicitudCotizacionSchema.parse(input);
  const respuesta = await rpc(cliente, 'solicitar_cotizacion', {
    p_organizacion_id: datos.organizacionId ?? null, p_pais_id: datos.paisId,
    p_remitente_nombre: datos.remitenteNombre, p_remitente_email: datos.remitenteEmail,
    p_remitente_telefono: datos.remitenteTelefono ?? null, p_producto: datos.producto,
    p_mensaje: datos.mensaje, p_cantidad_estimada: datos.cantidadEstimada ?? null,
  });
  const objeto = zObject(respuesta);
  if (typeof objeto.id !== 'string' || typeof objeto.paisCodigo !== 'string') throw new ErrorCotizaciones('Respuesta inválida del servidor.', 503);
  return { id: objeto.id, paisCodigo: objeto.paisCodigo };
}

export async function crearSolicitudCarrito(cliente: Cliente, input: SolicitudCarritoInput) {
  const datos = solicitudCarritoSchema.parse(input);
  const respuesta = zObject(await rpc(cliente, 'solicitar_cotizacion_carrito', {
    p_pais_id: datos.paisId, p_items: datos.items, p_remitente_nombre: datos.remitenteNombre,
    p_remitente_email: datos.remitenteEmail, p_remitente_telefono: datos.remitenteTelefono ?? null, p_mensaje: datos.mensaje,
  }));
  if (typeof respuesta.id !== 'string' || typeof respuesta.paisCodigo !== 'string' || typeof respuesta.resumen !== 'string') throw new ErrorCotizaciones('Respuesta inválida del servidor.', 503);
  return { id: respuesta.id, paisCodigo: respuesta.paisCodigo, resumen: respuesta.resumen, cantidad: Number(respuesta.cantidad ?? 0) };
}

function mapearCotizacion(row: Record<string, unknown>) {
  return validarRespuesta(cotizacionAdministrativaSchema, {
    id: row.id, organizacionId: row.organizacion_id, organizacionNombre: row.organizacion_nombre,
    paisId: row.pais_id, paisCodigo: row.pais_codigo, paisNombre: row.pais_nombre,
    remitenteNombre: row.remitente_nombre, remitenteEmail: row.remitente_email, remitenteTelefono: row.remitente_telefono,
    producto: row.producto, mensaje: row.mensaje, cantidadEstimada: row.cantidad_estimada,
    estado: row.estado, gestionadaPor: row.gestionada_por, gestionadaPorNombre: row.gestionada_por_nombre,
    creadoEn: row.creado_en, actualizadoEn: row.actualizado_en, eliminadoEn: row.eliminado_en,
  });
}

export async function consultarBandejaCotizaciones(cliente: Cliente, entrada: unknown) {
  const filtros = filtrosBandejaSchema.parse(entrada);
  const datos = zObject(await rpc(cliente, 'consultar_bandeja_cotizaciones', {
    p_estado: filtros.estado ?? null, p_pais_id: filtros.paisId ?? null,
    p_busqueda: filtros.busqueda || null, p_pagina: filtros.pagina,
  }));
  const meta = validarRespuesta(z.object({ total: z.number().int().nonnegative(), hayMas: z.boolean(),
    porEstado: z.object(Object.fromEntries(estadosCotizacion.map(e => [e, z.number().int().nonnegative()]))),
  }), datos);
  if (!Array.isArray(datos.solicitudes)) throw new ErrorCotizaciones('Respuesta inválida del servidor.', 503);
  const solicitudes = datos.solicitudes.map((fila: unknown) => {
    const row = zObject(fila);
    return { ...mapearCotizacion(row), detalles: validarRespuesta(z.array(detalleCotizacionSchema), row.detalles) };
  });
  return { ...meta, solicitudes };
}

export async function listarCotizaciones(cliente: Cliente, entrada: unknown) {
  const filtros = filtrosCotizacionSchema.parse(entrada);
  const datos = zObject(await rpc(cliente, 'listar_cotizaciones', {
    p_estado: filtros.estado ?? null, p_pais_id: filtros.paisId ?? null, p_pagina: filtros.pagina, p_limite: 20,
  }));
  if (!Array.isArray(datos.solicitudes) || typeof datos.hayMas !== 'boolean') throw new ErrorCotizaciones('Respuesta inválida del servidor.', 503);
  const filas = datos.solicitudes.map((row: unknown) => mapearCotizacion(zObject(row)));
  return { solicitudes: filas, hayMas: datos.hayMas };
}

export async function actualizarCotizacion(cliente: Cliente, id: string, estado: string) {
  const respuesta = await rpc(cliente, 'actualizar_cotizacion', { p_cotizacion_id: id, p_estado: estado });
  if (respuesta !== true) throw new ErrorCotizaciones('No se pudo actualizar la cotización.', 503);
  return { ok: true as const };
}

function validarRespuesta<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const resultado = schema.safeParse(value);
  if (!resultado.success) throw new ErrorCotizaciones('Respuesta inválida del servidor.', 503);
  return resultado.data;
}

function zArray<T extends z.ZodType>(schema: T, value: unknown): z.output<T>[] {
  return validarRespuesta(z.array(schema), value);
}

function zObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ErrorCotizaciones('Respuesta inválida del servidor.', 503);
  return value as Record<string, unknown>;
}
