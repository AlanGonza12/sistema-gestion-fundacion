import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database.types';
import { ESTADOS_ORGANIZACION } from '@/lib/constants';
import { actualizarConVersion, ConflictoEdicionError } from '@/lib/concurrencia';
import type { OrganizacionInput, OrganizacionUpdateInput } from './schemas';

/**
 * MODULO DE EJEMPLO - capa de ESCRITURA.
 *
 * La entrada ya viene validada por schemas.ts (la Action ejecuta el parse).
 * La auditoria (RF64) NO se escribe desde aqui: la generan triggers en
 * PostgreSQL, de modo que ninguna ruta pueda saltarsela por olvido (RF96).
 */

type Client = SupabaseClient<Database>;

export const MENSAJE_SIN_PERMISO = 'No tiene permiso para modificar Organizaciones de este país.';
export const MENSAJE_HISTORICA = 'Una Organización histórica no se modifica; primero hay que reactivarla (RF25).';

/**
 * Traduce el error de la base a un mensaje para la persona. El detalle
 * tecnico queda en el log del servidor, no en la pantalla.
 */
function errorLegible(error: PostgrestError, accion: string): Error {
  console.error(`[organizaciones] No se pudo ${accion}:`, error);
  if (error.code === '42501') return new Error(MENSAJE_SIN_PERMISO);
  // Trigger de 0026: la historica solo admite reactivarse.
  if (error.code === 'P0001') return new Error(MENSAJE_HISTORICA);
  return new Error(`No se pudo ${accion} la Organización.`);
}

/**
 * Un UPDATE que RLS no deja ver afecta cero filas y no devuelve error. Sin
 * esta comprobacion la interfaz informaria exito sin haber cambiado nada.
 */
function exigirFila<T>(filas: T[] | null): T {
  const fila = filas?.[0];
  if (!fila) throw new Error(MENSAJE_SIN_PERMISO);
  return fila;
}

export async function crearOrganizacion(supabase: Client, input: OrganizacionInput) {
  const { data, error } = await supabase
    .from('organizaciones')
    .insert({
      nombre: input.nombre,
      representante: input.representante,

      // Contactos con tipo y titular (RF22). Se guardan como JSON porque el
      // titular es parte del dato, no un campo aparte.
      telefono: input.telefono,
      correo: input.correo,
      redes_sociales: input.redesSociales,

      pais_id: input.paisId,
      region: input.region,
      comuna: input.comuna,
      direccion: input.direccion,

      tipo: input.tipo,
      tipo_otro: input.tipoOtro ?? null,

      publico_objetivo: input.publicoObjetivo,
      beneficiarios_atendidos: input.beneficiariosAtendidos,
      descripcion: input.descripcion,
      objetivos_acordados: input.objetivosAcordados ?? null,

      estado: input.estado ?? ESTADOS_ORGANIZACION.ACTIVA,
    })
    .select('id')
    .single();

  if (error) throw errorLegible(error, 'inscribir');
  return data;
}

/**
 * Edicion de la ficha (RF25), incluido reemplazar una marca "No posee" por
 * el dato real (RF23) y actualizar los objetivos acordados (RF75).
 *
 * El pais y el estado no se cambian por aqui: el pais lo fija la
 * inscripcion y el estado tiene sus propias operaciones (RF26).
 */
export async function actualizarOrganizacion(
  supabase: Client,
  input: OrganizacionUpdateInput
) {
  const { id, version, ...campos } = input;

  // Los nombres del esquema Zod van en camelCase y las columnas en
  // snake_case; el mapeo se hace explicito en vez de confiar en un cast.
  // Los contactos (RF22, RF23) son objetos y se guardan como jsonb.
  const cambios: Database['public']['Tables']['organizaciones']['Update'] = {
    nombre: campos.nombre,
    representante: campos.representante,
    telefono: campos.telefono as NonNullable<Json> | undefined,
    correo: campos.correo as NonNullable<Json> | undefined,
    redes_sociales: campos.redesSociales as NonNullable<Json> | undefined,
    region: campos.region,
    comuna: campos.comuna,
    direccion: campos.direccion,
    tipo: campos.tipo,
    // Al dejar de ser "Otra", la especificacion anterior ya no aplica.
    tipo_otro: campos.tipo === undefined ? undefined : (campos.tipoOtro ?? null),
    publico_objetivo: campos.publicoObjetivo,
    beneficiarios_atendidos: campos.beneficiariosAtendidos,
    descripcion: campos.descripcion,
    objetivos_acordados: campos.objetivosAcordados,
  };

  // Un campo ausente en la edicion parcial no debe pisar el valor actual.
  for (const clave of Object.keys(cambios) as (keyof typeof cambios)[]) {
    if (cambios[clave] === undefined) delete cambios[clave];
  }

  // RNF22: guarda solo si la fila sigue en la version que leyo quien edita.
  try {
    await actualizarConVersion(supabase, 'organizaciones', id, version, cambios);
  } catch (error) {
    if (error instanceof ConflictoEdicionError) throw error;
    // Error de la base (permiso, trigger de 0026): mismo mensaje que el resto.
    if (typeof error === 'object' && error !== null && 'code' in error) {
      throw errorLegible(error as PostgrestError, 'guardar');
    }
    throw error;
  }
}

/**
 * Archivo historico (RF26, HU10).
 *
 * La Organizacion deja de figurar entre las activas y de contar en el
 * Dashboard, pero conserva Planes, Acciones, Actas, Compromisos, Indicadores,
 * Evidencias y Donaciones. Nunca se elimina fisicamente (RNF26).
 */
export async function archivarOrganizacion(supabase: Client, id: string) {
  const { data, error } = await supabase
    .from('organizaciones')
    .update({ estado: ESTADOS_ORGANIZACION.HISTORICA, archivada_en: new Date().toISOString() })
    .eq('id', id)
    .eq('estado', ESTADOS_ORGANIZACION.ACTIVA)
    .select('id');

  if (error) throw errorLegible(error, 'archivar');
  exigirFila(data);
}

/** Reactivacion, previa confirmacion en la interfaz (RF26, HU10). */
export async function reactivarOrganizacion(supabase: Client, id: string) {
  const { data, error } = await supabase
    .from('organizaciones')
    .update({ estado: ESTADOS_ORGANIZACION.ACTIVA, archivada_en: null })
    .eq('id', id)
    .eq('estado', ESTADOS_ORGANIZACION.HISTORICA)
    .select('id');

  if (error) throw errorLegible(error, 'reactivar');
  exigirFila(data);
}
