-- =====================================================================
-- 0037 · Nombres del personal interno para mostrar autoria
--
-- PROPIEDAD: Pareja 2 (Bastian Salas) · S3-T10.
-- Requerimientos: RF47, RF98 · RF70 · RNF38.
-- Pruebas: supabase/tests/27_nombres_personal.sql
--
-- RF47 exige mostrar quien subio cada evidencia (y RF98 quien declaro el
-- consentimiento). La politica de `perfiles` solo deja leer el propio
-- perfil, asi que el nombre de otro Coordinador llegaria vacio. En vez de
-- abrir la tabla, que tiene correo, rol y estado, esta funcion entrega solo
-- id y nombre, solo de Coordinadores y Administradores, y solo a personal
-- interno. El Invitado no la puede usar: no ve autores.
-- =====================================================================

create or replace function public.nombres_personal(p_ids uuid[])
returns table (id uuid, nombre text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.es_personal_fge() then
    raise exception 'Solo el personal interno consulta autores'
      using errcode = '42501';
  end if;

  return query
  select p.id, p.nombre
    from public.perfiles p
   where p.id = any (p_ids)
     and p.rol in ('administrador', 'coordinador');
end;
$$;

comment on function public.nombres_personal(uuid[]) is
  'Id y nombre del personal interno indicado, para mostrar autoria (RF47, RF98). Solo para Coordinador y Administrador.';

revoke all on function public.nombres_personal(uuid[]) from public, anon;
grant execute on function public.nombres_personal(uuid[]) to authenticated;
