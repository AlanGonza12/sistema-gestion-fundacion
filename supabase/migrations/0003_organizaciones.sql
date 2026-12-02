-- =====================================================================
-- 0003 · Organizaciones
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF20, RF22-RF26, RF33, RF75, RF78 · HU09, HU10, HU13.
--
-- Revisión Pareja 2 (2026-09-15): se agregan las restricciones que el
-- documento exige en la base y no solo en el formulario (RNF28 y RF24),
-- y los indices que la busqueda (RF20) y RLS por pais van a necesitar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Busqueda insensible a acentos (RF20). `unaccent` no es IMMUTABLE y una
-- columna generada lo exige; el envoltorio fija el diccionario y lo
-- declara inmutable, que es la practica documentada por PostgreSQL.
-- ---------------------------------------------------------------------
create extension if not exists unaccent with schema extensions;

create or replace function public.f_unaccent(text)
  returns text
  language sql
  immutable
  strict
  set search_path = public, extensions
as $func$
  select extensions.unaccent('extensions.unaccent', $1);
$func$;

create type public.tipo_organizacion as enum (
  'comedor_solidario_merendero',
  'centro_comunitario',
  'emprendimiento_uv_mas',
  'otra'
);

create type public.estado_organizacion as enum ('activa', 'historica');

create table public.organizaciones (
  id                      uuid primary key default gen_random_uuid(),
  nombre                  text not null,
  representante           text not null,               -- representante legal, dirigente o lider
  telefono                jsonb not null,               -- {numero, tipo: fijo|movil, titular} (RF22)
  correo                  jsonb not null,               -- {posee:true, direccion, titular} | {posee:false} (RF23)
  redes_sociales          jsonb not null,               -- {posee:true, enlaces[]} | {posee:false} (RF23)
  pais_id                 uuid not null references public.paises (id),
  region                  text not null,
  comuna                  text not null,
  direccion               text not null,
  tipo                    public.tipo_organizacion not null,
  tipo_otro               text,
  publico_objetivo        text not null,
  beneficiarios_atendidos integer not null,
  descripcion             text not null,
  objetivos_acordados     text,                         -- RF75
  estado                  public.estado_organizacion not null default 'activa',
  archivada_en            timestamptz,
  nombre_normalizado      text generated always as (lower(public.f_unaccent(nombre))) stored,
  creado_en               timestamptz not null default now(),
  actualizado_en          timestamptz not null default now(),
  eliminado_en            timestamptz,

  -- RNF28: campos cuantitativos no admiten negativos.
  constraint organizaciones_beneficiarios_no_negativos
    check (beneficiarios_atendidos >= 0),

  -- RF24: al elegir "Otra" el tipo se especifica por texto, maximo 50.
  constraint organizaciones_tipo_otra_especificado
    check (tipo <> 'otra' or (tipo_otro is not null and length(tipo_otro) between 1 and 50)),

  -- RF26: una organizacion historica lleva la fecha en que se archivo.
  constraint organizaciones_historica_con_fecha
    check (estado <> 'historica' or archivada_en is not null)
);

comment on table public.organizaciones is
  'Ficha de identificacion (RF22). El diagnostico y el expediente legal son registros aparte.';

create index organizaciones_pais         on public.organizaciones (pais_id);
create index organizaciones_estado       on public.organizaciones (pais_id, estado);
create index organizaciones_nombre_busq  on public.organizaciones (nombre_normalizado text_pattern_ops);

-- ---------------------------------------------------------------------
-- Asociacion Organizacion-Programa (RF33) y lineas aplicables (RF78).
-- ---------------------------------------------------------------------
create table public.organizacion_programa (
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  programa_id     uuid not null references public.programas (id) on delete cascade,
  creado_en       timestamptz not null default now(),
  primary key (organizacion_id, programa_id)
);

create table public.organizacion_linea_accion (
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  linea_accion_id uuid not null references public.lineas_accion (id) on delete cascade,
  creado_en       timestamptz not null default now(),
  primary key (organizacion_id, linea_accion_id)
);
