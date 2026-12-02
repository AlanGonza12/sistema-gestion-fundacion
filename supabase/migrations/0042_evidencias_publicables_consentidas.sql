-- S3-T04 · RF84/RF98: una Evidencia publicable siempre tiene consentimiento.
-- Protege también las peticiones directas que no pasan por Astro Actions.

create or replace function public.validar_publicabilidad_evidencia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.publicable and not exists (
    select 1 from public.consentimientos c where c.evidencia_id = new.id
  ) then
    raise exception 'Una Evidencia publicable requiere consentimiento'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists evidencias_publicable_consentida on public.evidencias;
create constraint trigger evidencias_publicable_consentida
  after insert or update of publicable on public.evidencias
  deferrable initially deferred
  for each row execute function public.validar_publicabilidad_evidencia();
