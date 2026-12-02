-- 0035 · RF103: estructura e integridad. Diego (Pareja 3), SCRUM-43.
-- Aditiva: no retira asociaciones, no infiere lineas ni genera Planes.
-- Las politicas RLS y los consumidores se adaptan en sus frentes propios.

alter table public.acciones add column linea_accion_id uuid;
alter table public.acciones add constraint acciones_linea_accion_fkey
  foreign key (linea_accion_id) references public.lineas_accion(id) on delete restrict;
create index acciones_linea_accion on public.acciones(linea_accion_id);
comment on column public.acciones.linea_accion_id is
  'RF103: linea opcional del Programa del Plan; NULL no asigna ninguna linea.';

-- Una guarda privada serializa las escrituras que afectan cada relacion.
-- Se actualiza una fila real: ademas de READ COMMITTED, una instantanea vieja
-- en REPEATABLE READ/SERIALIZABLE recibe 40001, en lugar de admitir write skew.
-- No se duplica programa_id en acciones ni se modifican versiones de Planes
-- por editar una Accion. Las guardas se crean a demanda y no son datos de negocio.
create schema if not exists private;
create table private.rf103_guardas (
  tipo text not null check (tipo in ('plan', 'linea')),
  id uuid not null,
  revision bigint not null default 1,
  primary key (tipo, id)
);
alter table private.rf103_guardas enable row level security;
revoke all on private.rf103_guardas from public, anon, authenticated;

create function private.bloquear_relacion_rf103(p_tipo text, p_id uuid)
returns void language sql security definer set search_path = '' as $$
  insert into private.rf103_guardas(tipo, id) values (p_tipo, p_id)
  on conflict (tipo, id) do update
    set revision = private.rf103_guardas.revision + 1;
$$;
revoke all on function private.bloquear_relacion_rf103(text, uuid)
  from public, anon, authenticated;

-- SECURITY DEFINER solamente en triggers internos revocados: la integridad
-- debe incluir antecedentes que RLS no muestre al autor de la escritura.
-- No conceden permisos ni reemplazan USING/WITH CHECK de Salas.
create function private.validar_linea_accion_rf103()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_programa uuid;
  v_linea public.lineas_accion%rowtype;
  v_id uuid;
  v_plan_anterior uuid;
  v_linea_anterior uuid;
begin
  if tg_op = 'UPDATE' then
    if new.plan_id = old.plan_id
       and new.linea_accion_id is not distinct from old.linea_accion_id then
      return new; -- Edicion ordinaria: conserva tambien una linea archivada.
    end if;
    v_plan_anterior := old.plan_id;
    v_linea_anterior := old.linea_accion_id;
  end if;

  for v_id in select distinct x from unnest(array[new.plan_id, v_plan_anterior]) x
    where x is not null order by x
  loop
    perform private.bloquear_relacion_rf103('plan', v_id);
  end loop;
  for v_id in select distinct x from unnest(array[new.linea_accion_id, v_linea_anterior]) x
    where x is not null order by x
  loop
    perform private.bloquear_relacion_rf103('linea', v_id);
  end loop;

  if new.linea_accion_id is null then return new; end if;
  select programa_id into v_programa from public.planes where id = new.plan_id;
  if not found then
    raise exception 'El Plan no existe' using errcode = '23503';
  end if;
  select * into v_linea from public.lineas_accion where id = new.linea_accion_id;
  if not found then
    raise exception 'La linea de accion no existe' using errcode = '23503';
  end if;
  if v_linea.programa_id <> v_programa then
    raise exception 'La linea debe pertenecer al Programa del Plan' using errcode = '23514';
  end if;
  if v_linea.eliminado_en is not null then
    raise exception 'No se puede asignar una linea archivada' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.validar_linea_accion_rf103() from public, anon, authenticated;
create trigger acciones_validar_linea_rf103
  before insert or update of plan_id, linea_accion_id on public.acciones
  for each row execute function private.validar_linea_accion_rf103();

create function private.validar_programa_plan_rf103()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_programa public.programas%rowtype;
begin
  if tg_op = 'UPDATE' and new.programa_id = old.programa_id then return new; end if;
  perform private.bloquear_relacion_rf103('plan', new.id);

  -- FOR SHARE coordina el alta con el cierre/archivo concurrente del catalogo.
  select * into v_programa from public.programas where id = new.programa_id for share;
  if not found then
    raise exception 'El Programa no existe' using errcode = '23503';
  end if;
  if v_programa.estado <> 'activo' or v_programa.eliminado_en is not null then
    raise exception 'Solo se pueden crear Planes con Programas activos' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.acciones a join public.lineas_accion l on l.id = a.linea_accion_id
    where a.plan_id = new.id and l.programa_id <> new.programa_id
  ) then
    raise exception 'El cambio de Programa deja lineas incompatibles en el Plan'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.validar_programa_plan_rf103() from public, anon, authenticated;
create trigger planes_validar_programa_rf103
  before insert or update of programa_id on public.planes
  for each row execute function private.validar_programa_plan_rf103();

-- Tambien protege escrituras directas al catalogo. Archivar conserva referencias;
-- cambiar el Programa de una linea referenciada nunca rompe su historia.
create function private.validar_programa_linea_rf103()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.bloquear_relacion_rf103('linea', new.id);
  if new.programa_id is distinct from old.programa_id and exists (
    select 1 from public.acciones a join public.planes p on p.id = a.plan_id
    where a.linea_accion_id = new.id and p.programa_id <> new.programa_id
  ) then
    raise exception 'El cambio de Programa de la linea deja Acciones incompatibles'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.validar_programa_linea_rf103() from public, anon, authenticated;
create trigger lineas_validar_programa_rf103
  before update of programa_id, eliminado_en on public.lineas_accion
  for each row execute function private.validar_programa_linea_rf103();
