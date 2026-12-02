-- =====================================================================
-- 0026 · Organizaciones historicas solo lectura
--
-- PF-57
--
-- Permite:
--   - Editar organizaciones activas.
--   - Archivar organizaciones activas.
--   - Reactivar organizaciones historicas.
--
-- Bloquea:
--   - Modificar datos de organizaciones historicas.
-- =====================================================================


drop policy if exists organizaciones_edicion_pais_autorizado
on public.organizaciones;


drop policy if exists organizaciones_edicion_activas
on public.organizaciones;


create policy organizaciones_edicion_pais_autorizado
on public.organizaciones
for update
to authenticated
using (
  public.puede_escribir_pais(pais_id)
)
with check (
  public.puede_escribir_pais(pais_id)
);



create or replace function public.controlar_edicion_historicas()
returns trigger
language plpgsql
as $$
begin

  if old.estado = 'historica' then

    if new.estado <> 'activa' then
      raise exception 'Una organización histórica solo puede reactivarse';
    end if;

    new.archivada_en := null;

  end if;


  return new;

end;
$$;



drop trigger if exists trg_controlar_edicion_historicas
on public.organizaciones;


create trigger trg_controlar_edicion_historicas
before update on public.organizaciones
for each row
execute function public.controlar_edicion_historicas();