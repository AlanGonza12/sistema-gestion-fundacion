import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { actualizarConVersion, ConflictoEdicionError } from '@/lib/concurrencia';
import type { CrearSolicitudPrivacidadInput, ResolverSolicitudPrivacidadInput } from './schemas';

type Client = SupabaseClient<Database>;

function errorSolicitud(error: unknown): Error {
  if (error instanceof ConflictoEdicionError) return error;
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === '42501') return new Error('No tienes permiso para gestionar esta solicitud.');
  if (code === '23514') return new Error('La solicitud no cumple las reglas requeridas.');
  if (error instanceof Error) return error;
  return new Error('No se pudo guardar la solicitud de datos personales.');
}

async function validarResponsable(supabase: Client, responsableId: string | null) {
  if (!responsableId) return;
  const { data, error } = await supabase.from('perfiles')
    .select('id,rol,activo').eq('id', responsableId).maybeSingle();
  if (error || !data || !data.activo || !['administrador', 'coordinador'].includes(data.rol)) {
    throw new Error('La persona responsable debe ser personal interno activo.');
  }
}

export async function crearSolicitudPrivacidad(
  supabase: Client,
  input: CrearSolicitudPrivacidadInput,
  registradaPor: string,
) {
  await validarResponsable(supabase, input.responsableId);
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .from('solicitudes_datos_personales')
    .insert({
      tipo: input.tipo,
      solicitante: input.solicitante,
      datos_afectados: input.datosAfectados,
      detalle: input.detalle,
      pais_id: input.paisId,
      responsable_id: input.responsableId,
      registrada_por: registradaPor,
    })
    .select('id,version')
    .single();
  if (error || !data) throw errorSolicitud(error);
  return data as { id: string; version: number };
}

export async function resolverSolicitudPrivacidad(
  supabase: Client,
  input: ResolverSolicitudPrivacidadInput,
) {
  await validarResponsable(supabase, input.responsableId);
  try {
    const version = await actualizarConVersion(
      supabase,
      'solicitudes_datos_personales',
      input.id,
      input.version,
      {
        estado: input.estado,
        resolucion: input.resolucion,
        responsable_id: input.responsableId,
      },
    );
    return { id: input.id, version };
  } catch (error) {
    throw errorSolicitud(error);
  }
}
