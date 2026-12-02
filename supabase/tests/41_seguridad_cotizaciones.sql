-- S5-T03 / RF89-RF100: peticiones directas con roles reales.
begin;
select plan(21);
truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
truncate public.auditoria;
insert into public.paises (id,codigo,nombre,codigo_telefonico,zona_horaria) values
('56000000-0000-4000-8000-000000000001','CL','Chile','+56','America/Santiago'),
('56000000-0000-4000-8000-000000000002','AR','Argentina','+54','America/Argentina/Buenos_Aires');
insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data) values
('56000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','coord56@fge.test','',now(),now(),now(),'{}','{}'),
('56000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','invitado56@fge.test','',now(),now(),now(),'{}','{}');
insert into public.perfiles (id,rol,pais_id,nombre,correo) values
('56000000-0000-4000-8000-000000000003','coordinador','56000000-0000-4000-8000-000000000001','Coordinador ficticio','coord56@fge.test'),
('56000000-0000-4000-8000-000000000004','invitado',null,'Invitado ficticio','invitado56@fge.test');
insert into public.solicitudes_cotizacion (id,pais_id,remitente_nombre,remitente_email,producto,mensaje) values
('56000000-0000-4000-8000-000000000005','56000000-0000-4000-8000-000000000001','Zz E2E','ensayo@fge.test','Servicio','Ficticio'),
('56000000-0000-4000-8000-000000000006','56000000-0000-4000-8000-000000000002','Zz E2E','ensayo@fge.test','Servicio','Ficticio');
set local role anon;
select ok(not has_function_privilege(current_user,'public.listar_cotizaciones(text,uuid,integer,integer)','execute'),'anon sin permiso de listado interno');
select ok(not has_function_privilege(current_user,'public.actualizar_cotizacion(uuid,text)','execute'),'anon sin permiso de actualización');
select throws_ok($$select public.actualizar_cotizacion('56000000-0000-4000-8000-000000000005','cerrada')$$,'42501',null,'anon no distingue ID existente');
select throws_ok($$select public.actualizar_cotizacion('56000000-0000-4000-8000-000000000099','cerrada')$$,'42501',null,'anon no distingue ID inexistente');
reset role;

select ok(
  has_function_privilege('anon', firma, 'execute')
  and has_function_privilege('authenticated', firma, 'execute'),
  'El flujo público permite ejecutar ' || firma
)
from (values
  ('public.listar_organizaciones_cotizacion()'),
  ('public.listar_productos_cotizacion(uuid)'),
  ('public.solicitar_cotizacion(uuid,uuid,text,text,text,text,text,numeric)'),
  ('public.solicitar_cotizacion_carrito(uuid,jsonb,text,text,text,text)')
) as funciones(firma);

-- La recepción anónima valida los argumentos antes de insertar.
set local role anon;
select throws_ok($$select public.solicitar_cotizacion(null,'56000000-0000-4000-8000-000000000001','Prueba','prueba@fge.test',null,'Servicio','Prueba','NaN'::numeric)$$,'22023',null,'rechaza NaN');
select throws_ok($$select public.solicitar_cotizacion(null,'56000000-0000-4000-8000-000000000001','Prueba','prueba@fge.test',null,'Servicio','Prueba','Infinity'::numeric)$$,'22023',null,'rechaza infinito');
select throws_ok($$select public.solicitar_cotizacion(null,'56000000-0000-4000-8000-000000000001','Prueba','prueba@fge.test',null,'Servicio','Prueba','-Infinity'::numeric)$$,'22023',null,'rechaza infinito negativo');
select throws_ok($$select public.solicitar_cotizacion(null,'56000000-0000-4000-8000-000000000001','Prueba','prueba@fge.test',null,'Servicio','Prueba',1000000001)$$,'22023',null,'rechaza exceso');
select throws_ok($$select public.solicitar_cotizacion(null,'56000000-0000-4000-8000-000000000001','Prueba','prueba@fge.test',null,'Servicio','Prueba',-1)$$,'22023',null,'rechaza negativo');
reset role;
select is((select count(*)::int from public.solicitudes_cotizacion),2,'rechazos sin inserción parcial');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"56000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select throws_ok($$select public.listar_cotizaciones()$$,'42501',null,'Invitado no consulta datos personales');
select throws_ok($$select public.actualizar_cotizacion('56000000-0000-4000-8000-000000000005','cerrada')$$,'42501',null,'Invitado no actualiza');
select set_config('request.jwt.claims','{"sub":"56000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select is(public.actualizar_cotizacion('56000000-0000-4000-8000-000000000005','en_gestion'),true,'Coordinador escribe su país');
select throws_ok($$select public.actualizar_cotizacion('56000000-0000-4000-8000-000000000006','cerrada')$$,'42501',null,'rechaza escritura fuera del país');
select throws_ok($$select public.actualizar_cotizacion('56000000-0000-4000-8000-000000000099','cerrada')$$,'42501',null,'no revela inexistencia antes de autorización territorial');
select throws_ok($$select public.actualizar_cotizacion('56000000-0000-4000-8000-000000000005',null)$$,'22023',null,'rechaza estado nulo');
reset role;
select is((select estado::text from public.solicitudes_cotizacion where id='56000000-0000-4000-8000-000000000006'),'solicitada','no hubo escritura parcial ajena');
select * from finish();
rollback;
