-- =====================================================================
-- 0007 · Evidencias y Consentimientos
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF46-RF48, RF83, RF84, RF98 · HU18.
--
-- Revisión Pareja 2 (2026-09-15): RF47 exige que cada evidencia conserve
-- el registro de origen (tipo e identificador), el usuario que la subio
-- y una descripcion; faltaban los tres. El consentimiento pasa a
-- referenciar un perfil, porque RF98 exige saber quien declaro.
-- =====================================================================

create type public.origen_evidencia as enum ('accion', 'acta', 'plan', 'donacion');

create table public.evidencias (
  id             uuid primary key default gen_random_uuid(),
  pais_id        uuid not null references public.paises (id),

  -- RF47: registro de origen. Sin FK polimorfica: se valida en el modulo.
  origen_tipo    public.origen_evidencia not null,
  origen_id      uuid not null,

  descripcion    text not null,                    -- RF47
  nombre_archivo text not null,
  ruta_storage   text not null,
  mime_type      text not null,
  tamano_bytes   bigint not null,
  publicable     boolean not null default false,   -- RF84: solo lo marcado sale al sitio publico
  subida_por     uuid not null references public.perfiles (id),
  creado_en      timestamptz not null default now(),
  eliminado_en   timestamptz,

  constraint evidencias_tamano_positivo check (tamano_bytes > 0)
);

comment on table public.evidencias is
  'Metadatos de cada adjunto (RF47). El binario vive en Storage y se sirve con URL firmada de 5 minutos (RNF39).';

create index evidencias_origen on public.evidencias (origen_tipo, origen_id);
create index evidencias_pais   on public.evidencias (pais_id);
create index evidencias_publicables on public.evidencias (publicable) where publicable and eliminado_en is null;

-- ---------------------------------------------------------------------
-- Consentimiento (RF83, RF98): quien declaro, cuando, y si involucra
-- menores de edad (madre, padre o tutor).
-- ---------------------------------------------------------------------
create table public.consentimientos (
  id             uuid primary key default gen_random_uuid(),
  evidencia_id   uuid not null unique references public.evidencias (id) on delete cascade,
  declaracion    text not null,
  incluye_menores boolean not null default false,
  declarado_por  uuid not null references public.perfiles (id),   -- RF98
  creado_en      timestamptz not null default now()
);
