-- HU24 / RF87, RF100: bandeja autorizada, búsqueda global y detalle del carrito.
begin;
create function public.consultar_bandeja_cotizaciones(
  p_estado text default null, p_pais_id uuid default null,
  p_busqueda text default null, p_pagina integer default 1
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_perfil public.perfiles;
  v_pais uuid;
  v_busqueda text := nullif(trim(p_busqueda), '');
  v_resultado jsonb;
begin
  v_perfil := public.perfil_actual();
  if v_perfil.id is null or v_perfil.rol not in ('administrador','coordinador') then
    raise exception using errcode='42501', message='No autorizado';
  end if;
  if p_estado is not null and p_estado not in ('solicitada','en_gestion','cotizada','cerrada','rechazada')
    or length(v_busqueda) > 200 or p_pagina is null or p_pagina < 1 or p_pagina > 1000000 then
    raise exception using errcode='22023', message='Filtros inválidos';
  end if;
  if v_perfil.rol = 'coordinador' then
    v_pais := v_perfil.pais_id;
    if v_pais is null or (p_pais_id is not null and p_pais_id <> v_pais) then
      raise exception using errcode='42501', message='No autorizado';
    end if;
  else v_pais := p_pais_id;
  end if;
  with base as materialized (
    select s.*, o.nombre as organizacion_nombre, p.nombre as pais_nombre, p.codigo as pais_codigo,
      g.nombre as gestionada_por_nombre
    from public.solicitudes_cotizacion s
    join public.paises p on p.id=s.pais_id
    left join public.organizaciones o on o.id=s.organizacion_id
    left join public.perfiles g on g.id=s.gestionada_por
    where s.eliminado_en is null and (v_pais is null or s.pais_id=v_pais)
      and (v_busqueda is null or strpos(lower(concat_ws(' ',s.id::text,s.remitente_nombre,s.remitente_email,s.producto)),lower(v_busqueda)) > 0)
  ), filtradas as (select * from base where p_estado is null or estado::text=p_estado),
  pagina as (select * from filtradas order by creado_en desc,id desc limit 20 offset (p_pagina-1)*20)
  select jsonb_build_object(
    'total',(select count(*) from filtradas),
    'porEstado',(select jsonb_object_agg(e, (select count(*) from base where estado::text=e))
      from unnest(array['solicitada','en_gestion','cotizada','cerrada','rechazada']) e),
    'hayMas',(select count(*) > p_pagina*20 from filtradas),
    'solicitudes',coalesce((select jsonb_agg(to_jsonb(f) || jsonb_build_object('detalles',
      coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'producto',d.producto_nombre,
        'organizacion',d.organizacion_nombre,'cantidad',d.cantidad) order by d.creado_en,d.id)
        from public.solicitudes_cotizacion_detalle d where d.solicitud_id=f.id),'[]'::jsonb))
      order by f.creado_en desc,f.id desc) from pagina f),'[]'::jsonb)
  ) into v_resultado;
  return v_resultado;
end;
$$;
revoke all on function public.consultar_bandeja_cotizaciones(text,uuid,text,integer) from public,anon;
grant execute on function public.consultar_bandeja_cotizaciones(text,uuid,text,integer) to authenticated;
commit;
