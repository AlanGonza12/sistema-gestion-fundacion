-- =====================================================================
-- 0027 · Políticas RLS para diagnósticos y su historial
--
-- Requerimientos: RF27, RF76 · RNF3, RNF38.
-- Las tablas `diagnosticos` y `diagnostico_versiones` tenían RLS activado
-- en 0022 sin políticas. Se declaran las políticas de lectura y escritura
-- según las reglas de acceso territorial.
-- =====================================================================

-- ---------------------------------------------------------------------
-- diagnosticos
-- ---------------------------------------------------------------------
create policy diagnosticos_lectura_pais
  on public.diagnosticos for select
  to authenticated
  using (public.puede_leer_pais(pais_id));

create policy diagnosticos_alta_pais
  on public.diagnosticos for insert
  to authenticated
  with check (public.puede_escribir_pais(pais_id));

create policy diagnosticos_edicion_pais
  on public.diagnosticos for update
  to authenticated
  using (public.puede_escribir_pais(pais_id))
  with check (public.puede_escribir_pais(pais_id));

revoke delete on public.diagnosticos from anon, authenticated;

-- ---------------------------------------------------------------------
-- Función auxiliar para resolver el país de un diagnóstico
-- ---------------------------------------------------------------------
create or replace function public.pais_de_diagnostico(p_diagnostico_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id from public.diagnosticos where id = p_diagnostico_id;
$$;

revoke all on function public.pais_de_diagnostico(uuid) from public, anon;
grant execute on function public.pais_de_diagnostico(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- diagnostico_versiones
-- ---------------------------------------------------------------------
create policy diagnostico_versiones_lectura_pais
  on public.diagnostico_versiones for select
  to authenticated
  using (public.puede_leer_pais(public.pais_de_diagnostico(diagnostico_id)));

create policy diagnostico_versiones_alta_pais
  on public.diagnostico_versiones for insert
  to authenticated
  with check (public.puede_escribir_pais(public.pais_de_diagnostico(diagnostico_id)));

revoke update, delete on public.diagnostico_versiones from anon, authenticated;
