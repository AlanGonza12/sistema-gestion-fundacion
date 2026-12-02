import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database.types';
import type {
  ActualizarProgramaInput,
  CambiarEstadoProgramaInput,
  CrearProgramaInput,
  LineaProgramaInput,
} from './schemas';

type Client = SupabaseClient<Database>;

function serializarLineas(lineas: LineaProgramaInput[]): Json {
  return lineas.map((linea, indice) => ({
    ...(linea.id ? { id: linea.id } : {}),
    nombre: linea.nombre,
    resultadoEsperado: linea.resultadoEsperado,
    orden: indice + 1,
  }));
}

async function subirImagen(
  supabase: Client,
  programaId: string,
  imagen: File | undefined
): Promise<{ url: string; ruta: string } | null> {
  if (!imagen) return null;
  const ruta = `${programaId}/${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage.from('programas').upload(ruta, imagen, {
    contentType: 'image/webp',
    upsert: false,
  });
  if (error) throw new Error('No se pudo guardar la imagen del Programa');
  return { ruta, url: supabase.storage.from('programas').getPublicUrl(ruta).data.publicUrl };
}

async function guardar(
  supabase: Client,
  id: string,
  input: CrearProgramaInput | ActualizarProgramaInput
): Promise<string> {
  const imagen = await subirImagen(supabase, id, input.imagen);
  const { data, error } = await supabase.rpc('guardar_programa', {
    p_id: id,
    p_nombre: input.nombre,
    p_objetivo_general: input.objetivoGeneral,
    p_objetivos_especificos: input.objetivosEspecificos,
    p_descripcion: input.descripcion,
    p_resultados_esperados: input.resultadosEsperados,
    p_referencias_ods_esg: input.referenciasOdsEsg,
    p_imagen_url: imagen?.url ?? '',
    p_lineas: serializarLineas(input.lineas),
  });

  if (error || !data) {
    if (imagen) await supabase.storage.from('programas').remove([imagen.ruta]);
    console.error('[programas] No se pudo guardar:', error);
    if (error?.code === '23505') throw new Error('Ya existe un Programa con ese nombre');
    throw new Error(error?.message ?? 'No se pudo guardar el Programa');
  }
  return data;
}

export async function crearPrograma(supabase: Client, input: CrearProgramaInput) {
  return guardar(supabase, crypto.randomUUID(), input);
}

export async function actualizarPrograma(supabase: Client, input: ActualizarProgramaInput) {
  return guardar(supabase, input.id, input);
}

export async function cambiarEstadoPrograma(
  supabase: Client,
  input: CambiarEstadoProgramaInput
) {
  const { data, error } = await supabase
    .from('programas')
    .update({ estado: input.estado, actualizado_en: new Date().toISOString() })
    .eq('id', input.id)
    .select('id, estado')
    .single();

  if (error) throw new Error('No se pudo cambiar el estado del Programa');
  return data;
}
