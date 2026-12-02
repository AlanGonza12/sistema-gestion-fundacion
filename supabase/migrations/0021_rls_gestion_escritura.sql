-- =====================================================================
-- 0021 · Las politicas de gestion autorizan la escritura con la funcion
--        de escritura, no con la de lectura
--
-- PROPIEDAD: Pareja 2 (Bastian Salas y Franccesco).
-- Requerimientos: RF05, RF07 · RNF3, RNF26, RNF38 · HU08.
-- Pruebas: supabase/tests/10_rls_gestion.sql
--
-- Deuda de la Fase 0. `0014_rls_gestion.sql` escribio las politicas de
-- escritura de organizaciones, planes y acciones con `puede_leer_pais()`.
-- Como la lectura es multipais para toda cuenta activa (RF05c), la
-- comprobacion se cumplia siempre y un Coordinador de Chile podia crear y
-- editar registros de Argentina: justo lo contrario de RNF3, que exige
-- denegar en el servidor toda escritura fuera de la jurisdiccion vigente.
-- La escritura pasa a `puede_escribir_pais()`, que es pais asignado o
-- cobertura temporal vigente ese dia (RF07).
--
-- El Gate 0 no lo detecto porque las pruebas pgTAP comprobaban la funcion
-- de forma aislada y nunca que las politicas la invocaran. La prueba 10
-- cierra ese hueco: ahora se verifica sobre las tablas reales.
--
-- Dos correcciones mas en el mismo archivo:
--
--   * Las politicas eran `FOR ALL`, de modo que habilitaban `DELETE`.
--     Ninguna tabla de gestion se borra fisicamente: se marca
--     `eliminado_en` (RNF26). El privilegio se revoca.
--
--   * `programas` aceptaba escritura de cualquier cuenta autenticada,
--     incluido un Invitado, que no escribe nunca (RNF3). Los Programas
--     Institucionales son globales y los administra el Administrador.
-- =====================================================================

-- ---------------------------------------------------------------------
-- organizaciones, planes y acciones: lectura multipais, escritura
-- restringida al pais autorizado.
-- ---------------------------------------------------------------------
do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['organizaciones', 'planes', 'acciones']
  loop
    execute format('drop policy if exists %I on public.%I',
                   'Escritura de ' || v_tabla || ' por pais', v_tabla);

    execute format($f$
      create policy %I on public.%I
        for insert to authenticated
        with check (public.puede_escribir_pais(pais_id))
    $f$, v_tabla || '_alta_pais_autorizado', v_tabla);

    execute format($f$
      create policy %I on public.%I
        for update to authenticated
        using (public.puede_escribir_pais(pais_id))
        with check (public.puede_escribir_pais(pais_id))
    $f$, v_tabla || '_edicion_pais_autorizado', v_tabla);

    -- RNF26: el borrado logico se hace con `eliminado_en`.
    execute format('revoke delete on public.%I from anon, authenticated', v_tabla);
  end loop;
end
$$;

-- El nombre de la politica de escritura de acciones difiere del patron
-- anterior en 0014; se limpia por si quedo alguna variante.
drop policy if exists "Escritura de acciones por pais" on public.acciones;
drop policy if exists "Escritura de organizaciones por pais" on public.organizaciones;
drop policy if exists "Escritura de planes por pais" on public.planes;

-- ---------------------------------------------------------------------
-- programas: catalogo global. Lo lee toda cuenta activa; lo escribe solo
-- el Administrador (RF13-RF15).
-- ---------------------------------------------------------------------
drop policy if exists "Escritura global de programas" on public.programas;
drop policy if exists "Lectura global de programas" on public.programas;

create policy programas_lectura_autenticada
  on public.programas for select
  to authenticated
  using (true);

create policy programas_alta_administrador
  on public.programas for insert
  to authenticated
  with check (public.es_administrador());

create policy programas_edicion_administrador
  on public.programas for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke delete on public.programas from anon, authenticated;
