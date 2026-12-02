import { z } from 'zod';
import { serializarListado, serializarRegistro } from '@/modules/visibilidad/contratos';
import { consultaInvitadoSchema, filtrosInvitadosSchema, listadoAdministrativoSchema } from './schemas';
import { resultadoRpcInvitados, type ClienteInvitados } from './persistencia';
import { secretoInvitadoSchema } from './schemas';

const paisSchema = z.object({ id: z.uuid(), codigo: z.string(), nombre: z.string() });
const paginaSchema = z.object({ datos: z.array(z.unknown()).max(20), hayMas: z.boolean() });

export async function listarSolicitudesInvitado(cliente: ClienteInvitados, input: unknown) {
  const filtros = filtrosInvitadosSchema.parse(input);
  return resultadoRpcInvitados(cliente.rpc('listar_solicitudes_invitado', {
    p_estado: filtros.estado, p_pagina: filtros.pagina,
  }), listadoAdministrativoSchema);
}

export async function listarPaisesInvitado(cliente: ClienteInvitados) {
  const { data, error } = await cliente.from('paises').select('id,codigo,nombre').eq('activo', true).order('nombre');
  if (error) throw new Error('No se pudo consultar el listado de países.');
  return z.array(paisSchema).parse(data);
}

/** RF12/RF70: RPC proyectado + DTO compartido; nunca SELECT * sobre datos de gestión. */
export async function consultarRegistrosInvitado(cliente: ClienteInvitados, secreto: string, input: unknown) {
  const filtros = consultaInvitadoSchema.parse(input);
  const pagina = await resultadoRpcInvitados(cliente.rpc('consultar_registros_invitado', {
    p_sesion: secretoInvitadoSchema.parse(secreto), p_categoria: filtros.categoria,
    p_pais_id: filtros.paisId, p_organizacion_id: filtros.organizacionId,
    p_plan_id: filtros.planId, p_pagina: filtros.pagina,
  }), paginaSchema);
  if (filtros.categoria === 'organizaciones') {
    return { categoria: 'organizaciones' as const, hayMas: pagina.hayMas, datos: pagina.datos.map((fila) => ({
      ...serializarRegistro('invitado', 'organizacion_identificacion', fila),
      ...serializarRegistro('invitado', 'organizacion_descripcion', fila),
    })) };
  }
  return { categoria: 'planes' as const, hayMas: pagina.hayMas,
    datos: serializarListado('invitado', 'planes', pagina.datos) };
}

export async function consultarResumenInvitado(cliente: ClienteInvitados, secreto: string, paisId: string) {
  return resultadoRpcInvitados(cliente.rpc('resumen_consulta_invitado', {
    p_sesion: secretoInvitadoSchema.parse(secreto), p_pais_id: z.uuid().parse(paisId),
  }), z.object({ organizaciones: z.number().int().nonnegative(), planes: z.number().int().nonnegative(),
    beneficiarios: z.number().int().nonnegative() }));
}
