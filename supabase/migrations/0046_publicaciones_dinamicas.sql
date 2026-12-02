-- Salas · S5-T09 · RF84, RF93, RF97 · RNF39.
-- Se revisaron todas las ramas locales y remotas: 0046 estaba libre.
-- No se concede SELECT anónimo sobre Evidencias, Consentimientos ni Storage:
-- permitir createSignedUrl directamente dejaría elegir una duración arbitraria.

create function public.multimedia_publica_vigente()
returns setof public.evidencias
language sql stable security definer set search_path = ''
as $$
  select e.* from public.evidencias e
  join public.paises pais on pais.id = e.pais_id and pais.activo
  join public.organizaciones o
    on o.id = public.organizacion_de_origen_evidencia(e.origen_tipo, e.origen_id)
   and o.eliminado_en is null and o.estado = 'activa'
  where e.publicable and e.eliminado_en is null
    and e.mime_type in ('image/webp', 'image/jpeg', 'image/png', 'video/mp4')
    and exists (select 1 from public.consentimientos c where c.evidencia_id = e.id)
    and split_part(e.ruta_storage, '/', 2) = o.id::text
    -- RF84: retirar un registro padre tampoco deja su archivo publicado.
    and case e.origen_tipo
      when 'plan' then exists (select 1 from public.planes p
        where p.id = e.origen_id and p.eliminado_en is null)
      when 'accion' then exists (select 1 from public.acciones a
        join public.planes p on p.id = a.plan_id and p.eliminado_en is null
        where a.id = e.origen_id and a.eliminado_en is null)
      when 'acta' then exists (select 1 from public.actas a
        join public.planes p on p.id = a.plan_id and p.eliminado_en is null
        where a.id = e.origen_id and a.eliminado_en is null)
      when 'donacion' then exists (select 1 from public.donaciones d
        where d.id = e.origen_id and d.eliminado_en is null)
    end;
$$;
revoke all on function public.multimedia_publica_vigente() from public, anon, authenticated;

create function public.listar_multimedia_publica(p_despues uuid default null, p_limite integer default 24)
returns table(id uuid, "tipoArchivo" text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_limite is null or p_limite < 1 or p_limite > 100 then
    raise exception 'Página inválida' using errcode = '22023';
  end if;
  return query select e.id,
    case when e.mime_type = 'video/mp4' then 'video' else 'imagen' end
    from public.multimedia_publica_vigente() e
    where p_despues is null or e.id > p_despues
    order by e.id limit p_limite;
end;
$$;
revoke all on function public.listar_multimedia_publica(uuid, integer) from public;
grant execute on function public.listar_multimedia_publica(uuid, integer) to anon, authenticated;

create function public.cifras_publicas()
returns table(pais jsonb, organizaciones bigint, beneficiarios bigint, "accionesEjecutadas" bigint)
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', pais.id, 'codigo', pais.codigo, 'nombre', pais.nombre),
    (select count(*) from public.organizaciones o
      where o.pais_id = pais.id and o.eliminado_en is null and o.estado = 'activa'),
    (select coalesce(sum(o.beneficiarios_atendidos), 0) from public.organizaciones o
      where o.pais_id = pais.id and o.eliminado_en is null and o.estado = 'activa'),
    (select count(*) from public.acciones a
      join public.planes p on p.id = a.plan_id and p.eliminado_en is null
      join public.organizaciones o on o.id = p.organizacion_id
        and o.eliminado_en is null and o.estado = 'activa'
      where a.pais_id = pais.id and a.eliminado_en is null and a.estado = 'cumplida')
  from public.paises pais where pais.activo order by pais.codigo;
$$;
revoke all on function public.cifras_publicas() from public;
grant execute on function public.cifras_publicas() to anon, authenticated;

-- Solo la Edge Function puede resolver la ruta: el llamador público aporta un ID,
-- nunca un bucket, una ruta, un rol o una duración (RF84, RNF39).
create function public.preparar_acceso_evidencia_publica(p_evidencia_id uuid)
returns table(ruta_storage text, mime_type text)
language plpgsql security definer set search_path = ''
as $$
declare v_evidencia public.evidencias;
begin
  select e.* into v_evidencia from public.multimedia_publica_vigente() e
    where e.id = p_evidencia_id;
  if v_evidencia.id is null then
    raise exception 'Archivo no disponible' using errcode = '42501';
  end if;
  -- RF97: el visitante no tiene perfil; se registra el ámbito público sin inventar identidad.
  insert into public.auditoria (usuario_id, rol, pais_id, operacion, tabla, registro_id, datos_nuevos)
  values (null, null, v_evidencia.pais_id, 'acceso', 'evidencias', v_evidencia.id,
    jsonb_build_object('ambito', 'publico', 'mime_type', v_evidencia.mime_type));
  return query select v_evidencia.ruta_storage, v_evidencia.mime_type;
end;
$$;
revoke all on function public.preparar_acceso_evidencia_publica(uuid) from public, anon, authenticated;
grant execute on function public.preparar_acceso_evidencia_publica(uuid) to service_role;

comment on function public.listar_multimedia_publica(uuid, integer) is
  'RF84/RF93: metadatos mínimos, consentimiento y publicación actuales; paginación por ID.';
comment on function public.cifras_publicas() is
  'RF91/RF93: cifras por país activo, sin filas ni datos de contacto; organizaciones activas no eliminadas.';
comment on function public.preparar_acceso_evidencia_publica(uuid) is
  'RF84/RF97: autorización y auditoría antes de la firma pública de hasta 300 segundos en Edge.';
