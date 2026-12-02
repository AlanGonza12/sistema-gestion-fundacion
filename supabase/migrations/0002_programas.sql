-- =====================================================================
-- 0002 · Programas Institucionales y Líneas de Acción
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF13, RF14, RF15, RF71, RF72, RF73 · HU03.
--
-- Revisión Pareja 2 (2026-09-15): se agregan los campos que RF13 y RF73
-- exigen y que faltaban (resultados esperados, referencias ODS/ESG), y
-- objetivos_especificos pasa a obligatorio porque HU03 exige al menos uno.
-- =====================================================================

create type public.estado_programa as enum ('activo', 'cerrado');

create table public.programas (
  id                    uuid primary key default gen_random_uuid(),
  nombre                text not null unique,
  objetivo_general      text not null,
  objetivos_especificos text not null,           -- HU03: al menos uno
  descripcion           text not null,
  resultados_esperados  text not null,           -- RF13
  referencias_ods_esg   text,                    -- RF73: opcional
  imagen_url            text,                    -- RF73: WebP < 600 KB, validado en la app
  estado                public.estado_programa not null default 'activo',
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  eliminado_en          timestamptz
);

comment on table public.programas is
  'Programas Institucionales (RF13). Se cargan como datos, no como enum: cambiar el listado no requiere tocar codigo (RF71).';

-- ---------------------------------------------------------------------
-- Cada linea de accion tiene su propio resultado esperado (RF72): dentro
-- de Formalizacion, "inicio de actividades" y "domicilio comercial"
-- producen salidas distintas y no son intercambiables.
-- ---------------------------------------------------------------------
create table public.lineas_accion (
  id                 uuid primary key default gen_random_uuid(),
  programa_id        uuid not null references public.programas (id) on delete cascade,
  nombre             text not null,
  resultado_esperado text not null,              -- RF72
  orden              smallint not null default 0,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  eliminado_en       timestamptz,

  unique (programa_id, nombre)
);

create index lineas_accion_programa on public.lineas_accion (programa_id);
