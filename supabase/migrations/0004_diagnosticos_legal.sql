-- =====================================================================
-- 0004 · Diagnósticos y Expediente Legal
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF27, RF28, RF29-RF32, RF76, RF77 · HU11, HU12.
--
-- Revisión Pareja 2 (2026-09-15): el diagnostico traia solo raciones y
-- observaciones; RF27 enumera nueve campos y HU11 fija sus limites, asi
-- que se declaran como columnas y no dentro de un jsonb. El expediente
-- legal incorpora los cuatro datos de RF29 y el tipo de documento pasa
-- a enum cerrado (RF30). Se agregan las restricciones de RF28 y RF32.
-- =====================================================================

create type public.personalidad_juridica as enum ('si', 'no', 'en_proceso');
create type public.estado_documento      as enum ('pendiente', 'no_aplica', 'cargado');
create type public.periodicidad          as enum ('diaria', 'semanal', 'mensual');
create type public.tipo_documento_legal  as enum (
  'identidad_representante',   -- cedula o DNI del representante legal
  'identificacion_legal',      -- RUT, CUIT u otro equivalente segun el pais
  'estatutos'
);

-- ---------------------------------------------------------------------
-- Diagnostico: registro independiente de la ficha (RF27). Una fila
-- vigente por organizacion; cada guardado deja una copia en
-- diagnostico_versiones (RF76).
-- ---------------------------------------------------------------------
create table public.diagnosticos (
  id                       uuid primary key default gen_random_uuid(),
  organizacion_id          uuid not null unique references public.organizaciones (id) on delete cascade,
  pais_id                  uuid not null references public.paises (id),

  -- HU11: solo espacio_fisico es obligatorio; textos hasta 500, observaciones hasta 1000.
  mision                   text,
  vision                   text,
  espacio_fisico           boolean not null,
  infraestructura          text,
  espacios_disponibles     text,
  recursos_existentes      text,
  danos_detectados         text,
  necesidades_prioritarias text,
  observaciones            text,

  -- RF28: raciones con periodicidad obligatoria. Solo aplica a comedores.
  raciones                 integer,
  periodicidad             public.periodicidad,

  actualizado_por          uuid references public.perfiles (id),
  creado_en                timestamptz not null default now(),
  actualizado_en           timestamptz not null default now(),
  eliminado_en             timestamptz,

  constraint diagnosticos_limites_texto check (
    length(coalesce(mision, ''))                   <= 500 and
    length(coalesce(vision, ''))                   <= 500 and
    length(coalesce(infraestructura, ''))          <= 500 and
    length(coalesce(espacios_disponibles, ''))     <= 500 and
    length(coalesce(recursos_existentes, ''))      <= 500 and
    length(coalesce(danos_detectados, ''))         <= 500 and
    length(coalesce(necesidades_prioritarias, '')) <= 500 and
    length(coalesce(observaciones, ''))            <= 1000
  ),
  constraint diagnosticos_raciones_no_negativas check (raciones is null or raciones >= 0),
  constraint diagnosticos_raciones_con_periodicidad
    check (raciones is null or periodicidad is not null)
);

comment on table public.diagnosticos is
  'Diagnostico vigente de la organizacion (RF27). Registro aparte de la ficha; las versiones previas viven en diagnostico_versiones.';

-- RF76: cada actualizacion conserva la version anterior con fecha y autor.
create table public.diagnostico_versiones (
  id             uuid primary key default gen_random_uuid(),
  diagnostico_id uuid not null references public.diagnosticos (id) on delete cascade,
  datos          jsonb not null,                  -- instantanea completa de la fila
  creado_por     uuid references public.perfiles (id),
  creado_en      timestamptz not null default now()
);

create index diagnostico_versiones_diag on public.diagnostico_versiones (diagnostico_id, creado_en desc);

-- ---------------------------------------------------------------------
-- Expediente legal (RF29). Uno por organizacion.
-- ---------------------------------------------------------------------
create table public.expedientes_legales (
  id                    uuid primary key default gen_random_uuid(),
  organizacion_id       uuid not null unique references public.organizaciones (id) on delete cascade,
  pais_id               uuid not null references public.paises (id),
  personalidad_juridica public.personalidad_juridica not null,
  tipo_personalidad     text,                     -- PJ, ONG, Fundacion...
  numero_registro       text,                     -- RUT, CUIT u otro
  fecha_constitucion    date,
  vigencia_directiva    date,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  eliminado_en          timestamptz
);

-- ---------------------------------------------------------------------
-- Documentos del expediente (RF30-RF32). Tres tipos, uno por expediente.
-- "cargado" solo con archivo (RF32). PDF de hasta 10 MB: se valida en
-- la app y en la politica de Storage.
-- ---------------------------------------------------------------------
create table public.documentos_legales (
  id             uuid primary key default gen_random_uuid(),
  expediente_id  uuid not null references public.expedientes_legales (id) on delete cascade,
  tipo           public.tipo_documento_legal not null,
  estado         public.estado_documento not null default 'pendiente',
  ruta_storage   text,
  subido_por     uuid references public.perfiles (id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,

  unique (expediente_id, tipo),

  constraint documentos_cargado_con_archivo
    check (estado <> 'cargado' or ruta_storage is not null)
);
