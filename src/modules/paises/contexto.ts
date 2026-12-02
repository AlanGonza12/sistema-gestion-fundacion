import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

type Client = SupabaseClient<Database>;

/**
 * Pais consultado en la sesion (RF18, RNF27).
 *
 * Vive en una cookie y no en la URL: RNF27 pide recordarlo al navegar entre
 * pestanas durante la sesion, y una pestana nueva no hereda los parametros de
 * la anterior. Los filtros de busqueda y programa, que si pertenecen a una
 * vista, viajan en la URL (src/lib/contexto.ts).
 */
export const PAIS_ACTIVO_COOKIE = 'fge_pais_activo';

/**
 * Pais que ofrece el selector.
 *
 * La lectura es multipais (RF05c, HU08): el selector ofrece todos los paises
 * activos, y `puedeEscribir` solo decide como se marca cada uno. Ofrecer
 * unicamente los paises con escritura dejaba a un Coordinador de Chile sin
 * forma de consultar Argentina, que es lo que exige el Gate 1.
 */
export interface PaisConsultable {
  id: string;
  codigo: string;
  nombre: string;
  zonaHoraria: string;
  /** Pais asignado al Coordinador. */
  esPrincipal: boolean;
  /** Pais asignado, cobertura temporal vigente o Administrador (RNF38). */
  puedeEscribir: boolean;
}

type FilaPais = { id: string; codigo: string; nombre: string; zona_horaria: string };
type FilaOperable = { id: string; es_principal: boolean };

/**
 * Cruza los paises activos con los que la cuenta puede operar hoy.
 *
 * `paises_operables()` (0023) evalua las coberturas con la fecha local de
 * cada pais y es la misma regla que aplica puede_escribir_pais() en RLS; aqui
 * no se reimplementa, solo se usa para marcar.
 */
export function combinarPaises(
  activos: readonly FilaPais[],
  operables: readonly FilaOperable[]
): PaisConsultable[] {
  const porId = new Map(operables.map((o) => [o.id, o]));

  return activos
    .map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      zonaHoraria: p.zona_horaria,
      esPrincipal: porId.get(p.id)?.es_principal ?? false,
      puedeEscribir: porId.has(p.id),
    }))
    .sort((a, b) => Number(b.esPrincipal) - Number(a.esPrincipal) || a.nombre.localeCompare(b.nombre, 'es'));
}

/**
 * Pais con que se abre la vista.
 *
 * Gana el elegido en el selector si sigue activo; si no, el pais asignado,
 * sin pedir que se elija (HU08); y para el Administrador, que no tiene pais
 * asignado, el primero de la lista.
 */
export function seleccionarPaisActivo(
  paises: readonly { id: string }[],
  solicitado: string | undefined,
  paisPrincipalId: string | null
): string | null {
  if (solicitado && paises.some((pais) => pais.id === solicitado)) return solicitado;
  if (paisPrincipalId && paises.some((pais) => pais.id === paisPrincipalId)) {
    return paisPrincipalId;
  }
  return paises[0]?.id ?? null;
}

/** Texto que acompana a cada pais en el selector. El color nunca va solo (RNF13). */
export function etiquetaAcceso(pais: PaisConsultable, esAdministrador: boolean): string | null {
  if (esAdministrador) return null;
  if (pais.esPrincipal) return 'tu país';
  if (pais.puedeEscribir) return 'cobertura temporal';
  return 'solo consulta';
}

export async function listarPaisesConsultables(supabase: Client): Promise<PaisConsultable[]> {
  const [activos, operables] = await Promise.all([
    supabase.from('paises').select('id, codigo, nombre, zona_horaria').eq('activo', true),
    supabase.rpc('paises_operables'),
  ]);

  if (activos.error || operables.error) {
    console.error(
      '[paises] No se pudo resolver el contexto territorial:',
      activos.error ?? operables.error
    );
    return [];
  }

  return combinarPaises(activos.data, operables.data);
}
