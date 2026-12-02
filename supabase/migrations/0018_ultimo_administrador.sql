-- =====================================================================
-- 0018 · La ultima cuenta activa de Administrador no se desactiva
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF68 · HU06.
-- Pruebas: supabase/tests/07_ultimo_administrador.sql
--
-- 0001 garantiza con un indice unico que no haya dos Administradores
-- activos (RF68), pero nada impedia dejar cero: el propio Administrador
-- podia desactivarse o cambiarse el rol y el sistema quedaba sin nadie
-- que pudiera crear cuentas. El Gate 0 exige que eso sea imposible, y
-- como toda regla de acceso vive en la base y no en la aplicacion, va en
-- un trigger que ningun cliente puede saltarse.
-- =====================================================================

create or replace function public.proteger_ultimo_administrador()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Solo interesa la fila que deja de ser un Administrador activo.
  if old.rol = 'administrador' and old.activo
     and (new.rol <> 'administrador' or not new.activo) then
    if not exists (
      select 1 from public.perfiles
       where rol = 'administrador' and activo and id <> old.id
    ) then
      raise exception 'RF68: no se puede desactivar ni cambiar el rol de la ultima cuenta activa de Administrador'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger perfiles_ultimo_administrador
  before update on public.perfiles
  for each row execute function public.proteger_ultimo_administrador();
