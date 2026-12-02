-- 31 · RF99: solicitudes de datos personales, trazabilidad y concurrencia.
begin;
select plan(12);

select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', (select id from public.perfiles where correo = 'admin@fge.org'),
    'role', 'authenticated'
  )::text,
  true
);
set local role authenticated;

insert into public.solicitudes_datos_personales (
  tipo, solicitante, datos_afectados, detalle, pais_id, responsable_id, registrada_por
)
select 'acceso', 'Persona RF99', 'Evidencia de actividad', 'Solicita conocer sus datos.',
  p.id, a.id, a.id
from public.paises p
cross join public.perfiles a
where p.codigo = 'CL' and a.correo = 'admin@fge.org'
returning id \gset solicitud_

select ok(exists(
  select 1 from public.solicitudes_datos_personales
  where id = :'solicitud_id'
    and tipo = 'acceso'
    and datos_afectados = 'Evidencia de actividad'
    and estado = 'pendiente'
    and responsable_id is not null
    and registrada_por = (select id from public.perfiles where correo = 'admin@fge.org')
), 'RF99: registra tipo, datos, estado y responsables');

select ok(exists(
  select 1 from public.auditoria
  where tabla = 'solicitudes_datos_personales' and registro_id = :'solicitud_id'
    and operacion = 'INSERT'
), 'RF99: el alta queda auditada');

select is(
  (select version from public.solicitudes_datos_personales where id = :'solicitud_id'),
  1,
  'RF99: la solicitud comienza en version 1'
);

update public.solicitudes_datos_personales
set estado = 'resuelta', resolucion = 'Se entregó el registro solicitado.', responsable_id =
  (select id from public.perfiles where correo = 'admin@fge.org')
where id = :'solicitud_id' and version = 1;

select is(
  (select estado::text from public.solicitudes_datos_personales where id = :'solicitud_id'),
  'resuelta',
  'RF99: permite resolver la solicitud con una resolución'
);
select is(
  (select version from public.solicitudes_datos_personales where id = :'solicitud_id'),
  2,
  'RF99: resolver incrementa la versión'
);
select ok(
  (select resuelto_en is not null from public.solicitudes_datos_personales where id = :'solicitud_id'),
  'RF99: registra fecha de resolución'
);
select ok(exists(
  select 1 from public.auditoria
  where tabla = 'solicitudes_datos_personales' and registro_id = :'solicitud_id'
    and operacion = 'UPDATE'
), 'RF99: la resolución queda auditada');

select is(
  (select count(*)::int from public.solicitudes_datos_personales
   where id = :'solicitud_id' and version = 1),
  0,
  'RF99: una versión obsoleta no sobrescribe la solicitud'
);

select throws_ok(
  $$ insert into public.solicitudes_datos_personales
       (tipo, solicitante, datos_afectados, detalle, registrada_por)
     values ('acceso', 'Persona RF99', '', 'Detalle',
       (select id from public.perfiles where correo = 'admin@fge.org')) $$,
  '23514', null,
  'RF99: rechaza datos afectados vacíos'
);

select throws_ok(
  format($sql$ update public.solicitudes_datos_personales
     set estado = 'resuelta', resolucion = null, responsable_id = null
     where id = %L $sql$, :'solicitud_id'),
  '23514', null,
  'RF99: no se puede resolver sin responsable y resolución'
);

reset role;
select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', (select id from public.perfiles where correo = 'invitado@fge.org'),
    'role', 'authenticated'
  )::text,
  true
);
set local role authenticated;

select throws_ok(
  $$ insert into public.solicitudes_datos_personales
       (tipo, solicitante, datos_afectados, detalle, pais_id, registrada_por)
     values ('acceso', 'Invitado', 'Datos', 'Detalle',
       (select id from public.paises where codigo = 'CL'),
       (select id from public.perfiles where correo = 'invitado@fge.org')) $$,
  '42501', null,
  'RF99: el Invitado no registra solicitudes'
);

select is(
  (select count(*)::int from public.solicitudes_datos_personales where id = :'solicitud_id'),
  0,
  'RF99: el Invitado no ve solicitudes de datos personales'
);

reset role;
select * from finish();
rollback;
