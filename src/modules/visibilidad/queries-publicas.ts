import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database.types';

// S5-T09: extensión local hasta que Diego regenere el archivo común de tipos.
export type DatabasePublico = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Functions'> & {
    Functions: Database['public']['Functions'] & {
      catalogo_institucional_publico: { Args: Record<string, never>; Returns: Json };
      cifras_publicas: { Args: Record<string, never>; Returns: {
        pais: Json; organizaciones: number; beneficiarios: number; accionesEjecutadas: number;
      }[] };
      listar_multimedia_publica: { Args: { p_despues?: string; p_limite?: number }; Returns: {
        id: string; tipoArchivo: string;
      }[] };
    };
  };
};
export type ClientePublico = SupabaseClient<DatabasePublico>;

export async function consultarCifrasPublicas(cliente: ClientePublico) {
  const { data, error } = await cliente.rpc('cifras_publicas');
  if (error) throw error;
  return data;
}

export async function consultarMultimediaPublica(cliente: ClientePublico, despues?: string, limite = 24) {
  const { data, error } = await cliente.rpc('listar_multimedia_publica', {
    p_despues: despues, p_limite: limite,
  });
  if (error) throw error;
  return data;
}
