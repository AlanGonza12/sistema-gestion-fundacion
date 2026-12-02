-- =====================================================================
-- 0023 · Integridad de coberturas y contexto territorial
--
-- Requerimientos: RF06, RF07, RF08, RF18, RF66, RF67.
-- =====================================================================

-- La base protege las mismas invariantes que valida la interfaz: solo un
-- Coordinador activo puede cubrir otro pais activo, sin rangos superpuestos.
create or replace function public.validar_cobertura_temporal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pais_principal uuid;
begin
  if new.desde > new.hasta then
    raise exception 'La fecha de termino no puede ser anterior a la de inicio'
      using errcode = '23514';
  end if;

  select pais_id into v_pais_principal
  from public.perfiles
  where id = new.coordinador_id and rol = 'coordinador' and activo;

  if v_pais_principal is null then
    raise exception 'La cobertura exige un Coordinador activo'
      using errcode = '23514';
  end if;

  if v_pais_principal = new.pais_id then
    raise exception 'El pais adicional debe ser distinto del pais principal'
      using errcode = '23514';
  end if;

  if not exists (select 1 from public.paises where id = new.pais_id and activo) then
    raise exception 'El pais cubierto debe estar activo'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.perfiles
    where id = new.otorgada_por and rol = 'administrador' and activo
  ) then
    raise exception 'La cobertura debe ser otorgada por el Administrador activo'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and new.hasta is distinct from old.hasta then
    if old.revocada_en is not null
       or public.fecha_local_pais(old.pais_id) not between old.desde and old.hasta then
      raise exception 'Solo se puede extender una cobertura vigente'
        using errcode = '23514';
    end if;

    if new.hasta <= old.hasta or new.hasta_anterior is distinct from old.hasta then
      raise exception 'La extension debe avanzar y conservar el termino anterior'
        using errcode = '23514';
    end if;
  end if;

  if exists (
    select 1
    from public.cobertura_temporal c
    where c.coordinador_id = new.coordinador_id
      and c.pais_id = new.pais_id
      and c.revocada_en is null
      and c.id <> new.id
      and daterange(c.desde, c.hasta, '[]') && daterange(new.desde, new.hasta, '[]')
  ) then
    raise exception 'Ya existe una cobertura superpuesta para ese Coordinador y pais'
      using errcode = '23505';
  end if;

  return new;
end;
$$;

revoke all on function public.validar_cobertura_temporal() from public, anon, authenticated;

create trigger cobertura_temporal_validar
before insert or update on public.cobertura_temporal
for each row execute function public.validar_cobertura_temporal();

-- Devuelve solamente los territorios que la cuenta puede operar hoy. Las
-- coberturas se evaluan usando la fecha local del pais correspondiente.
create or replace function public.paises_operables()
returns table (
  id uuid,
  codigo text,
  nombre text,
  zona_horaria text,
  es_principal boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with perfil as (
    select rol, pais_id
    from public.perfiles
    where id = auth.uid() and activo
  )
  select
    p.id,
    p.codigo,
    p.nombre,
    p.zona_horaria,
    p.id = perfil.pais_id as es_principal
  from public.paises p
  cross join perfil
  where p.activo
    and (
      perfil.rol = 'administrador'
      or (
        perfil.rol = 'coordinador'
        and (
          p.id = perfil.pais_id
          or exists (
            select 1
            from public.cobertura_temporal c
            where c.coordinador_id = auth.uid()
              and c.pais_id = p.id
              and c.revocada_en is null
              and public.fecha_local_pais(p.id) between c.desde and c.hasta
          )
        )
      )
    )
  order by es_principal desc, p.nombre;
$$;

revoke all on function public.paises_operables() from public, anon;
grant execute on function public.paises_operables() to authenticated;
