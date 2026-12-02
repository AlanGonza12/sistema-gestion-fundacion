-- =====================================================================
-- 0006 · Actas y Compromisos
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF41-RF45, RF81, RF82 · HU16, HU17.
--
-- Revisión Pareja 2 (2026-09-15): el contacto del responsable pasa a
-- obligatorio (RF43 lo exige), el compromiso puede colgar de una Accion
-- ademas del Acta (RF43, RF45), y acta_asistentes recibe clave primaria.
-- La regla "fecha no futura" (RF81) se valida en Zod: un CHECK sobre
-- current_date no es determinista y PostgreSQL no lo garantiza.
-- =====================================================================

create type public.estado_compromiso as enum ('pendiente', 'cumplido');

create table public.actas (
  id             uuid primary key default gen_random_uuid(),
  plan_id        uuid not null references public.planes (id) on delete cascade,
  accion_id      uuid references public.acciones (id) on delete cascade,
  pais_id        uuid not null references public.paises (id),
  fecha          date not null,                    -- RNF30
  objetivo       text not null,
  notas          text,                             -- HU16: opcional
  creada_por     uuid references public.perfiles (id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create index actas_plan  on public.actas (plan_id, fecha desc);  -- RF42: historial descendente
create index actas_pais  on public.actas (pais_id);

-- ---------------------------------------------------------------------
-- Asistentes: usuario del sistema o persona externa por nombre (HU16).
-- ---------------------------------------------------------------------
create table public.acta_asistentes (
  id             uuid primary key default gen_random_uuid(),
  acta_id        uuid not null references public.actas (id) on delete cascade,
  perfil_id      uuid references public.perfiles (id),
  nombre_externo text,
  creado_en      timestamptz not null default now(),

  constraint asistente_valido check (
    (perfil_id is not null and nombre_externo is null) or
    (perfil_id is null and nombre_externo is not null)
  )
);

create index acta_asistentes_acta on public.acta_asistentes (acta_id);

-- ---------------------------------------------------------------------
-- Compromisos (RF43). Dos estados (RF44). "Vencido" es un destacado
-- visual sobre un Pendiente con fecha pasada (RF82), no un estado.
-- ---------------------------------------------------------------------
create table public.compromisos (
  id             uuid primary key default gen_random_uuid(),
  acta_id        uuid references public.actas (id) on delete cascade,
  accion_id      uuid references public.acciones (id) on delete cascade,
  pais_id        uuid not null references public.paises (id),
  descripcion    text not null,
  responsable    text not null,
  contacto       text not null,                    -- RF43: informacion de contacto del responsable
  fecha_limite   date not null,                    -- RNF30
  estado         public.estado_compromiso not null default 'pendiente',
  version        integer not null default 1,       -- RNF22: concurrencia optimista
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,

  -- RF45: todo compromiso conserva su origen; al menos uno de los dos.
  constraint compromisos_con_origen check (acta_id is not null or accion_id is not null)
);

create index compromisos_acta        on public.compromisos (acta_id);
create index compromisos_accion      on public.compromisos (accion_id);
create index compromisos_seguimiento on public.compromisos (pais_id, fecha_limite)
  where estado = 'pendiente' and eliminado_en is null;
