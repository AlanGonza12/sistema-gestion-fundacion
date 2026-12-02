-- Diego · T02 · Consulta de avances sin detalle operativo.
-- Ajuste aprobado tras contrastar reuniones con la clienta. Conserva 0048 aplicada.
create or replace function public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid,
  p_organizacion_id uuid default null, p_plan_id uuid default null, p_pagina integer default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_datos jsonb;
begin
  perform private.sesion_invitado_vigente(encode(extensions.digest(p_sesion, 'sha256'), 'hex'));
  if p_pagina is null or p_pagina not between 1 and 100000 or p_categoria is null
    or p_categoria not in ('organizaciones', 'planes') then
    raise exception 'Consulta inválida' using errcode = '22023';
  end if;
  if not exists(select 1 from public.paises where id = p_pais_id and activo) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_categoria <> 'organizaciones' and not exists(select 1 from public.organizaciones
    where id = p_organizacion_id and pais_id = p_pais_id and estado = 'activa' and eliminado_en is null) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_categoria = 'organizaciones' then
    select coalesce(jsonb_agg(f.dato order by f.id), '[]'::jsonb) into v_datos from (
      select o.id, jsonb_build_object('id', o.id, 'nombre', o.nombre, 'tipo', o.tipo,
        'pais', jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombre', p.nombre),
        'region', o.region, 'comuna', o.comuna, 'descripcion', o.descripcion,
        'publicoObjetivo', o.publico_objetivo, 'beneficiariosAtendidos', o.beneficiarios_atendidos) dato
      from public.organizaciones o join public.paises p on p.id = o.pais_id
      where o.pais_id = p_pais_id and o.estado = 'activa' and o.eliminado_en is null
      order by o.id limit 21 offset (p_pagina - 1) * 20
    ) f;
  elsif p_categoria = 'planes' then
    select coalesce(jsonb_agg(f.dato order by f.id), '[]'::jsonb) into v_datos from (
      select p.id, jsonb_build_object('id', p.id, 'nombre', p.nombre, 'objetivoGeneral', p.objetivo_general,
        'estado', case when a.total = 0 then 'sin_acciones' when a.cumplidas = a.total then 'cumplido'
          when a.iniciadas > 0 then 'en_desarrollo' else 'no_iniciado' end,
        'porcentajeAvance', coalesce(round(100.0 * a.cumplidas / nullif(a.total, 0)), 0)) dato
      from public.planes p cross join lateral (
        select count(*) filter(where estado <> 'cancelada') total,
          count(*) filter(where estado = 'cumplida') cumplidas,
          count(*) filter(where estado in ('cumplida', 'en_desarrollo')) iniciadas
        from public.acciones where plan_id = p.id and eliminado_en is null
      ) a where p.organizacion_id = p_organizacion_id and p.pais_id = p_pais_id and p.eliminado_en is null
      order by p.id limit 21 offset (p_pagina - 1) * 20
    ) f;
  end if;
  return jsonb_build_object('datos', case when jsonb_array_length(v_datos) > 20 then v_datos - 20 else v_datos end,
    'hayMas', jsonb_array_length(v_datos) > 20);
end;
$$;
revoke all on function public.consultar_registros_invitado(text, text, uuid, uuid, uuid, integer) from public;
grant execute on function public.consultar_registros_invitado(text, text, uuid, uuid, uuid, integer) to anon, authenticated;

create function public.resumen_consulta_invitado(p_sesion text, p_pais_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.consultar_sesion_invitado(p_sesion);
  if not exists(select 1 from public.paises where id=p_pais_id and activo) then
    raise exception 'No autorizado' using errcode='42501';
  end if;
  return jsonb_build_object(
    'organizaciones', (select count(*) from public.organizaciones where pais_id=p_pais_id and estado='activa' and eliminado_en is null),
    'beneficiarios', (select coalesce(sum(beneficiarios_atendidos),0) from public.organizaciones where pais_id=p_pais_id and estado='activa' and eliminado_en is null),
    'planes', (select count(*) from public.planes p join public.organizaciones o on o.id=p.organizacion_id
      where p.pais_id=p_pais_id and p.eliminado_en is null and o.pais_id=p_pais_id and o.estado='activa' and o.eliminado_en is null));
end;
$$;
revoke all on function public.resumen_consulta_invitado(text,uuid) from public;
grant execute on function public.resumen_consulta_invitado(text,uuid) to anon, authenticated;
