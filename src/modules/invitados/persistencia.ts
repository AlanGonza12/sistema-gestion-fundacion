import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/types/database.types';
import type { RepositorioInvitados } from './contratos';
import { errorPersistenciaInvitados, ErrorInvitados } from './errores';
import { emisionInvitadoSchema } from './schemas';

/** Tipos regenerados del esquema local completo, incluida 0048. */
export type ClienteInvitados = SupabaseClient<Database>;

/** Sesión Invitado opaca: consulta como anon; jamás hereda una sesión de personal. */
export function crearClienteInvitados(accessToken?: string): ClienteInvitados {
  return createClient<Database>(import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
        fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
      },
    });
}

export async function clienteAdministradorInvitados(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new ErrorInvitados('Sesión requerida.', 401);
  // La Action comprueba administrador y cada RPC lo vuelve a comprobar en base.
  return crearClienteInvitados(data.session.access_token);
}

export async function resultadoRpcInvitados<T>(
  consulta: PromiseLike<{ data: unknown; error: { code?: string } | null }>, schema: z.ZodType<T>,
): Promise<T> {
  const { data, error } = await consulta;
  if (error) throw errorPersistenciaInvitados(error);
  const resultado = schema.safeParse(data);
  if (!resultado.success) throw new ErrorInvitados('El servicio de Invitados devolvió una respuesta inválida.', 503);
  return resultado.data;
}
const confirmar = z.literal(true);

export function crearRepositorioInvitados(cliente: ClienteInvitados): RepositorioInvitados {
  return {
    async solicitar(input) {
      await resultadoRpcInvitados(cliente.rpc('solicitar_acceso_invitado', {
        p_nombre: input.nombre, p_correo: input.correo, p_institucion: input.institucion ?? undefined, p_motivo: input.motivo ?? undefined,
      }), confirmar);
    },
    decidir(input, emision) {
      return resultadoRpcInvitados(cliente.rpc('decidir_solicitud_invitado', {
        p_solicitud_id: input.solicitudId, p_decision: input.decision,
        p_token_hash: emision.tokenHash, p_emision_id: emision.emisionId,
      }), emisionInvitadoSchema.nullable());
    },
    reemitir(solicitudId, emision) {
      return resultadoRpcInvitados(cliente.rpc('reemitir_acceso_invitado', {
        p_solicitud_id: solicitudId, p_token_hash: emision.tokenHash, p_emision_id: emision.emisionId,
      }), emisionInvitadoSchema);
    },
    async confirmarEnvio(input) {
      await resultadoRpcInvitados(cliente.rpc('confirmar_envio_invitado', {
        p_acceso_id: input.accesoId, p_emision_id: input.emisionId,
        p_enviado: input.enviado, p_proveedor_id: input.proveedorId ?? undefined,
      }), confirmar);
    },
    async revocar(solicitudId) {
      await resultadoRpcInvitados(cliente.rpc('revocar_acceso_invitado', { p_solicitud_id: solicitudId }), confirmar);
    },
  };
}
