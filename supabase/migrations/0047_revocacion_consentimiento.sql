-- Salas · S5-T09 · RF84/RF98/RF99.
-- 0046 ya se había aplicado localmente: se agrega una migración nueva.
-- Todas las ramas se revisaron antes de reservar 0047.
alter table public.consentimientos add column revocado_en timestamptz;
comment on column public.consentimientos.revocado_en is
  'Retirada de autorización; la declaración original se conserva para trazabilidad (RF98/RF99).';

create or replace function public.validar_publicabilidad_evidencia()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.publicable and not exists (select 1 from public.consentimientos c
    where c.evidencia_id = new.id and c.revocado_en is null) then
    raise exception 'Una Evidencia publicable requiere consentimiento vigente' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.multimedia_publica_vigente()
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
    and exists (select 1 from public.consentimientos c where c.evidencia_id = e.id and c.revocado_en is null)
    and split_part(e.ruta_storage, '/', 2) = o.id::text
    and case e.origen_tipo
      when 'plan' then exists (select 1 from public.planes p
        where p.id = e.origen_id and p.eliminado_en is null)
      when 'accion' then exists (select 1 from public.acciones a
        join public.planes p on p.id = a.plan_id and p.eliminado_en is null
        where a.id = e.origen_id and a.eliminado_en is null)
      when 'acta' then exists (select 1 from public.actas a
        join public.planes p on p.id = a.plan_id and p.eliminado_en is null
        where a.id = e.origen_id and a.eliminado_en is null
          and (a.accion_id is null or exists (select 1 from public.acciones ac
            where ac.id = a.accion_id and ac.eliminado_en is null)))
      when 'donacion' then exists (select 1 from public.donaciones d
        where d.id = e.origen_id and d.eliminado_en is null)
    end;
$$;

create function public.revocar_consentimiento_evidencia(p_evidencia_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_pais uuid; v_cambios integer;
begin
  -- RF99/RNF38: no se confía en un rol o país recibido del solicitante.
  if not public.es_personal_fge() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select e.pais_id into v_pais from public.evidencias e
    where e.id = p_evidencia_id and e.eliminado_en is null for update;
  if v_pais is null or not public.puede_escribir_pais(v_pais) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.consentimientos set revocado_en = now()
    where evidencia_id = p_evidencia_id and revocado_en is null;
  get diagnostics v_cambios = row_count;
  if v_cambios > 0 then
    -- RF84: retirada atómica; el trigger diferido impide volver a publicarla.
    update public.evidencias set publicable = false where id = p_evidencia_id;
  end if;
  return v_cambios > 0;
end;
$$;
revoke all on function public.revocar_consentimiento_evidencia(uuid) from public, anon;
grant execute on function public.revocar_consentimiento_evidencia(uuid) to authenticated;
comment on function public.revocar_consentimiento_evidencia(uuid) is
  'RF84/RF99: revocación auditable e idempotente en el país autorizado, sin borrar la declaración.';
