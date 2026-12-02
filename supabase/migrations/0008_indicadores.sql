-- =====================================================================
-- 0008 · Indicadores
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF49, RF50, RF51, RF85 · HU19.
--
-- Revisión Pareja 2 (2026-09-15): el catalogo es cerrado (RF49) y con
-- unidad identica en los tres paises (RF85); se carga aqui, en la
-- migracion, no en el seed, para que exista en cualquier entorno. Meta
-- y resultado no admiten negativos (RNF28).
-- =====================================================================

create table public.indicadores (
  id      text primary key,           -- coincide con INDICADORES en src/lib/constants.ts
  nombre  text not null,
  unidad  text not null               -- RF85: la misma en todos los paises
);

comment on table public.indicadores is
  'Catalogo estandarizado (RF49). Cerrado: no se agregan indicadores desde la aplicacion.';

insert into public.indicadores (id, nombre, unidad) values
  ('numero_beneficiarios',  'Número de beneficiarios',  'personas'),
  ('numero_participantes',  'Número de participantes',  'personas'),
  ('numero_capacitaciones', 'Número de capacitaciones', 'capacitaciones'),
  ('numero_raciones',       'Número de raciones',       'raciones'),
  ('acciones_ejecutadas',   'Acciones ejecutadas',      'acciones');

-- ---------------------------------------------------------------------
-- Indicador asociado a una accion, con meta obligatoria y resultado
-- posterior (RF50, RF51).
-- ---------------------------------------------------------------------
create table public.accion_indicador (
  accion_id    uuid not null references public.acciones (id) on delete cascade,
  indicador_id text not null references public.indicadores (id),
  meta         numeric not null,
  resultado    numeric,
  resultado_en timestamptz,
  primary key (accion_id, indicador_id),

  constraint accion_indicador_meta_no_negativa      check (meta >= 0),
  constraint accion_indicador_resultado_no_negativo check (resultado is null or resultado >= 0)
);
