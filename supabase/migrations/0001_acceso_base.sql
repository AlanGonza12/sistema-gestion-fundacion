-- =====================================================================
-- 0001 · Tablas base de acceso: paises, perfiles, cobertura_temporal
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo). Este archivo es la propuesta de
-- contrato que la Pareja 2 necesita para escribir las funciones de acceso
-- y sus pruebas. Se somete a la sesion conjunta de esquema de la Fase 0;
-- lo que ahi se acuerde reemplaza esta version.
--
-- Requerimientos: RF03, RF04, RF06, RF66, RF68 · RNF24, RNF26, RNF30
-- =====================================================================

-- ---------------------------------------------------------------------
-- Roles con cuenta. El Visitante del sitio publico no tiene cuenta y por
-- eso no figura: es todo usuario sin sesion.
-- ---------------------------------------------------------------------
create type public.rol_usuario as enum ('administrador', 'coordinador', 'invitado');

-- ---------------------------------------------------------------------
-- Paises (RF04). Nodo raiz de la estructura territorial.
-- ---------------------------------------------------------------------
create table public.paises (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique,            -- ISO 3166-1 alfa-2: CL, AR, UY
  nombre             text not null,
  codigo_telefonico  text not null,                   -- +56, +54, +598
  zona_horaria       text not null,                   -- America/Santiago, ...
  activo             boolean not null default true,   -- RNF26: nunca se elimina
  creado_en          timestamptz not null default now()
);

comment on table public.paises is
  'Paises habilitados (RF04). Un pais con organizaciones no se elimina: se desactiva.';

-- ---------------------------------------------------------------------
-- Perfiles (RF03, RF68). Uno por usuario de auth.users. Fuente de verdad
-- del rol y del pais asignado: las funciones de acceso leen de aqui, no
-- del JWT, para que un cambio de rol o de pais aplique sin reemitir token.
-- ---------------------------------------------------------------------
create table public.perfiles (
  id              uuid primary key references auth.users (id) on delete restrict,
  rol             public.rol_usuario not null,
  pais_id         uuid references public.paises (id),
  nombre          text not null,
  correo          text not null unique,
  activo          boolean not null default true,     -- RF03: desactivar, no borrar
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  -- Un Coordinador siempre tiene pais principal (HU01). El Administrador
  -- no lo necesita: su alcance es global.
  constraint perfiles_coordinador_con_pais
    check (rol <> 'coordinador' or pais_id is not null)
);

comment on table public.perfiles is
  'Rol y pais de cada usuario (RF03). La cuenta de Administrador es unica (RF68).';

-- RF68: una sola cuenta con rol de Administrador activa.
create unique index perfiles_un_solo_administrador
  on public.perfiles ((rol))
  where rol = 'administrador' and activo;

-- ---------------------------------------------------------------------
-- Cobertura temporal (RF06, RF07, RF66, RF67).
--
-- Las fechas son DATE, no TIMESTAMP (RNF30): una cobertura vence "el dia
-- 20", no "el dia 20 a las 00:00 de alguna zona horaria". El corte a las
-- 23:59 del pais autorizado (RF07) lo resuelve la funcion de acceso al
-- comparar contra la fecha local de ese pais.
--
-- Extender = actualizar `hasta` conservando el valor previo en
-- `hasta_anterior`. Revocar = marcar `revocada_en`. Nunca se borra.
-- ---------------------------------------------------------------------
create table public.cobertura_temporal (
  id              uuid primary key default gen_random_uuid(),
  coordinador_id  uuid not null references public.perfiles (id),
  pais_id         uuid not null references public.paises (id),
  motivo          text not null,
  desde           date not null,
  hasta           date not null,
  hasta_anterior  date,                               -- RF66: rastro de la extension
  revocada_en     timestamptz,                        -- RF66: revocacion anticipada
  otorgada_por    uuid not null references public.perfiles (id),
  creado_en       timestamptz not null default now(),

  constraint cobertura_rango_valido check (hasta >= desde),
  constraint cobertura_extension_hacia_adelante
    check (hasta_anterior is null or hasta > hasta_anterior)
);

comment on table public.cobertura_temporal is
  'Autorizacion del Administrador para que un Coordinador gestione otro pais por un periodo (HU04).';

create index cobertura_temporal_vigencia
  on public.cobertura_temporal (coordinador_id, pais_id, desde, hasta)
  where revocada_en is null;
