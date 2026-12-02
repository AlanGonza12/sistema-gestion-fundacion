import { sesionInvitadoSchema, consumirEnlaceInvitadoSchema, secretoInvitadoSchema } from './schemas';
import { generarSecretoInvitado } from './secretos';
import { resultadoRpcInvitados, type ClienteInvitados } from './persistencia';
import { ErrorInvitados } from './errores';

/** RF10/RNF6: base consume atómicamente el enlace y registra primer uso + 24 h. */
export async function consumirEnlaceInvitado(cliente: ClienteInvitados, input: unknown) {
  const { token } = consumirEnlaceInvitadoSchema.parse(input);
  const secretoSesion = generarSecretoInvitado();
  const sesion = await resultadoRpcInvitados(cliente.rpc('consumir_enlace_invitado', {
    p_token: token, p_sesion: secretoSesion,
  }), sesionInvitadoSchema);
  return { sesion, secretoSesion };
}

/** RF69: la persistencia revalida cada petición; no se cachean sesiones válidas. */
export async function consultarSesionInvitado(cliente: ClienteInvitados, secreto: string | undefined) {
  if (!secretoInvitadoSchema.safeParse(secreto).success) {
    throw new ErrorInvitados('Tu acceso no está disponible. Solicita un nuevo enlace.', 401);
  }
  return resultadoRpcInvitados(cliente.rpc('consultar_sesion_invitado', {
    p_sesion: secreto!,
  }), sesionInvitadoSchema);
}
