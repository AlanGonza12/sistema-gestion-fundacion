export class ErrorInvitados extends Error {
  constructor(message: string, readonly status: 400 | 401 | 403 | 409 | 503) {
    super(message);
    this.name = 'ErrorInvitados';
  }
}

export function errorPersistenciaInvitados(error: { code?: string }): ErrorInvitados {
  if (error.code === '42501') return new ErrorInvitados('El acceso no está disponible o ya no es válido.', 403);
  if (['40001', '55000', '23505'].includes(error.code ?? '')) {
    return new ErrorInvitados('La solicitud cambió. Actualiza la página antes de continuar.', 409);
  }
  if (['23514', '22023', '22P02'].includes(error.code ?? '')) {
    return new ErrorInvitados('Los datos no cumplen las condiciones de la solicitud.', 400);
  }
  // Incluye RPC ausente durante la integración: nunca se concede acceso por defecto.
  return new ErrorInvitados('El servicio de Invitados no está disponible. Intenta más tarde.', 503);
}
