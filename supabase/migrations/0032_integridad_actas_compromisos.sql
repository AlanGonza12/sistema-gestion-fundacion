-- =====================================================================
-- 0032 · Integridad de actas y compromisos en la base
--
-- PROPIEDAD: Pareja 2 (Bastian Salas), sobre hallazgos de la revision del
-- PR #10 (pareja 1).
-- Requerimientos: RF43, RF45, RF81 · RNF30, RNF38 · HU16, HU17.
-- Pruebas: supabase/tests/22_integridad_actas_compromisos.sql
--
-- `crear_acta_completa()` (0031) ya rechaza una fecha futura y una Accion
-- de otro Plan, pero un INSERT directo sobre las tablas se la salta: la
-- politica RLS solo mira el pais. La frontera es la base (RNF38), asi que
-- las dos reglas pasan a triggers que valen para cualquier camino.
--
-- 1. RF81: la fecha del acta no puede ser futura respecto del dia local del
--    pais del acta. El trigger se llama `actas_validar_fecha` para correr
--    despues de `actas_heredar_pais` (los BEFORE se ejecutan por orden
--    alfabetico): asi compara contra el pais real y no el declarado.
--
-- 2. RF43, RF45: un compromiso que cuelga de un acta y de una accion a la
--    vez debe referirse al mismo Plan. Sin esto se podia vincular un
--    compromiso de un acta del Plan A a una accion del Plan B.
-- =====================================================================

create or replace function public.validar_fecha_acta()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.fecha is not distinct from old.fecha then
    return new;
  end if;

  if new.fecha > public.fecha_local_pais(new.pais_id) then
    raise exception 'La fecha del acta no puede ser futura'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

comment on function public.validar_fecha_acta() is
  'Trigger BEFORE: rechaza actas con fecha posterior al dia local de su pais (RF81, RNF30).';

revoke all on function public.validar_fecha_acta() from public, anon, authenticated;

create trigger actas_validar_fecha
  before insert or update on public.actas
  for each row execute function public.validar_fecha_acta();

-- SECURITY DEFINER: el acta y la accion se leen sin RLS, para que la regla
-- no dependa de lo que el usuario alcance a ver.
create or replace function public.validar_origen_compromiso()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.acta_id is null or new.accion_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.acta_id is not distinct from old.acta_id
     and new.accion_id is not distinct from old.accion_id then
    return new;
  end if;

  if not exists (
    select 1
      from public.actas ac
      join public.acciones a on a.plan_id = ac.plan_id
     where ac.id = new.acta_id
       and a.id = new.accion_id
  ) then
    raise exception 'La Acción del Compromiso no pertenece al Plan del Acta'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

comment on function public.validar_origen_compromiso() is
  'Trigger BEFORE: un compromiso con acta y accion exige que ambas sean del mismo Plan (RF43, RF45).';

revoke all on function public.validar_origen_compromiso() from public, anon, authenticated;

create trigger compromisos_validar_origen
  before insert or update on public.compromisos
  for each row execute function public.validar_origen_compromiso();
