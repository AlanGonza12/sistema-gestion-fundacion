-- =====================================================================
-- 0025 · El pais de un registro lo decide su padre, no quien lo envia
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF05, RF19 · RNF3, RNF38 · Gate 1 ("verificado desde la
-- interfaz y con una peticion directa al servidor").
--
-- Las politicas de escritura evaluan puede_escribir_pais(pais_id) sobre la
-- columna que manda el cliente, y nada obligaba a que esa columna coincidiera
-- con la del padre. Un Coordinador de Chile podia crear, con una peticion
-- directa, un Plan con pais_id de Chile colgado de una Organizacion
-- argentina: la politica veia "Chile" y lo aceptaba. La interfaz no lo
-- permitia porque crearPlan() toma el pais de la Organizacion, pero la
-- frontera de seguridad es la base, no la interfaz (RNF38).
--
-- Aqui un trigger BEFORE reemplaza pais_id por el del padre en cada
-- insercion y actualizacion. Como RLS evalua WITH CHECK sobre la fila ya
-- modificada por los triggers BEFORE, la politica pasa a comprobar el pais
-- real: la peticion cruzada se rechaza con 42501.
--
-- Evidencias queda fuera: su origen es polimorfico (origen_tipo, origen_id)
-- y lo resuelve su modulo en la Fase 3. Las solicitudes de cotizacion
-- tambien: su pais lo elige quien escribe desde el sitio publico (RF89).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Recibe pares (tabla_padre, columna_fk) en TG_ARGV y usa el primero cuya
-- columna no sea nula. Compromisos tiene dos origenes posibles (acta o
-- accion, RF45); el resto, uno.
--
-- SECURITY DEFINER: el padre se lee sin pasar por RLS, para que el pais
-- resulte siempre el real y no dependa de lo que el usuario alcance a ver.
-- ---------------------------------------------------------------------
create or replace function public.heredar_pais()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fila  jsonb := to_jsonb(new);
  v_padre uuid;
  v_pais  uuid;
  i       integer := 0;
begin
  while i < tg_nargs loop
    v_padre := (v_fila ->> tg_argv[i + 1])::uuid;

    if v_padre is not null then
      execute format('select pais_id from public.%I where id = $1', tg_argv[i])
        into v_pais
        using v_padre;

      if v_pais is null then
        raise exception 'El registro padre (%.%) no existe', tg_argv[i], v_padre
          using errcode = '23503';
      end if;

      new.pais_id := v_pais;
      return new;
    end if;

    i := i + 2;
  end loop;

  return new;
end;
$$;

comment on function public.heredar_pais() is
  'Trigger BEFORE: fija pais_id desde el registro padre para que RLS evalue el pais real (RNF38).';

revoke all on function public.heredar_pais() from public, anon, authenticated;

create trigger planes_heredar_pais
  before insert or update on public.planes
  for each row execute function public.heredar_pais('organizaciones', 'organizacion_id');

create trigger acciones_heredar_pais
  before insert or update on public.acciones
  for each row execute function public.heredar_pais('planes', 'plan_id');

create trigger actas_heredar_pais
  before insert or update on public.actas
  for each row execute function public.heredar_pais('planes', 'plan_id');

create trigger compromisos_heredar_pais
  before insert or update on public.compromisos
  for each row execute function public.heredar_pais('actas', 'acta_id', 'acciones', 'accion_id');

create trigger diagnosticos_heredar_pais
  before insert or update on public.diagnosticos
  for each row execute function public.heredar_pais('organizaciones', 'organizacion_id');

create trigger expedientes_legales_heredar_pais
  before insert or update on public.expedientes_legales
  for each row execute function public.heredar_pais('organizaciones', 'organizacion_id');

create trigger donaciones_heredar_pais
  before insert or update on public.donaciones
  for each row execute function public.heredar_pais('organizaciones', 'organizacion_id');

-- ---------------------------------------------------------------------
-- Si una Organizacion cambia de pais, sus Planes la siguen, y con ellos
-- sus Acciones y Actas. Sin esto, el trigger solo corregiria cada hijo la
-- proxima vez que alguien lo editara.
-- ---------------------------------------------------------------------
create or replace function public.propagar_pais_organizacion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pais_id is distinct from old.pais_id then
    update public.planes set pais_id = new.pais_id where organizacion_id = new.id;
    update public.diagnosticos set pais_id = new.pais_id where organizacion_id = new.id;
    update public.expedientes_legales set pais_id = new.pais_id where organizacion_id = new.id;
    update public.donaciones set pais_id = new.pais_id where organizacion_id = new.id;
  end if;
  return new;
end;
$$;

create or replace function public.propagar_pais_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pais_id is distinct from old.pais_id then
    update public.acciones set pais_id = new.pais_id where plan_id = new.id;
    update public.actas set pais_id = new.pais_id where plan_id = new.id;
  end if;
  return new;
end;
$$;

create or replace function public.propagar_pais_origen_compromiso()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pais_id is distinct from old.pais_id then
    if tg_table_name = 'actas' then
      update public.compromisos set pais_id = new.pais_id where acta_id = new.id;
    else
      update public.compromisos set pais_id = new.pais_id where accion_id = new.id and acta_id is null;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.propagar_pais_organizacion() from public, anon, authenticated;
revoke all on function public.propagar_pais_plan() from public, anon, authenticated;
revoke all on function public.propagar_pais_origen_compromiso() from public, anon, authenticated;

create trigger organizaciones_propagar_pais
  after update of pais_id on public.organizaciones
  for each row execute function public.propagar_pais_organizacion();

create trigger planes_propagar_pais
  after update of pais_id on public.planes
  for each row execute function public.propagar_pais_plan();

create trigger actas_propagar_pais
  after update of pais_id on public.actas
  for each row execute function public.propagar_pais_origen_compromiso();

create trigger acciones_propagar_pais
  after update of pais_id on public.acciones
  for each row execute function public.propagar_pais_origen_compromiso();

-- ---------------------------------------------------------------------
-- Corrige lo que ya estuviera desalineado antes de esta migracion. En los
-- entornos actuales no hay filas afectadas; se deja por si algun entorno
-- las tiene. El orden importa: padres antes que hijos.
-- ---------------------------------------------------------------------
update public.planes p set pais_id = o.pais_id
  from public.organizaciones o where o.id = p.organizacion_id and p.pais_id <> o.pais_id;
update public.acciones a set pais_id = p.pais_id
  from public.planes p where p.id = a.plan_id and a.pais_id <> p.pais_id;
update public.actas a set pais_id = p.pais_id
  from public.planes p where p.id = a.plan_id and a.pais_id <> p.pais_id;
update public.compromisos c set pais_id = a.pais_id
  from public.actas a where a.id = c.acta_id and c.pais_id <> a.pais_id;
update public.compromisos c set pais_id = a.pais_id
  from public.acciones a where a.id = c.accion_id and c.acta_id is null and c.pais_id <> a.pais_id;
