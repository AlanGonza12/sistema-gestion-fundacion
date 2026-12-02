-- =====================================================================
-- 0028 · Control de concurrencia optimista y politicas RLS de actas y
--        compromisos
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF41-RF45, RF81, RF82 · RNF3, RNF22, RNF38 · HU16, HU17.
-- Pruebas: supabase/tests/18_concurrencia_y_actas.sql
--
-- La 0027 la usa `0027_rls_diagnosticos.sql` (pareja 1, PR #8).
--
-- 1. RNF22. Tres coordinadores sobre la misma informacion hacen probable
--    que dos editen a la vez. Compromisos y acciones ya traian `version`
--    desde 0005 y 0006; organizaciones y planes no. Aqui se les agrega y un
--    trigger BEFORE UPDATE la incrementa en cada escritura, sin confiar en
--    lo que mande el cliente. El cliente compara contra la version que leyo
--    (`.eq('version', leida)`) y, si la fila no cambia, sabe que otro
--    guardo antes: src/lib/concurrencia.ts.
--
-- 2. Actas, asistentes y compromisos tenian RLS activo desde 0022 y
--    ninguna politica: nadie podia leerlos ni escribirlos. Se declaran las
--    de lectura y escritura. La lectura excluye al Invitado: la matriz de
--    visibilidad deja actas y compromisos solo a Coordinador y
--    Administrador (datos de contacto y antecedentes de terceros).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Version de fila
-- ---------------------------------------------------------------------
alter table public.organizaciones add column version integer not null default 1;
alter table public.planes         add column version integer not null default 1;

comment on column public.organizaciones.version is
  'Concurrencia optimista (RNF22): sube en cada UPDATE; el cliente la compara contra la que leyo.';
comment on column public.planes.version is
  'Concurrencia optimista (RNF22): sube en cada UPDATE; el cliente la compara contra la que leyo.';

create or replace function public.incrementar_version()
returns trigger
language plpgsql
as $$
begin
  new.version        := old.version + 1;
  new.actualizado_en := now();
  return new;
end;
$$;

comment on function public.incrementar_version() is
  'Trigger BEFORE UPDATE: version = anterior + 1 y actualizado_en = now(), ignore lo que envie el cliente (RNF22).';

create trigger organizaciones_incrementar_version
  before update on public.organizaciones
  for each row execute function public.incrementar_version();

create trigger planes_incrementar_version
  before update on public.planes
  for each row execute function public.incrementar_version();

create trigger acciones_incrementar_version
  before update on public.acciones
  for each row execute function public.incrementar_version();

create trigger compromisos_incrementar_version
  before update on public.compromisos
  for each row execute function public.incrementar_version();

-- ---------------------------------------------------------------------
-- 2. Quien es personal interno (Coordinador o Administrador)
-- ---------------------------------------------------------------------
create or replace function public.es_personal_fge()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select rol in ('coordinador', 'administrador') from public.perfil_actual()), false);
$$;

comment on function public.es_personal_fge() is
  'Verdadero para Coordinador o Administrador activos. El Invitado queda fuera de los datos personales (RF70).';

revoke all on function public.es_personal_fge() from public, anon;
grant execute on function public.es_personal_fge() to authenticated;

-- acta_asistentes no lleva pais_id: se resuelve por su acta.
create or replace function public.pais_de_acta(p_acta_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id from public.actas where id = p_acta_id;
$$;

revoke all on function public.pais_de_acta(uuid) from public, anon;
grant execute on function public.pais_de_acta(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Politicas de actas y compromisos
-- ---------------------------------------------------------------------
create policy actas_lectura_personal
  on public.actas for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(pais_id));

create policy actas_alta_pais_autorizado
  on public.actas for insert
  to authenticated
  with check (public.puede_escribir_pais(pais_id));

create policy actas_edicion_pais_autorizado
  on public.actas for update
  to authenticated
  using (public.puede_escribir_pais(pais_id))
  with check (public.puede_escribir_pais(pais_id));

create policy acta_asistentes_lectura_personal
  on public.acta_asistentes for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(public.pais_de_acta(acta_id)));

create policy acta_asistentes_alta_pais_autorizado
  on public.acta_asistentes for insert
  to authenticated
  with check (public.puede_escribir_pais(public.pais_de_acta(acta_id)));

create policy acta_asistentes_edicion_pais_autorizado
  on public.acta_asistentes for update
  to authenticated
  using (public.puede_escribir_pais(public.pais_de_acta(acta_id)))
  with check (public.puede_escribir_pais(public.pais_de_acta(acta_id)));

create policy compromisos_lectura_personal
  on public.compromisos for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(pais_id));

create policy compromisos_alta_pais_autorizado
  on public.compromisos for insert
  to authenticated
  with check (public.puede_escribir_pais(pais_id));

create policy compromisos_edicion_pais_autorizado
  on public.compromisos for update
  to authenticated
  using (public.puede_escribir_pais(pais_id))
  with check (public.puede_escribir_pais(pais_id));

-- Los asistentes no tienen `eliminado_en`: al editar un acta se reemplaza su
-- lista, asi que el borrado queda permitido, con el mismo criterio de pais
-- (la auditoria registra cada baja, 0017).
create policy acta_asistentes_baja_pais_autorizado
  on public.acta_asistentes for delete
  to authenticated
  using (public.puede_escribir_pais(public.pais_de_acta(acta_id)));

-- RNF26: actas y compromisos no se borran fisicamente; se marca `eliminado_en`.
revoke delete on public.actas, public.compromisos from anon, authenticated;
