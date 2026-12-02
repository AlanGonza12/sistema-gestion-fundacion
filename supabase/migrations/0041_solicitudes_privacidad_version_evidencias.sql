-- S3-T04 · RF99, consentimiento reforzado y concurrencia de Evidencias.
-- Nueva migración aditiva: no reescribe ni limpia datos históricos.

-- ---------------------------------------------------------------------
-- 1. Evidencias versionadas para edición optimista (RNF22).
-- ---------------------------------------------------------------------
alter table public.evidencias
  add column if not exists version integer not null default 1;

alter table public.evidencias
  drop constraint if exists evidencias_version_positiva;

alter table public.evidencias
  add constraint evidencias_version_positiva check (version > 0);

create or replace function public.incrementar_version_evidencia()
returns trigger
language plpgsql
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

drop trigger if exists evidencias_version_trigger on public.evidencias;
create trigger evidencias_version_trigger
  before update on public.evidencias
  for each row execute function public.incrementar_version_evidencia();

-- Cuando hay menores, la declaración debe dejar constancia de la autorización
-- de madre, padre o tutor. La frase completa queda en el texto auditable.
alter table public.consentimientos
  drop constraint if exists consentimiento_menores_declaracion;

alter table public.consentimientos
  add constraint consentimiento_menores_declaracion
  check (not incluye_menores or declaracion ~* '(madre|padre|tutor)') not valid;

-- ---------------------------------------------------------------------
-- 2. RF99 · solicitudes de datos personales.
-- ---------------------------------------------------------------------
do $$
begin
  create type public.tipo_solicitud_privacidad as enum ('acceso', 'rectificacion', 'eliminacion');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.estado_solicitud_privacidad as enum ('pendiente', 'en_revision', 'resuelta', 'rechazada');
exception when duplicate_object then null;
end $$;

create table if not exists public.solicitudes_datos_personales (
  id               uuid primary key default gen_random_uuid(),
  tipo             public.tipo_solicitud_privacidad not null,
  solicitante      text not null,
  datos_afectados  text not null,
  detalle          text not null,
  pais_id          uuid references public.paises (id),
  estado           public.estado_solicitud_privacidad not null default 'pendiente',
  responsable_id   uuid references public.perfiles (id),
  registrada_por   uuid not null references public.perfiles (id),
  resolucion       text,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  resuelto_en     timestamptz,
  version          integer not null default 1,

  constraint solicitudes_privacidad_textos_no_vacios check (
    btrim(solicitante) <> '' and btrim(datos_afectados) <> '' and btrim(detalle) <> ''
  ),
  constraint solicitudes_privacidad_version_positiva check (version > 0),
  constraint solicitudes_privacidad_resolucion_coherente check (
    estado in ('pendiente', 'en_revision')
    or (responsable_id is not null and resolucion is not null and btrim(resolucion) <> '' and resuelto_en is not null)
  )
);

create index if not exists solicitudes_privacidad_estado on public.solicitudes_datos_personales (estado, creado_en desc);
create index if not exists solicitudes_privacidad_pais on public.solicitudes_datos_personales (pais_id, creado_en desc);

comment on table public.solicitudes_datos_personales is
  'RF99: solicitudes de acceso, rectificacion o eliminacion, con responsable y resolucion trazables.';

create or replace function public.actualizar_solicitud_privacidad()
returns trigger
language plpgsql
as $$
begin
  new.version := old.version + 1;
  new.actualizado_en := now();
  if new.estado in ('resuelta', 'rechazada') and old.estado not in ('resuelta', 'rechazada') then
    new.resuelto_en := coalesce(new.resuelto_en, now());
  elsif new.estado in ('pendiente', 'en_revision') then
    new.resuelto_en := null;
  end if;
  return new;
end;
$$;

drop trigger if exists solicitudes_privacidad_version_trigger on public.solicitudes_datos_personales;
create trigger solicitudes_privacidad_version_trigger
  before update on public.solicitudes_datos_personales
  for each row execute function public.actualizar_solicitud_privacidad();

alter table public.solicitudes_datos_personales enable row level security;

create policy solicitudes_privacidad_lectura_personal
  on public.solicitudes_datos_personales for select
  to authenticated
  using (public.es_personal_fge() and public.puede_leer_pais(pais_id));

create policy solicitudes_privacidad_alta_personal
  on public.solicitudes_datos_personales for insert
  to authenticated
  with check (
    public.es_personal_fge()
    and registrada_por = auth.uid()
    and (pais_id is null or public.puede_escribir_pais(pais_id))
  );

create policy solicitudes_privacidad_edicion_personal
  on public.solicitudes_datos_personales for update
  to authenticated
  using (public.es_personal_fge() and public.puede_escribir_pais(pais_id))
  with check (public.es_personal_fge() and public.puede_escribir_pais(pais_id));

revoke delete on public.solicitudes_datos_personales from anon, authenticated;

-- 0017 no podia incluir una tabla creada después. RF99 también queda auditado.
drop trigger if exists solicitudes_privacidad_auditoria_trigger on public.solicitudes_datos_personales;
create trigger solicitudes_privacidad_auditoria_trigger
  after insert or update or delete on public.solicitudes_datos_personales
  for each row execute function public.registrar_auditoria();
