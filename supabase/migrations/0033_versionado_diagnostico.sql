-- =====================================================================
-- 0033 · El historial del diagnostico lo escribe la base
--
-- PROPIEDAD: Pareja 2 (Bastian Salas), sobre la revision de seguridad del
-- PR #8 (pareja 1).
-- Requerimientos: RF27, RF76 · RNF26, RNF38 · HU11.
-- Pruebas: supabase/tests/23_versionado_diagnostico.sql
--
-- Hasta aqui guardarDiagnostico() insertaba la version anterior en
-- diagnostico_versiones y despues actualizaba el diagnostico, en dos
-- llamadas sueltas desde el servidor de la aplicacion:
--
--   * si la segunda fallaba, el historial quedaba con una version que nunca
--     dejo de ser la vigente;
--   * la instantanea y su fecha las armaba el cliente, y la politica de
--     0027 permitia a cualquier Coordinador del pais insertar versiones a
--     mano: el historial se podia fabricar;
--   * `actualizado_en` lo fijaba el reloj de la aplicacion.
--
-- Ahora un trigger BEFORE UPDATE guarda la fila anterior en la misma
-- transaccion que la actualizacion y fija `actualizado_en` con la hora de
-- la base. Igual que la auditoria (0013, 0017), el historial solo lo
-- escribe la base: se retira el INSERT directo.
-- =====================================================================

create or replace function public.versionar_diagnostico()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.diagnostico_versiones (diagnostico_id, datos, creado_por, creado_en)
  values (old.id, to_jsonb(old), old.actualizado_por, old.actualizado_en);

  new.actualizado_en := now();
  return new;
end;
$$;

comment on function public.versionar_diagnostico() is
  'Trigger BEFORE UPDATE: guarda la version anterior del diagnostico con su fecha y autor (RF76).';

revoke all on function public.versionar_diagnostico() from public, anon, authenticated;

create trigger diagnosticos_versionar
  before update on public.diagnosticos
  for each row execute function public.versionar_diagnostico();

-- El historial ya no se escribe desde la aplicacion.
drop policy if exists diagnostico_versiones_alta_pais on public.diagnostico_versiones;
revoke insert on public.diagnostico_versiones from anon, authenticated;
