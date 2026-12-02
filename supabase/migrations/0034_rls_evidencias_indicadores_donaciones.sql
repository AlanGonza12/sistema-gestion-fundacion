-- =====================================================================
-- 0034 · Politicas RLS de evidencias, indicadores y donaciones, y pais
--        de la evidencia
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF46-RF56, RF83-RF85, RF98 · RF70 (matriz de
-- visibilidad) · RNF3, RNF26, RNF38 · HU18, HU19, HU20.
-- Pruebas: supabase/tests/25_rls_evidencias_indicadores_donaciones.sql
--
-- Las tablas de la Fase 3 tienen RLS activo desde 0022 y ninguna politica:
-- nadie puede leerlas ni escribirlas. Aqui se declaran, con el mismo
-- criterio que el resto: lectura multipais para cuentas activas, escritura
-- solo en el pais autorizado (puede_escribir_pais), sin borrado fisico
-- donde existe `eliminado_en`.
--
-- Matriz de visibilidad (src/modules/visibilidad/matriz.ts):
--   * Evidencias publicables: tambien el Invitado. No publicables: solo
--     Coordinador y Administrador (RF84).
--   * Consentimientos: identifican a quien declaro y si hay menores; solo
--     personal interno (RF98).
--   * Indicadores: cifras agregadas, visibles para toda cuenta.
--   * Donaciones y respaldos: llevan la identidad del donante (RF12), que
--     el Invitado no ve. RLS no oculta columnas, asi que la fila entera
--     queda fuera para el; las cifras agregadas le llegaran por una
--     funcion del dashboard en la Fase 4.
--
-- Pais de la evidencia: su origen es polimorfico (accion, acta, plan o
-- donacion) y 0025 la dejo fuera del trigger que hereda el pais. Sin el, la
-- politica confiaria en el pais que declara el cliente, que es justo el
-- hueco que 0025 cerro para el resto.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Pais de la evidencia desde su origen
-- ---------------------------------------------------------------------
create or replace function public.pais_de_origen_evidencia(p_tipo public.origen_evidencia, p_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select case p_tipo
    when 'accion'   then (select pais_id from public.acciones   where id = p_id)
    when 'acta'     then (select pais_id from public.actas      where id = p_id)
    when 'plan'     then (select pais_id from public.planes     where id = p_id)
    when 'donacion' then (select pais_id from public.donaciones where id = p_id)
  end;
$$;

revoke all on function public.pais_de_origen_evidencia(public.origen_evidencia, uuid) from public, anon, authenticated;

-- SECURITY DEFINER: el origen se lee sin RLS, para que el pais resulte
-- siempre el real y no dependa de lo que el usuario alcance a ver.
create or replace function public.heredar_pais_evidencia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pais uuid;
begin
  v_pais := public.pais_de_origen_evidencia(new.origen_tipo, new.origen_id);

  if v_pais is null then
    raise exception 'El registro de origen de la evidencia (% %) no existe', new.origen_tipo, new.origen_id
      using errcode = '23503';
  end if;

  new.pais_id := v_pais;
  return new;
end;
$$;

comment on function public.heredar_pais_evidencia() is
  'Trigger BEFORE: valida que el origen de la evidencia exista y fija su pais desde el (RF47, RNF38).';

revoke all on function public.heredar_pais_evidencia() from public, anon, authenticated;

create trigger evidencias_heredar_pais
  before insert or update on public.evidencias
  for each row execute function public.heredar_pais_evidencia();

-- Si el origen cambia de pais (porque lo hizo su Organizacion, 0025), sus
-- evidencias lo siguen.
create or replace function public.propagar_pais_evidencias()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pais_id is distinct from old.pais_id then
    update public.evidencias
       set pais_id = new.pais_id
     where origen_id = new.id
       and origen_tipo = case tg_table_name
                           when 'acciones'   then 'accion'::public.origen_evidencia
                           when 'actas'      then 'acta'::public.origen_evidencia
                           when 'planes'     then 'plan'::public.origen_evidencia
                           when 'donaciones' then 'donacion'::public.origen_evidencia
                         end;
  end if;
  return new;
end;
$$;

revoke all on function public.propagar_pais_evidencias() from public, anon, authenticated;

create trigger acciones_propagar_pais_evidencias
  after update of pais_id on public.acciones
  for each row execute function public.propagar_pais_evidencias();
create trigger actas_propagar_pais_evidencias
  after update of pais_id on public.actas
  for each row execute function public.propagar_pais_evidencias();
create trigger planes_propagar_pais_evidencias
  after update of pais_id on public.planes
  for each row execute function public.propagar_pais_evidencias();
create trigger donaciones_propagar_pais_evidencias
  after update of pais_id on public.donaciones
  for each row execute function public.propagar_pais_evidencias();

-- ---------------------------------------------------------------------
-- 2. Evidencias (RF46, RF47, RF84)
-- ---------------------------------------------------------------------
create policy evidencias_lectura
  on public.evidencias for select
  to authenticated
  using (public.puede_leer_pais(pais_id) and (publicable or public.es_personal_fge()));

-- RF47: la evidencia registra quien la subio; no se puede atribuir a otro.
create policy evidencias_alta_pais_autorizado
  on public.evidencias for insert
  to authenticated
  with check (public.puede_escribir_pais(pais_id) and subida_por = auth.uid());

create policy evidencias_edicion_pais_autorizado
  on public.evidencias for update
  to authenticated
  using (public.puede_escribir_pais(pais_id))
  with check (public.puede_escribir_pais(pais_id));

-- ---------------------------------------------------------------------
-- 3. Consentimientos (RF83, RF98): la declaracion no se edita ni se borra.
-- ---------------------------------------------------------------------
create or replace function public.pais_de_evidencia(p_evidencia_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id from public.evidencias where id = p_evidencia_id;
$$;

revoke all on function public.pais_de_evidencia(uuid) from public, anon;
grant execute on function public.pais_de_evidencia(uuid) to authenticated;

create policy consentimientos_lectura_personal
  on public.consentimientos for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(public.pais_de_evidencia(evidencia_id)));

-- RF98: queda registrado quien declaro, y solo puede ser quien esta en sesion.
create policy consentimientos_alta_pais_autorizado
  on public.consentimientos for insert
  to authenticated
  with check (
    public.puede_escribir_pais(public.pais_de_evidencia(evidencia_id))
    and declarado_por = auth.uid()
  );

revoke update, delete on public.consentimientos from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Indicadores (RF49-RF51, RF85)
-- ---------------------------------------------------------------------
-- Catalogo cerrado: se lee, no se escribe desde la aplicacion (RF49).
create policy indicadores_lectura
  on public.indicadores for select
  to authenticated
  using (public.puede_leer_pais(null));

revoke insert, update, delete on public.indicadores from anon, authenticated;

create or replace function public.pais_de_accion(p_accion_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id from public.acciones where id = p_accion_id;
$$;

revoke all on function public.pais_de_accion(uuid) from public, anon;
grant execute on function public.pais_de_accion(uuid) to authenticated;

create policy accion_indicador_lectura
  on public.accion_indicador for select
  to authenticated
  using (public.puede_leer_pais(public.pais_de_accion(accion_id)));

create policy accion_indicador_alta_pais_autorizado
  on public.accion_indicador for insert
  to authenticated
  with check (public.puede_escribir_pais(public.pais_de_accion(accion_id)));

create policy accion_indicador_edicion_pais_autorizado
  on public.accion_indicador for update
  to authenticated
  using (public.puede_escribir_pais(public.pais_de_accion(accion_id)))
  with check (public.puede_escribir_pais(public.pais_de_accion(accion_id)));

-- Sin `eliminado_en`: quitar un indicador mal asociado es un borrado, que
-- la auditoria registra (0017).
create policy accion_indicador_baja_pais_autorizado
  on public.accion_indicador for delete
  to authenticated
  using (public.puede_escribir_pais(public.pais_de_accion(accion_id)));

-- ---------------------------------------------------------------------
-- 5. Donaciones y respaldos (RF52-RF56): fuera del Invitado (RF12)
-- ---------------------------------------------------------------------
create policy donaciones_lectura_personal
  on public.donaciones for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(pais_id));

create policy donaciones_alta_pais_autorizado
  on public.donaciones for insert
  to authenticated
  with check (public.puede_escribir_pais(pais_id));

create policy donaciones_edicion_pais_autorizado
  on public.donaciones for update
  to authenticated
  using (public.puede_escribir_pais(pais_id))
  with check (public.puede_escribir_pais(pais_id));

create or replace function public.pais_de_donacion(p_donacion_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id from public.donaciones where id = p_donacion_id;
$$;

revoke all on function public.pais_de_donacion(uuid) from public, anon;
grant execute on function public.pais_de_donacion(uuid) to authenticated;

create policy donacion_respaldos_lectura_personal
  on public.donacion_respaldos for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(public.pais_de_donacion(donacion_id)));

create policy donacion_respaldos_alta_pais_autorizado
  on public.donacion_respaldos for insert
  to authenticated
  with check (
    public.puede_escribir_pais(public.pais_de_donacion(donacion_id))
    and subido_por = auth.uid()
  );

-- Un respaldo es prueba de la donacion: no se edita ni se borra.
revoke update, delete on public.donacion_respaldos from anon, authenticated;

-- RNF26: las tablas con `eliminado_en` no se borran fisicamente.
revoke delete on public.evidencias, public.donaciones from anon, authenticated;
