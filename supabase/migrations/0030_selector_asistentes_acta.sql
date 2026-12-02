-- =====================================================================
-- 0030 · Selector de asistentes internos para Actas
--
-- HU16 · RF41
--
-- Un Coordinador necesita buscar usuarios registrados para agregarlos
-- como asistentes de una reunión. La tabla perfiles no puede abrirse
-- directamente, porque su RLS permite al Coordinador leer solamente
-- su propio perfil.
--
-- Esta función SECURITY DEFINER expone exclusivamente:
--   - id
--   - nombre
--   - correo
--
-- y solo a personal interno activo (Administrador o Coordinador).
-- Los Invitados no pueden utilizarla.
-- =====================================================================

create or replace function public.listar_usuarios_internos_acta()
returns table (
  id uuid,
  nombre text,
  correo text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.es_personal_fge() then
    raise exception 'Solo el personal interno puede consultar asistentes'
      using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.nombre,
    p.correo
  from public.perfiles p
  where p.activo = true
    and p.rol in ('administrador', 'coordinador')
  order by p.nombre;
end;
$$;

comment on function public.listar_usuarios_internos_acta() is
  'Usuarios internos activos disponibles para el selector múltiple de asistentes de Actas (HU16, RF41).';

revoke all
  on function public.listar_usuarios_internos_acta()
  from public, anon;

grant execute
  on function public.listar_usuarios_internos_acta()
  to authenticated;