-- =====================================================================
-- 0010 · Solicitudes de cotización, acceso de Invitado y Auditoría
--
-- PROPIEDAD: Pareja 1 (Alan y Pablo).
-- Requerimientos: RF09-RF12, RF69, RF86-RF89, RF100, RF64, RF96 ·
--                 HU23, HU24, HU05.
--
-- Revisión Pareja 2 (2026-09-15):
--   - Cotizacion: telefono y cantidad son opcionales (RF87); se agrega
--     la organizacion destinataria y el producto solicitado (RF87, RF88).
--   - Invitado: nombre y correo obligatorios, institucion y motivo
--     opcionales (RF09). La solicitud no es por pais: se quita pais_id.
--     El acceso guarda el hash del enlace, no el enlace, y admite
--     revocacion (RF69).
--   - Auditoria: solo la tabla e indices. El trigger que la alimenta y
--     la revocacion de UPDATE/DELETE (RF96) los agrega la Pareja 2 en
--     0013_auditoria.sql, que es su archivo.
-- =====================================================================

create type public.estado_cotizacion         as enum ('solicitada', 'en_gestion', 'cotizada', 'cerrada', 'rechazada');
create type public.estado_solicitud_invitado as enum ('pendiente', 'aprobada', 'rechazada', 'revocada');

-- ---------------------------------------------------------------------
-- Cotizacion (modulo externo). La envia una persona sin cuenta desde el
-- sitio publico (RF86) y la gestiona el Coordinador del pais (RF89,
-- RF100). No otorga acceso al sistema (RF102).
-- ---------------------------------------------------------------------
create table public.solicitudes_cotizacion (
  id                 uuid primary key default gen_random_uuid(),
  organizacion_id    uuid references public.organizaciones (id),   -- RF88: destinataria, si se eligio
  pais_id            uuid not null references public.paises (id),   -- RF89: enruta al Coordinador
  remitente_nombre   text not null,                                 -- RF87
  remitente_email    text not null,
  remitente_telefono text,                                          -- RF87: opcional
  producto           text not null,                                 -- organizacion o tipo de producto/servicio
  mensaje            text not null,                                 -- descripcion de lo requerido
  cantidad_estimada  numeric,                                       -- RF87: opcional
  estado             public.estado_cotizacion not null default 'solicitada',
  gestionada_por     uuid references public.perfiles (id),
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  eliminado_en       timestamptz,

  constraint cotizacion_cantidad_no_negativa check (cantidad_estimada is null or cantidad_estimada >= 0)
);

create index solicitudes_cotizacion_bandeja on public.solicitudes_cotizacion (pais_id, estado, creado_en desc);

-- ---------------------------------------------------------------------
-- Solicitud de acceso de Invitado (RF09, RF10). La aprueba o rechaza el
-- Administrador; solo la aprobacion genera un enlace.
-- ---------------------------------------------------------------------
create table public.solicitudes_invitado (
  id                 uuid primary key default gen_random_uuid(),
  solicitante_nombre text not null,                                 -- RF09: obligatorio
  solicitante_email  text not null,
  institucion        text,                                          -- RF09: opcional
  motivo             text,                                          -- RF09: opcional
  estado             public.estado_solicitud_invitado not null default 'pendiente',
  revisada_por       uuid references public.perfiles (id),
  revisada_en        timestamptz,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  eliminado_en       timestamptz
);

create index solicitudes_invitado_pendientes on public.solicitudes_invitado (estado, creado_en);

-- ---------------------------------------------------------------------
-- Enlace de acceso (RF10, RF11, RF69): un solo uso, 24 h desde el primer
-- uso, revocable. Se guarda el hash del token, nunca el token.
-- ---------------------------------------------------------------------
create table public.accesos_invitado (
  id            uuid primary key default gen_random_uuid(),
  solicitud_id  uuid not null references public.solicitudes_invitado (id) on delete cascade,
  token_hash    text not null unique,
  primer_uso    timestamptz,                                        -- RF11
  ip_primer_uso inet,
  vencimiento   timestamptz,                                        -- primer_uso + 24 h (RNF6)
  revocado_en   timestamptz,                                        -- RF69
  creado_en     timestamptz not null default now()
);

create index accesos_invitado_solicitud on public.accesos_invitado (solicitud_id);

-- =====================================================================
-- AUDITORIA (RF64). Tabla e indices unicamente.
--
-- La escritura la hacen triggers (0013) y ningun rol, incluido el
-- Administrador, puede modificarla ni borrarla (RF96): esa revocacion
-- tambien va en 0013.
-- =====================================================================
create table public.auditoria (
  id               uuid primary key default gen_random_uuid(),
  usuario_id       uuid,                          -- null en operaciones del sistema
  rol              public.rol_usuario,
  operacion        text not null,                 -- insert, update, delete, descarga, exportacion, login_ok, login_fallido...
  tabla            text not null,
  registro_id      uuid,                          -- null en eventos sin registro (login fallido)
  pais_id          uuid,
  datos_anteriores jsonb,
  datos_nuevos     jsonb,
  ip               inet,
  creado_en        timestamptz not null default now()   -- con zona (RNF30)
);

comment on table public.auditoria is
  'Registro inmutable (RF64, RF96). Solo INSERT; lo escriben triggers y funciones del sistema.';

create index auditoria_registro on public.auditoria (tabla, registro_id);
create index auditoria_usuario  on public.auditoria (usuario_id, creado_en desc);
create index auditoria_pais     on public.auditoria (pais_id, creado_en desc);
create index auditoria_fecha    on public.auditoria (creado_en desc);
