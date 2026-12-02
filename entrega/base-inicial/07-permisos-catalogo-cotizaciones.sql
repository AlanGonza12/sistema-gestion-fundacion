begin;

-- RF86-RF89: catálogo comercial y recepción de solicitudes externas.
-- Solo las cuatro RPC públicas del flujo; los triggers, la gestión y los
-- archivos privados conservan las restricciones de 0061 y anteriores.
grant execute on function
  public.listar_organizaciones_cotizacion(),
  public.listar_productos_cotizacion(uuid),
  public.solicitar_cotizacion(uuid, uuid, text, text, text, text, text, numeric),
  public.solicitar_cotizacion_carrito(uuid, jsonb, text, text, text, text)
to anon, authenticated;

commit;
