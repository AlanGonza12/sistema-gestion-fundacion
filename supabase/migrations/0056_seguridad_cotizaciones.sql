-- RF89/RF100 y RNF38: valida peticiones directas y cantidades finitas.
create or replace function public.solicitar_cotizacion(
  p_organizacion_id uuid,
  p_pais_id uuid,
  p_remitente_nombre text,
  p_remitente_email text,
  p_remitente_telefono text,
  p_producto text,
  p_mensaje text,
  p_cantidad_estimada numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_pais_codigo text;
begin
  if p_pais_id is null then
    raise exception using errcode = '22023', message = 'El país es obligatorio';
  end if;
  if nullif(trim(p_remitente_nombre), '') is null
     or length(trim(p_remitente_nombre)) > 200 then
    raise exception using errcode = '22023', message = 'El nombre no es válido';
  end if;
  if p_remitente_email is null
     or length(trim(p_remitente_email)) > 254
     or trim(p_remitente_email) !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using errcode = '22023', message = 'El correo no es válido';
  end if;
  if nullif(trim(p_producto), '') is null or length(trim(p_producto)) > 200 then
    raise exception using errcode = '22023', message = 'Indica la organización o producto';
  end if;
  if nullif(trim(p_mensaje), '') is null or length(trim(p_mensaje)) > 3000 then
    raise exception using errcode = '22023', message = 'La descripción no es válida';
  end if;
  if p_remitente_telefono is not null and length(trim(p_remitente_telefono)) > 50 then
    raise exception using errcode = '22023', message = 'El teléfono no es válido';
  end if;
  if p_cantidad_estimada is not null and (p_cantidad_estimada::text in ('NaN','Infinity','-Infinity') or p_cantidad_estimada < 0 or p_cantidad_estimada > 1000000000) then
    raise exception using errcode = '22023', message = 'Cantidad inválida';
  end if;

  select p.codigo into v_pais_codigo
  from public.paises p
  where p.id = p_pais_id and p.activo;
  if v_pais_codigo is null then
    raise exception using errcode = '22023', message = 'El país no está disponible';
  end if;

  if p_organizacion_id is not null and not exists (
    select 1
    from public.organizaciones o
    where o.id = p_organizacion_id
      and o.pais_id = p_pais_id
      and o.estado = 'activa'
      and o.eliminado_en is null
  ) then
    raise exception using errcode = '22023', message = 'La organización no está disponible';
  end if;

  insert into public.solicitudes_cotizacion (
    organizacion_id, pais_id, remitente_nombre, remitente_email,
    remitente_telefono, producto, mensaje, cantidad_estimada
  ) values (
    p_organizacion_id, p_pais_id, trim(p_remitente_nombre), lower(trim(p_remitente_email)),
    nullif(trim(p_remitente_telefono), ''), trim(p_producto), trim(p_mensaje),
    p_cantidad_estimada
  ) returning id into v_id;

  return jsonb_build_object('id', v_id, 'paisCodigo', v_pais_codigo);
end;
$$;

grant execute on function public.solicitar_cotizacion(uuid, uuid, text, text, text, text, text, numeric)
  to anon, authenticated;

create or replace function public.listar_cotizaciones(
  p_estado text default null,
  p_pais_id uuid default null,
  p_pagina integer default 1,
  p_limite integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfiles;
  v_pais_id uuid;
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
  v_limite integer := least(greatest(coalesce(p_limite, 20), 1), 50);
  v_resultado jsonb;
begin
  v_perfil := public.perfil_actual();
  if v_perfil.id is null or v_perfil.rol not in ('administrador', 'coordinador') then
    raise exception using errcode = '42501', message = 'No autorizado';
  end if;
  if p_estado is not null and p_estado not in ('solicitada', 'en_gestion', 'cotizada', 'cerrada', 'rechazada') then
    raise exception using errcode = '22023', message = 'Estado inválido';
  end if;

  if v_perfil.rol = 'coordinador' then
    v_pais_id := v_perfil.pais_id;
    if p_pais_id is not null and p_pais_id <> v_pais_id then
      raise exception using errcode = '42501', message = 'No puedes consultar otro país';
    end if;
  else
    v_pais_id := p_pais_id;
  end if;

  with filas as (
    select
      s.id, s.organizacion_id, o.nombre as organizacion_nombre, s.pais_id,
      p.codigo as pais_codigo, p.nombre as pais_nombre,
      s.remitente_nombre, s.remitente_email, s.remitente_telefono,
      s.producto, s.mensaje, s.cantidad_estimada, s.estado::text,
      s.gestionada_por, g.nombre as gestionada_por_nombre,
      s.creado_en, s.actualizado_en, s.eliminado_en
    from public.solicitudes_cotizacion s
    join public.paises p on p.id = s.pais_id
    left join public.organizaciones o on o.id = s.organizacion_id
    left join public.perfiles g on g.id = s.gestionada_por
    where s.eliminado_en is null
      and (p_estado is null or s.estado::text = p_estado)
      and (v_pais_id is null or s.pais_id = v_pais_id)
  )
  select jsonb_build_object(
    'solicitudes', coalesce((
      select jsonb_agg(to_jsonb(pagina) order by pagina.creado_en desc, pagina.id desc)
      from (
        select * from filas
        order by creado_en desc, id desc
        limit v_limite offset (v_pagina - 1) * v_limite
      ) pagina
    ), '[]'::jsonb),
    'hayMas', exists (
      select 1 from filas
      offset v_pagina * v_limite limit 1
    )
  ) into v_resultado;

  return v_resultado;
end;
$$;

grant execute on function public.listar_cotizaciones(text, uuid, integer, integer) to authenticated;

create or replace function public.actualizar_cotizacion(p_cotizacion_id uuid, p_estado text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pais_id uuid;
begin
  if not public.es_personal_fge() then
    raise exception using errcode = '42501', message = 'No autorizado';
  end if;
  if p_estado is null or p_estado not in ('solicitada', 'en_gestion', 'cotizada', 'cerrada', 'rechazada') then
    raise exception using errcode = '22023', message = 'Estado inválido';
  end if;
  select pais_id into v_pais_id
  from public.solicitudes_cotizacion
  where id = p_cotizacion_id and eliminado_en is null;
  if v_pais_id is null then
    raise exception using errcode = '42501', message = 'No autorizado';
  end if;
  if not public.puede_escribir_pais(v_pais_id) then
    raise exception using errcode = '42501', message = 'No autorizado';
  end if;

  update public.solicitudes_cotizacion
  set estado = p_estado::public.estado_cotizacion,
      gestionada_por = auth.uid(),
      actualizado_en = now()
  where id = p_cotizacion_id and eliminado_en is null;
  return true;
end;
$$;

grant execute on function public.actualizar_cotizacion(uuid, text) to authenticated;

-- RNF38: GRANT a authenticated no revoca el permiso implícito de PUBLIC.
revoke all on function public.listar_cotizaciones(text, uuid, integer, integer) from public, anon;
revoke all on function public.actualizar_cotizacion(uuid, text) from public, anon;
grant execute on function public.listar_cotizaciones(text, uuid, integer, integer) to authenticated;
grant execute on function public.actualizar_cotizacion(uuid, text) to authenticated;
alter table public.solicitudes_cotizacion add constraint cantidad_cotizacion_finita
check (cantidad_estimada is null or (cantidad_estimada::text not in ('NaN','Infinity','-Infinity') and cantidad_estimada between 0 and 1000000000));
