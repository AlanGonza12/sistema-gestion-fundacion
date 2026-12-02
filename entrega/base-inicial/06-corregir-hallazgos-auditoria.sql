begin;

-- Las cotizaciones públicas se retiraron del alcance funcional.
revoke execute on function
  public.listar_organizaciones_cotizacion(),
  public.listar_productos_cotizacion(uuid),
  public.solicitar_cotizacion(uuid, uuid, text, text, text, text, text, numeric),
  public.solicitar_cotizacion_carrito(uuid, jsonb, text, text, text, text)
from public, anon, authenticated;

-- Estas funciones se ejecutan mediante triggers de la base.
revoke execute on function
  public.registrar_auditoria(),
  public.registrar_cambio_rol(),
  public.validar_publicabilidad_evidencia()
from public, anon, authenticated;

-- Las referencias a objetos de aplicación ya están calificadas por esquema.
alter function public.actualizar_solicitud_privacidad() set search_path = '';
alter function public.incrementar_version_evidencia() set search_path = '';
alter function public.incrementar_version() set search_path = '';
alter function public.registrar_auditoria() set search_path = '';
alter function public.controlar_edicion_historicas() set search_path = '';
alter function public.bloquear_modificacion_auditoria() set search_path = '';

commit;
