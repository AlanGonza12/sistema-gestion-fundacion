-- =====================================================================
-- 0009 · Donaciones
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF52-RF56 · HU20.
--
-- Revisión Pareja 2 (2026-09-15): la tabla traia tipo, estado, monto y
-- descripcion. RF52 a RF54 enumeran ademas fecha, programa, donante,
-- tipo de donante, origen, cantidad, unidad, moneda y metodo de
-- valorizacion. Se agregan todos; `monto` pasa a `valor_estimado`.
-- =====================================================================

create type public.tipo_donacion   as enum ('dinero', 'producto', 'servicio', 'insumos', 'otro');
create type public.estado_donacion as enum ('comprometida', 'recibida', 'entregada', 'cerrada');

create table public.donaciones (
  id                   uuid primary key default gen_random_uuid(),
  organizacion_id      uuid not null references public.organizaciones (id) on delete cascade,
  programa_id          uuid references public.programas (id),        -- RF52: cuando corresponda
  pais_id              uuid not null references public.paises (id),
  fecha                date not null,                                 -- RF52 · RNF30

  -- Donante (RF52). El Invitado no accede a esta identidad (RF12).
  donante              text not null,
  tipo_donante         text not null,             -- empresa, persona, organizacion
  origen               text,

  -- Clasificacion (RF53)
  tipo                 public.tipo_donacion not null,
  descripcion          text not null,
  cantidad             numeric,
  unidad               text,

  -- Valorizacion (RF54)
  valor_estimado       numeric,
  moneda               text,                      -- CLP, ARS, UYU, USD
  metodo_valorizacion  text,

  estado               public.estado_donacion not null default 'comprometida',
  registrada_por       uuid references public.perfiles (id),
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  eliminado_en         timestamptz,

  -- RNF28
  constraint donaciones_cantidad_no_negativa check (cantidad is null or cantidad >= 0),
  constraint donaciones_valor_no_negativo    check (valor_estimado is null or valor_estimado >= 0),
  -- RF53: si hay cantidad, hay unidad.
  constraint donaciones_cantidad_con_unidad  check (cantidad is null or unidad is not null),
  -- RF54: si hay valor, hay moneda.
  constraint donaciones_valor_con_moneda     check (valor_estimado is null or moneda is not null)
);

create index donaciones_organizacion on public.donaciones (organizacion_id);
create index donaciones_pais         on public.donaciones (pais_id, fecha desc);

-- ---------------------------------------------------------------------
-- Respaldos (RF56): comprobante, acta de entrega, certificado, fotografia.
-- ---------------------------------------------------------------------
create type public.tipo_respaldo_donacion as enum ('comprobante', 'acta_entrega', 'certificado', 'fotografia');

create table public.donacion_respaldos (
  id            uuid primary key default gen_random_uuid(),
  donacion_id   uuid not null references public.donaciones (id) on delete cascade,
  tipo_respaldo public.tipo_respaldo_donacion not null,
  ruta_storage  text not null,
  subido_por    uuid references public.perfiles (id),
  creado_en     timestamptz not null default now()
);

create index donacion_respaldos_donacion on public.donacion_respaldos (donacion_id);
