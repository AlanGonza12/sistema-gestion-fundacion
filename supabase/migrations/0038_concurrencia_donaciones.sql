-- S3-T02 · RF52–RF55 / RNF22, RNF28. Migración aditiva de Pareja 3.
-- Reutiliza RLS (0034), herencia territorial (0025) y auditoría (0017).
alter table public.donaciones add column version integer not null default 1;
comment on column public.donaciones.version is
  'Concurrencia optimista: comparar la versión leída; cada UPDATE la incrementa en la base.';
create trigger donaciones_incrementar_version
  before update on public.donaciones
  for each row execute function public.incrementar_version();

-- NOT VALID conserva antecedentes; las nuevas escrituras cumplen el contrato.
-- numeric admite NaN/Infinity: >= 0 por sí solo no los rechaza.
alter table public.donaciones
  add constraint donaciones_cantidad_finita check (cantidad is null or cantidad < 'Infinity'::numeric) not valid,
  add constraint donaciones_valor_finito check (valor_estimado is null or valor_estimado < 'Infinity'::numeric) not valid,
  add constraint donaciones_unidad_no_vacia check (cantidad is null or nullif(btrim(unidad), '') is not null) not valid,
  add constraint donaciones_valorizacion_completa check (
    valor_estimado is null or (
      moneda ~ '^[A-Z]{3}$' and nullif(btrim(metodo_valorizacion), '') is not null
    )
  ) not valid;

-- El contexto de los binarios no se reubica desde este módulo. Coordina
-- cambios de receptor y nuevas asociaciones en la fila de la Donación.
create function public.donacion_conservar_contexto_archivos()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.organizacion_id is distinct from old.organizacion_id and (
    exists(select 1 from public.donacion_respaldos where donacion_id = old.id)
    or exists(select 1 from public.evidencias where origen_tipo = 'donacion' and origen_id = old.id)
  ) then
    raise exception 'La Donación tiene archivos asociados; su contexto debe conservarse.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.donacion_conservar_contexto_archivos() from public, anon, authenticated;
create trigger donaciones_conservar_contexto_archivos before update of organizacion_id on public.donaciones
  for each row execute function public.donacion_conservar_contexto_archivos();

create function public.donacion_bloquear_contexto_archivo()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if tg_table_name = 'evidencias' then
    if new.origen_tipo <> 'donacion' then return new; end if;
    v_id := new.origen_id;
  else
    v_id := new.donacion_id;
  end if;
  -- RLS sigue actuando: SECURITY INVOKER, sin cliente privilegiado.
  perform id from public.donaciones where id = v_id for update;
  if not found then
    raise exception 'La Donación no existe o no se puede modificar.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.donacion_bloquear_contexto_archivo() from public, anon, authenticated;
create trigger donacion_respaldos_bloquear_contexto before insert on public.donacion_respaldos
  for each row execute function public.donacion_bloquear_contexto_archivo();
create trigger evidencias_donacion_bloquear_contexto before insert or update of origen_tipo, origen_id on public.evidencias
  for each row execute function public.donacion_bloquear_contexto_archivo();
