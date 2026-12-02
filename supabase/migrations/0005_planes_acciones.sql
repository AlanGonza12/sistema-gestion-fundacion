-- =====================================================================
-- 0005 · Planes de Intervención y Acciones
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF34-RF40, RF79, RF80 · HU14, HU15.
--
-- Revisión Pareja 2 (2026-09-15): el plan traia un solo campo
-- `objetivos`; RF34 separa objetivo general, objetivos especificos y
-- resultado esperado. Se agregan las restricciones de RF79 (fechas) y
-- RF39 (motivo obligatorio al cancelar), que deben vivir en la base y no
-- solo en el formulario.
-- =====================================================================

create type public.estado_accion as enum ('no_iniciada', 'en_desarrollo', 'cancelada', 'cumplida');

create table public.planes (
  id                    uuid primary key default gen_random_uuid(),
  organizacion_id       uuid not null references public.organizaciones (id) on delete cascade,
  programa_id           uuid not null references public.programas (id),
  pais_id               uuid not null references public.paises (id),
  nombre                text not null,
  situacion             text not null,             -- situacion o necesidad que aborda
  objetivo_general      text not null,
  objetivos_especificos text not null,             -- RF34: uno o mas
  resultado_esperado    text not null,
  responsable_id        uuid not null references public.perfiles (id),
  fecha_inicio          date not null,             -- RNF30: DATE, nunca TIMESTAMP
  fecha_termino         date not null,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  eliminado_en          timestamptz,

  -- RF79
  constraint planes_fechas_coherentes check (fecha_termino >= fecha_inicio)
);

comment on table public.planes is
  'Plan de Intervencion (RF34). El porcentaje de avance se calcula desde sus acciones (RF36); no se almacena.';

create index planes_organizacion on public.planes (organizacion_id);
create index planes_pais         on public.planes (pais_id);

-- ---------------------------------------------------------------------
-- Acciones. Cuatro estados asignables (RF38). "Vencida" NO es un estado:
-- se deriva de fecha_termino en cada consulta (RF80) y por eso no hay
-- columna para ella. La urgencia tampoco se almacena (RF59).
-- ---------------------------------------------------------------------
create table public.acciones (
  id                 uuid primary key default gen_random_uuid(),
  plan_id            uuid not null references public.planes (id) on delete cascade,
  pais_id            uuid not null references public.paises (id),
  nombre             text not null,
  responsable_id     uuid not null references public.perfiles (id),
  fecha_inicio       date not null,
  fecha_termino      date not null,
  estado             public.estado_accion not null default 'no_iniciada',
  motivo_cancelacion text,
  version            integer not null default 1,     -- RNF22: concurrencia optimista
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  eliminado_en       timestamptz,

  -- RF79
  constraint acciones_fechas_coherentes check (fecha_termino >= fecha_inicio),

  -- RF39: cancelar exige motivo.
  constraint acciones_cancelada_con_motivo
    check (estado <> 'cancelada' or (motivo_cancelacion is not null and length(motivo_cancelacion) > 0))
);

create index acciones_plan      on public.acciones (plan_id);
create index acciones_pais      on public.acciones (pais_id);
-- Seguimiento (RF57-RF60): las vistas de proximas a vencer filtran por estado y fecha.
create index acciones_vencimiento on public.acciones (pais_id, fecha_termino)
  where estado in ('no_iniciada', 'en_desarrollo') and eliminado_en is null;
