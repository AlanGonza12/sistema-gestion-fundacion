-- Diego · S5-T02 · Roles reales, consentimiento de acceso y revocación.
begin;
select no_plan();
select set_config('test.admin', (select id::text from public.perfiles where rol='administrador' and activo), true);
insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data) values
  ('e5020000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.invitados@fge.test', '', now(), now(), now(), '{}', '{}');
insert into public.perfiles(id, rol, pais_id, nombre, correo) values
  ('e5020000-0000-4000-8000-000000000002', 'coordinador', (select id from public.paises where codigo = 'CL'), 'Coord prueba', 'coord.invitados@fge.test');

insert into public.organizaciones(id,nombre,representante,telefono,correo,redes_sociales,pais_id,
  region,comuna,direccion,tipo,publico_objetivo,beneficiarios_atendidos,descripcion)
values('e5020000-0000-4000-8000-000000000010','Organización T02','CONTACTO_SECRETO',
  '{"numero":"123456789","tipo":"movil","titular":"organizacion"}','{"posee":false}','{"posee":false}',
  (select id from public.paises where codigo='CL'),'Región','Comuna','CONTACTO_SECRETO','centro_comunitario','Familias',12,'Descripción permitida');
insert into public.planes(id,organizacion_id,programa_id,pais_id,nombre,situacion,objetivo_general,
  objetivos_especificos,resultado_esperado,responsable_id,fecha_inicio,fecha_termino)
values('e5020000-0000-4000-8000-000000000011','e5020000-0000-4000-8000-000000000010',
  (select id from public.programas order by nombre limit 1),(select id from public.paises where codigo='CL'),
  'Plan T02','Privada','Objetivo permitido','Privados','Privado','e5020000-0000-4000-8000-000000000002',current_date,current_date+30);
insert into public.acciones(plan_id,pais_id,nombre,responsable_id,fecha_inicio,fecha_termino,estado,motivo_cancelacion)
select 'e5020000-0000-4000-8000-000000000011',(select id from public.paises where codigo='CL'),
  'Acción '||estado,'e5020000-0000-4000-8000-000000000002',current_date,current_date+10,
  estado::public.estado_accion,case when estado='cancelada' then 'Prueba' else null end
from unnest(array['cumplida','cancelada','no_iniciada']) estado;

set local role anon;
select is(public.solicitar_acceso_invitado(' Ana ', ' ANA@EJEMPLO.TEST '), true, 'RF09: solicitud pública mínima');
select throws_ok($$select public.solicitar_acceso_invitado(' ', 'a@b.test')$$, '22023', null, 'nombre obligatorio en base');
select throws_ok($$select public.solicitar_acceso_invitado('Ana', 'invalido')$$, '22023', null, 'correo obligatorio en base');
select is((select count(*)::int from public.solicitudes_invitado), 0, 'anon no lista solicitudes');
select is((select count(*)::int from public.accesos_invitado), 0, 'anon no lee hashes');
select throws_ok($$select public.listar_solicitudes_invitado()$$, '42501', null, 'anon no llama bandeja administrativa');
select throws_ok($$insert into public.solicitudes_invitado(solicitante_nombre, solicitante_email, estado)
  values('Otro','otro@ejemplo.test','aprobada')$$, '42501', null, 'petición directa no inserta solicitudes aprobadas');
reset role;
select set_config('test.solicitud', (select id::text from public.solicitudes_invitado where solicitante_email = 'ana@ejemplo.test'), true);
select is((select estado::text from public.solicitudes_invitado where id = current_setting('test.solicitud')::uuid), 'pendiente', 'solicitar no aprueba');
select is((select count(*)::int from public.accesos_invitado where solicitud_id = current_setting('test.solicitud')::uuid), 0, 'solicitar no genera acceso');

select set_config('request.jwt.claims', '{"sub":"e5020000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.decidir_solicitud_invitado(current_setting('test.solicitud')::uuid,
  'aprobar', repeat('a',64), gen_random_uuid())$$, '42501', null, 'Coordinador no aprueba');
select throws_ok($$select public.listar_solicitudes_invitado()$$, '42501', null, 'Coordinador no lista solicitudes');
reset role;
select set_config('request.jwt.claims', json_build_object('sub',current_setting('test.admin'),'role','authenticated')::text, true);
set local role authenticated;
select set_config('test.acceso', public.decidir_solicitud_invitado(current_setting('test.solicitud')::uuid,
  'aprobar', encode(extensions.digest(repeat('a',64), 'sha256'),'hex'), 'e5020000-0000-4000-8000-000000000003')->>'accesoId', true);
select is((public.listar_solicitudes_invitado('aprobada')->'solicitudes'->0->>'correo'), 'ana@ejemplo.test', 'admin consulta identidad normalizada');
select throws_ok($$select public.decidir_solicitud_invitado(current_setting('test.solicitud')::uuid,
  'rechazar', repeat('a',64), gen_random_uuid())$$, '40001', null, 'decisión concurrente/repetida no sobrescribe');
select is(public.confirmar_envio_invitado(current_setting('test.acceso')::uuid,
  'e5020000-0000-4000-8000-000000000003', false), true, 'fallo de correo conservado');
reset role;
select set_config('request.jwt.claims', '{}', true);
set local role anon;
select throws_ok($$select public.consumir_enlace_invitado(repeat('a',64),repeat('b',64))$$,
  '42501', null, 'fallo de envío no habilita enlace');
reset role;

select set_config('request.jwt.claims', json_build_object('sub',current_setting('test.admin'),'role','authenticated')::text, true);
set local role authenticated;
select lives_ok($$select public.reemitir_acceso_invitado(current_setting('test.solicitud')::uuid,
  encode(extensions.digest(repeat('c',64),'sha256'),'hex'), 'e5020000-0000-4000-8000-000000000004')$$, 'reintento reemplaza emisión');
select throws_ok($$select public.confirmar_envio_invitado(current_setting('test.acceso')::uuid,
  'e5020000-0000-4000-8000-000000000003',true,'viejo')$$, '40001', null, 'respuesta de envío anterior no activa otro enlace');
select is(public.confirmar_envio_invitado(current_setting('test.acceso')::uuid,
  'e5020000-0000-4000-8000-000000000004',true,'prueba'), true, 'confirma emisión vigente');
reset role;
select set_config('request.jwt.claims', '{}', true);
set local role anon;
select throws_ok($$select public.consumir_enlace_invitado(repeat('a',64),repeat('b',64))$$, '42501', null, 'enlace de emisión anterior rechazado');
select throws_ok($$select public.consumir_enlace_invitado(encode(extensions.digest(repeat('c',64),'sha256'),'hex'), repeat('b',64))$$,
  '42501', null, 'hash almacenado no funciona como enlace bearer');
select is((public.consumir_enlace_invitado(repeat('c',64),repeat('b',64))->>'nombre'), 'Ana', 'primer uso registra identidad');
select throws_ok($$select public.consumir_enlace_invitado(repeat('c',64),repeat('d',64))$$, '42501', null, 'segundo consumo rechazado');
select is((public.consultar_sesion_invitado(repeat('b',64))->>'nombre'), 'Ana', 'sesión distinta habilitada');
select throws_ok($$select public.consultar_sesion_invitado(encode(extensions.digest(repeat('b',64),'sha256'),'hex'))$$,
  '42501', null, 'hash de sesión robado no equivale al secreto');
select throws_ok($$select public.consultar_registros_invitado(repeat('b',64),'actas',gen_random_uuid())$$,
  '22023', null, 'categoría restringida rechazada en servidor de base');
select ok(position('CONTACTO_SECRETO' in public.consultar_registros_invitado(repeat('b',64),'organizaciones',
  (select id from public.paises where codigo='CL'))::text)=0,
  'RF12: la consulta real no expone contactos ni dirección');
select is((public.consultar_registros_invitado(repeat('b',64),'planes',(select id from public.paises where codigo='CL'),
  'e5020000-0000-4000-8000-000000000010')->'datos'->0->>'porcentajeAvance')::integer,50,
  'planes calculan avance sin contar acciones canceladas');
select throws_ok($$select public.consultar_registros_invitado(repeat('b',64),'acciones',
  (select id from public.paises where codigo='CL'),'e5020000-0000-4000-8000-000000000010',
  'e5020000-0000-4000-8000-000000000011')$$,'22023',null,'detalle de acciones denegado incluso con padres válidos');
select throws_ok($$select public.consultar_registros_invitado(repeat('b',64),'planes',
  (select id from public.paises where codigo='AR'),'e5020000-0000-4000-8000-000000000010')$$,
  '42501',null,'país y padres manipulados se rechazan');
select ok((public.resumen_consulta_invitado(repeat('b',64),(select id from public.paises where codigo='CL'))->>'organizaciones')::int >= 1,'resumen cuenta organizaciones activas');
select throws_ok($$select public.resumen_consulta_invitado(repeat('x',64),(select id from public.paises where codigo='CL'))$$,'42501',null,'resumen exige sesión vigente');
select is((select count(*)::int from public.organizaciones), 0, 'cookie opaca no da acceso directo a tablas');
select is((select count(*)::int from storage.objects where bucket_id = 'legal'), 0, 'anon no descarga documentos legales');
reset role;
select is((select vencimiento - primer_uso from public.accesos_invitado where id = current_setting('test.acceso')::uuid),
  interval '24 hours', 'RNF6: 24 horas exactas desde primer uso');
select is((select count(*)::int from public.auditoria where tabla = 'accesos_invitado' and operacion = 'acceso'
  and registro_id = current_setting('test.acceso')::uuid and datos_nuevos->>'solicitante_email' = 'ana@ejemplo.test'),
  1, 'RF11: primer ingreso audita identidad una sola vez');
select is((select count(*)::int from public.auditoria where tabla = 'accesos_invitado'
  and (datos_nuevos ?| array['token_hash','sesion_hash'] or datos_anteriores ?| array['token_hash','sesion_hash'])),
  0, 'auditoría no copia hashes');

-- El reloj se controla solo en el fixture de base, sin alterar la sesión desde aplicación.
update public.accesos_invitado set vencimiento = clock_timestamp() where id = current_setting('test.acceso')::uuid;
set local role anon;
select throws_ok($$select public.consultar_sesion_invitado(repeat('b',64))$$, '42501', null, 'corte de vigencia aplicado en base');
reset role;
update public.accesos_invitado set vencimiento = clock_timestamp() + interval '1 hour' where id = current_setting('test.acceso')::uuid;
select set_config('request.jwt.claims', json_build_object('sub',current_setting('test.admin'),'role','authenticated')::text, true);
set local role authenticated;
select is(public.revocar_acceso_invitado(current_setting('test.solicitud')::uuid), true, 'Administrador revoca');
select is(public.revocar_acceso_invitado(current_setting('test.solicitud')::uuid), true, 'revocación idempotente');
reset role;
select set_config('request.jwt.claims', '{}', true);
set local role anon;
select throws_ok($$select public.consultar_sesion_invitado(repeat('b',64))$$, '42501', null, 'secreto conservado no consulta tras revocación');
select is(public.cerrar_sesion_invitado(repeat('b',64)), true, 'cerrar sesión ausente no revela existencia');
reset role;

-- Rechazo: conserva revisión pero no emite acceso.
select public.solicitar_acceso_invitado('Rechazada','rechazada@ejemplo.test');
select set_config('test.rechazada', (select id::text from public.solicitudes_invitado where solicitante_email = 'rechazada@ejemplo.test'), true);
select set_config('request.jwt.claims', json_build_object('sub',current_setting('test.admin'),'role','authenticated')::text, true);
set local role authenticated;
select is(public.decidir_solicitud_invitado(current_setting('test.rechazada')::uuid,'rechazar',repeat('a',64),gen_random_uuid()),
  null::jsonb, 'rechazar no crea emisión');
reset role;
select is((select count(*)::int from public.accesos_invitado where solicitud_id = current_setting('test.rechazada')::uuid), 0, 'rechazo sin acceso');
select * from finish();
rollback;
