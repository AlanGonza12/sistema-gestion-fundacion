-- Diego · S5-T02 · RF09-RF12/RF69/RNF6.
-- Excepción de integración autorizada para completar los cambios mínimos de T02.
-- Sesiones opacas externas: no se crean usuarios Auth ni se amplía SELECT de anon.

alter table public.accesos_invitado
  add column sesion_hash text unique,
  add column emision_id uuid not null default gen_random_uuid(),
  add column estado_envio text not null default 'pendiente'
    check (estado_envio in ('pendiente', 'enviado', 'fallido')),
  add column enviado_en timestamptz,
  add column proveedor_id text check (length(proveedor_id) <= 200),
  add constraint invitados_sesion_hash_valido check (sesion_hash is null or sesion_hash ~ '^[a-f0-9]{64}$');
create unique index invitados_un_acceso_activo_por_solicitud
  on public.accesos_invitado(solicitud_id) where revocado_en is null;

-- Las transiciones solo pasan por RPC: tampoco el Administrador modifica filas directamente.
revoke insert, update, delete on public.solicitudes_invitado, public.accesos_invitado from anon, authenticated;

create function private.exigir_admin_invitados()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_administrador() then raise exception 'No autorizado' using errcode = '42501'; end if;
end;
$$;
revoke all on function private.exigir_admin_invitados() from public, anon, authenticated;

create function private.sesion_invitado_vigente(p_hash text)
returns public.accesos_invitado language plpgsql security definer set search_path = '' as $$
declare v_acceso public.accesos_invitado;
begin
  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select a.* into v_acceso from public.accesos_invitado a
    join public.solicitudes_invitado s on s.id = a.solicitud_id
    where a.sesion_hash = p_hash and a.revocado_en is null and a.enviado_en is not null
      and a.primer_uso is not null and a.vencimiento > clock_timestamp()
      and s.estado = 'aprobada' and s.eliminado_en is null;
  if v_acceso.id is null then raise exception 'No autorizado' using errcode = '42501'; end if;
  return v_acceso;
end;
$$;
revoke all on function private.sesion_invitado_vigente(text) from public, anon, authenticated;

create function private.contexto_acceso_invitado(p_acceso public.accesos_invitado)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('accesoId', p_acceso.id, 'nombre', s.solicitante_nombre,
    'primerUso', p_acceso.primer_uso, 'vencimiento', p_acceso.vencimiento)
  from public.solicitudes_invitado s where s.id = p_acceso.solicitud_id;
$$;
revoke all on function private.contexto_acceso_invitado(public.accesos_invitado) from public, anon, authenticated;

-- El trigger general de 0017 copiaría los hashes en sus snapshots. Se sustituye
-- únicamente en esta tabla y conserva identidad declarada y eventos inmutables.
create function private.auditar_acceso_invitado()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_antes jsonb; v_despues jsonb; v_identidad jsonb; v_rol public.rol_usuario;
  v_operacion text := tg_op;
begin
  if tg_op <> 'INSERT' then v_antes := to_jsonb(old) - array['token_hash', 'sesion_hash']; end if;
  if tg_op <> 'DELETE' then v_despues := to_jsonb(new) - array['token_hash', 'sesion_hash']; end if;
  select jsonb_build_object('solicitante_nombre', s.solicitante_nombre, 'solicitante_email', s.solicitante_email)
    into v_identidad from public.solicitudes_invitado s where s.id = coalesce(new.solicitud_id, old.solicitud_id);
  select p.rol into v_rol from public.perfiles p where p.id = auth.uid() and p.activo;
  if tg_op = 'UPDATE' and old.primer_uso is null and new.primer_uso is not null then
    v_operacion := 'acceso'; v_rol := 'invitado';
  end if;
  insert into public.auditoria(usuario_id, rol, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)
    values (auth.uid(), v_rol, v_operacion, 'accesos_invitado', coalesce(new.id, old.id),
      v_antes, v_despues || v_identidad);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.auditar_acceso_invitado() from public, anon, authenticated;
drop trigger accesos_invitado_auditoria_trigger on public.accesos_invitado;
create trigger accesos_invitado_auditoria_trigger after insert or update or delete
  on public.accesos_invitado for each row execute function private.auditar_acceso_invitado();

create function public.solicitar_acceso_invitado(p_nombre text, p_correo text,
  p_institucion text default null, p_motivo text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_nombre is null or length(btrim(p_nombre)) not between 1 and 200
    or p_correo is null or length(btrim(p_correo)) > 254
    or btrim(p_correo) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(btrim(p_institucion)) > 200 or length(btrim(p_motivo)) > 2000 then
    raise exception 'Solicitud inválida' using errcode = '22023';
  end if;
  insert into public.solicitudes_invitado(solicitante_nombre, solicitante_email, institucion, motivo)
    values(btrim(p_nombre), lower(btrim(p_correo)), nullif(btrim(p_institucion), ''), nullif(btrim(p_motivo), ''));
  return true;
end;
$$;
revoke all on function public.solicitar_acceso_invitado(text, text, text, text) from public;
grant execute on function public.solicitar_acceso_invitado(text, text, text, text) to anon, authenticated;

create function public.decidir_solicitud_invitado(p_solicitud_id uuid, p_decision text,
  p_token_hash text, p_emision_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_solicitud public.solicitudes_invitado; v_id uuid;
begin
  perform private.exigir_admin_invitados();
  if p_decision is null or p_decision not in ('aprobar', 'rechazar') or p_token_hash is null
    or p_token_hash !~ '^[a-f0-9]{64}$' or p_emision_id is null then
    raise exception 'Decisión inválida' using errcode = '22023';
  end if;
  select * into v_solicitud from public.solicitudes_invitado where id = p_solicitud_id and eliminado_en is null for update;
  if v_solicitud.id is null or v_solicitud.estado <> 'pendiente' then
    raise exception 'La solicitud cambió' using errcode = '40001';
  end if;
  update public.solicitudes_invitado set estado = case when p_decision = 'aprobar' then 'aprobada'::public.estado_solicitud_invitado
    else 'rechazada'::public.estado_solicitud_invitado end, revisada_por = auth.uid(),
    revisada_en = clock_timestamp(), actualizado_en = clock_timestamp() where id = p_solicitud_id;
  if p_decision = 'rechazar' then return null; end if;
  insert into public.accesos_invitado(solicitud_id, token_hash, emision_id)
    values(p_solicitud_id, p_token_hash, p_emision_id) returning id into v_id;
  return jsonb_build_object('accesoId', v_id, 'emisionId', p_emision_id, 'solicitudId', p_solicitud_id,
    'nombre', v_solicitud.solicitante_nombre, 'correo', v_solicitud.solicitante_email);
end;
$$;
revoke all on function public.decidir_solicitud_invitado(uuid, text, text, uuid) from public, anon;
grant execute on function public.decidir_solicitud_invitado(uuid, text, text, uuid) to authenticated;

create function public.reemitir_acceso_invitado(p_solicitud_id uuid, p_token_hash text, p_emision_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_solicitud public.solicitudes_invitado; v_acceso public.accesos_invitado;
begin
  perform private.exigir_admin_invitados();
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' or p_emision_id is null then
    raise exception 'Emisión inválida' using errcode = '22023';
  end if;
  select * into v_solicitud from public.solicitudes_invitado where id = p_solicitud_id and eliminado_en is null for update;
  if v_solicitud.id is null or v_solicitud.estado <> 'aprobada' then
    raise exception 'La solicitud cambió' using errcode = '40001';
  end if;
  select * into v_acceso from public.accesos_invitado where solicitud_id = p_solicitud_id and revocado_en is null for update;
  if v_acceso.id is null or v_acceso.primer_uso is not null then
    raise exception 'El acceso ya fue utilizado' using errcode = '40001';
  end if;
  update public.accesos_invitado set token_hash = p_token_hash, emision_id = p_emision_id,
    estado_envio = 'pendiente', enviado_en = null, proveedor_id = null where id = v_acceso.id;
  return jsonb_build_object('accesoId', v_acceso.id, 'emisionId', p_emision_id, 'solicitudId', p_solicitud_id,
    'nombre', v_solicitud.solicitante_nombre, 'correo', v_solicitud.solicitante_email);
end;
$$;
revoke all on function public.reemitir_acceso_invitado(uuid, text, uuid) from public, anon;
grant execute on function public.reemitir_acceso_invitado(uuid, text, uuid) to authenticated;

create function public.confirmar_envio_invitado(p_acceso_id uuid, p_emision_id uuid,
  p_enviado boolean, p_proveedor_id text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_acceso public.accesos_invitado;
begin
  perform private.exigir_admin_invitados();
  select * into v_acceso from public.accesos_invitado where id = p_acceso_id for update;
  if v_acceso.id is null or v_acceso.revocado_en is not null or v_acceso.emision_id <> p_emision_id
    or p_emision_id is null or v_acceso.primer_uso is not null then
    raise exception 'La emisión cambió' using errcode = '40001';
  end if;
  if p_enviado is null or (p_enviado and (p_proveedor_id is null or length(p_proveedor_id) not between 1 and 200)) then
    raise exception 'Envío inválido' using errcode = '22023';
  end if;
  if v_acceso.enviado_en is not null then return true; end if;
  update public.accesos_invitado set estado_envio = case when p_enviado then 'enviado' else 'fallido' end,
    enviado_en = case when p_enviado then clock_timestamp() else null end,
    proveedor_id = case when p_enviado then p_proveedor_id else null end where id = p_acceso_id;
  return true;
end;
$$;
revoke all on function public.confirmar_envio_invitado(uuid, uuid, boolean, text) from public, anon;
grant execute on function public.confirmar_envio_invitado(uuid, uuid, boolean, text) to authenticated;

create function public.revocar_acceso_invitado(p_solicitud_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_estado public.estado_solicitud_invitado;
begin
  perform private.exigir_admin_invitados();
  select estado into v_estado from public.solicitudes_invitado where id = p_solicitud_id and eliminado_en is null for update;
  if v_estado = 'revocada' then return true; end if;
  if v_estado is null or v_estado <> 'aprobada' then raise exception 'La solicitud cambió' using errcode = '40001'; end if;
  update public.accesos_invitado set revocado_en = clock_timestamp(), sesion_hash = null
    where solicitud_id = p_solicitud_id and revocado_en is null;
  update public.solicitudes_invitado set estado = 'revocada', actualizado_en = clock_timestamp() where id = p_solicitud_id;
  return true;
end;
$$;
revoke all on function public.revocar_acceso_invitado(uuid) from public, anon;
grant execute on function public.revocar_acceso_invitado(uuid) to authenticated;

create function public.consumir_enlace_invitado(p_token text, p_sesion text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_acceso public.accesos_invitado; v_ahora timestamptz; v_token_hash text; v_sesion_hash text;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' or p_sesion is null
    or p_sesion !~ '^[a-f0-9]{64}$' or p_sesion = p_token then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  -- La API recibe la prueba original: aceptar el hash como bearer permitiría
  -- autenticar usando un hash robado de base/backup sin conocer el secreto.
  v_token_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
  v_sesion_hash := encode(extensions.digest(p_sesion, 'sha256'), 'hex');
  -- Bloqueo en un solo orden para consumo/revocación/reemisión: solicitud, acceso.
  perform 1 from public.solicitudes_invitado s join public.accesos_invitado a on a.solicitud_id = s.id
    where a.token_hash = v_token_hash and s.estado = 'aprobada' and s.eliminado_en is null for update of s;
  if not found then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into v_acceso from public.accesos_invitado where token_hash = v_token_hash for update;
  if v_acceso.id is null or v_acceso.primer_uso is not null or v_acceso.revocado_en is not null
    or v_acceso.enviado_en is null or v_acceso.estado_envio <> 'enviado' then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  v_ahora := clock_timestamp();
  update public.accesos_invitado set primer_uso = v_ahora, vencimiento = v_ahora + interval '24 hours',
    sesion_hash = v_sesion_hash where id = v_acceso.id returning * into v_acceso;
  return private.contexto_acceso_invitado(v_acceso);
end;
$$;
revoke all on function public.consumir_enlace_invitado(text, text) from public;
grant execute on function public.consumir_enlace_invitado(text, text) to anon, authenticated;

create function public.consultar_sesion_invitado(p_sesion text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin return private.contexto_acceso_invitado(private.sesion_invitado_vigente(
  encode(extensions.digest(p_sesion, 'sha256'), 'hex'))); end;
$$;
revoke all on function public.consultar_sesion_invitado(text) from public;
grant execute on function public.consultar_sesion_invitado(text) to anon, authenticated;

create function public.cerrar_sesion_invitado(p_sesion text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_sesion is null or p_sesion !~ '^[a-f0-9]{64}$' then raise exception 'No autorizado' using errcode = '42501'; end if;
  update public.accesos_invitado set sesion_hash = null where sesion_hash = encode(extensions.digest(p_sesion, 'sha256'), 'hex');
  return true;
end;
$$;
revoke all on function public.cerrar_sesion_invitado(text) from public;
grant execute on function public.cerrar_sesion_invitado(text) to anon, authenticated;

create function public.listar_solicitudes_invitado(p_estado text default null, p_pagina integer default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_datos jsonb;
begin
  perform private.exigir_admin_invitados();
  if p_pagina is null or p_pagina not between 1 and 100000 or
    (p_estado is not null and p_estado not in ('pendiente', 'aprobada', 'rechazada', 'revocada')) then
    raise exception 'Filtro inválido' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(f.dato order by f.creado_en desc, f.id), '[]'::jsonb) into v_datos from (
    select s.id, s.creado_en, jsonb_build_object('id', s.id, 'nombre', s.solicitante_nombre,
      'correo', s.solicitante_email, 'institucion', s.institucion, 'motivo', s.motivo, 'estado', s.estado,
      'creadoEn', s.creado_en, 'revisadaEn', s.revisada_en, 'revisadaPor', s.revisada_por,
      'acceso', case when a.id is null then null else jsonb_build_object('id', a.id,
        'primerUso', a.primer_uso, 'vencimiento', a.vencimiento, 'revocadoEn', a.revocado_en,
        'enviadoEn', a.enviado_en, 'estadoEnvio', a.estado_envio) end) dato
    from public.solicitudes_invitado s left join lateral (
      select a.* from public.accesos_invitado a where a.solicitud_id = s.id order by a.creado_en desc, a.id limit 1
    ) a on true where s.eliminado_en is null and (p_estado is null or s.estado::text = p_estado)
    order by s.creado_en desc, s.id limit 21 offset (p_pagina - 1) * 20
  ) f;
  return jsonb_build_object('solicitudes', case when jsonb_array_length(v_datos) > 20 then v_datos - 20 else v_datos end,
    'hayMas', jsonb_array_length(v_datos) > 20);
end;
$$;
revoke all on function public.listar_solicitudes_invitado(text, integer) from public, anon;
grant execute on function public.listar_solicitudes_invitado(text, integer) to authenticated;

create function public.consultar_registros_invitado(p_sesion text, p_categoria text, p_pais_id uuid,
  p_organizacion_id uuid default null, p_plan_id uuid default null, p_pagina integer default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_datos jsonb;
begin
  perform private.sesion_invitado_vigente(encode(extensions.digest(p_sesion, 'sha256'), 'hex'));
  if p_pagina is null or p_pagina not between 1 and 100000 or p_categoria is null
    or p_categoria not in ('organizaciones', 'planes', 'acciones') then
    raise exception 'Consulta inválida' using errcode = '22023';
  end if;
  if not exists(select 1 from public.paises where id = p_pais_id and activo) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_categoria <> 'organizaciones' and not exists(select 1 from public.organizaciones
    where id = p_organizacion_id and pais_id = p_pais_id and estado = 'activa' and eliminado_en is null) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_categoria = 'acciones' and not exists(select 1 from public.planes where id = p_plan_id
    and organizacion_id = p_organizacion_id and pais_id = p_pais_id and eliminado_en is null) then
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
  else
    select coalesce(jsonb_agg(f.dato order by f.id), '[]'::jsonb) into v_datos from (
      select a.id, jsonb_build_object('id', a.id, 'nombre', a.nombre, 'fechaInicio', a.fecha_inicio,
        'fechaTermino', a.fecha_termino, 'estado', a.estado) dato from public.acciones a
      where a.plan_id = p_plan_id and a.pais_id = p_pais_id and a.eliminado_en is null
      order by a.id limit 21 offset (p_pagina - 1) * 20
    ) f;
  end if;
  return jsonb_build_object('datos', case when jsonb_array_length(v_datos) > 20 then v_datos - 20 else v_datos end,
    'hayMas', jsonb_array_length(v_datos) > 20);
end;
$$;
revoke all on function public.consultar_registros_invitado(text, text, uuid, uuid, uuid, integer) from public;
grant execute on function public.consultar_registros_invitado(text, text, uuid, uuid, uuid, integer) to anon, authenticated;
