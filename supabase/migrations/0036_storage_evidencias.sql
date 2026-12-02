-- =====================================================================
-- 0036 · Politicas de Storage del bucket `evidencias`
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T09.
-- Requerimientos: RF46, RF84, RF97 · RNF21, RNF26, RNF38, RNF39 · HU18.
-- Pruebas: supabase/tests/26_storage_evidencias.sql
--
-- La 0035 esta reservada para la adaptacion RF103 (Diego) y no toca
-- Storage; esta migracion no depende de ella.
--
-- 0028 dejo las politicas del bucket `evidencias` "exactamente como antes":
-- lectura con puede_leer_pais() sobre la primera carpeta. Como la lectura es
-- multipais para toda cuenta activa, el Invitado podia leer cualquier
-- archivo, tambien los no publicables y los de personas sin consentimiento
-- publico (RF84). La RLS de la tabla `evidencias` (0034) no protege el
-- binario: son politicas distintas (docs/arquitectura.md, «Archivos»).
--
-- Contrato de ruta (docs/arquitectura.md):
--     <pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>
--
-- Reglas:
--   * Lectura: solo si el objeto pertenece a una evidencia confirmada que
--     quien consulta puede ver. La subconsulta corre con la RLS de
--     `evidencias`, asi que el binario hereda exactamente sus reglas: el
--     Invitado solo alcanza lo publicable. Ademas, quien puede subir a una
--     ruta ve los objetos aun no confirmados de esa ruta, para limpiarlos.
--   * Subida: ruta con la forma del contrato, Organizacion existente en ese
--     pais y permiso de escritura en el.
--   * Sobrescritura: ninguna. Reemplazar el binario de una evidencia ya
--     registrada alteraria un antecedente (RNF26).
--   * Borrado: solo de objetos sin evidencia confirmada, para limpiar una
--     carga interrumpida o cancelada (RNF21). El binario de una evidencia
--     registrada no se borra.
-- =====================================================================

drop policy if exists evidencias_lectura_por_pais       on storage.objects;
drop policy if exists evidencias_escritura_por_pais     on storage.objects;
drop policy if exists evidencias_actualizacion_por_pais on storage.objects;
drop policy if exists evidencias_eliminacion_por_pais   on storage.objects;

-- Forma exacta de la ruta. Se valida antes de convertir a uuid: un cast
-- sobre texto arbitrario daria error en vez de una denegacion limpia.
create or replace function public.ruta_evidencia_valida(p_nombre text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_nombre ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                    'evidencias/'
                    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$';
$$;

comment on function public.ruta_evidencia_valida(text) is
  'Verdadero si el nombre sigue <pais_id>/<organizacion_id>/evidencias/<uuid>.<ext> (docs/arquitectura.md).';

-- La Organizacion de la ruta existe y es de ese pais. SECURITY DEFINER para
-- no depender de lo que el usuario alcance a leer.
create or replace function public.puede_subir_evidencia(p_nombre text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_pais         uuid;
  v_organizacion uuid;
begin
  if not public.ruta_evidencia_valida(p_nombre) then
    return false;
  end if;

  v_pais         := split_part(p_nombre, '/', 1)::uuid;
  v_organizacion := split_part(p_nombre, '/', 2)::uuid;

  return exists (
           select 1 from public.organizaciones o
            where o.id = v_organizacion
              and o.pais_id = v_pais
              and o.eliminado_en is null
         )
     and public.puede_escribir_pais(v_pais);
end;
$$;

comment on function public.puede_subir_evidencia(text) is
  'Ruta del contrato, Organizacion de ese pais y permiso de escritura en el (RF46, RNF38).';

-- Existencia de la evidencia sin RLS: decidir si un objeto es basura no
-- puede depender de lo que el usuario alcance a ver.
create or replace function public.objeto_evidencia_registrado(p_nombre text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.evidencias where ruta_storage = p_nombre);
$$;

revoke all on function public.objeto_evidencia_registrado(text) from public, anon;
grant execute on function public.objeto_evidencia_registrado(text) to authenticated;

revoke all on function public.ruta_evidencia_valida(text) from public, anon;
revoke all on function public.puede_subir_evidencia(text) from public, anon;
grant execute on function public.ruta_evidencia_valida(text) to authenticated;
grant execute on function public.puede_subir_evidencia(text) to authenticated;

create policy evidencias_objetos_lectura
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'evidencias'
    and (
      exists (
        select 1 from public.evidencias e
         where e.ruta_storage = storage.objects.name
           and e.eliminado_en is null
      )
      -- Quien puede subir a esa ruta ve sus cargas sin confirmar: sin esto
      -- no podria borrarlas, porque un DELETE solo alcanza filas visibles.
      or (public.puede_subir_evidencia(name) and not public.objeto_evidencia_registrado(name))
    )
  );

create policy evidencias_objetos_subida
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'evidencias'
    and public.puede_subir_evidencia(name)
  );

create policy evidencias_objetos_limpieza
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'evidencias'
    and public.puede_subir_evidencia(name)
    and not public.objeto_evidencia_registrado(name)
  );
