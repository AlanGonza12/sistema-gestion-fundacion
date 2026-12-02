-- Búsqueda y totales sobre todas las páginas, sin ampliar la visibilidad territorial.
begin;
select no_plan();
select set_config('test.admin', (select id::text from public.perfiles where rol='administrador' and activo limit 1), true);
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data) values
('63000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','coord.bandeja@fge.test','',now(),now(),now(),'{}','{}'),
('63000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','invitado.bandeja@fge.test','',now(),now(),now(),'{}','{}');
insert into public.perfiles(id,rol,pais_id,nombre,correo) values
('63000000-0000-4000-8000-000000000001','coordinador',(select id from public.paises where codigo='CL'),'Coordinador bandeja','coord.bandeja@fge.test'),
('63000000-0000-4000-8000-000000000002','invitado',null,'Invitado bandeja','invitado.bandeja@fge.test');
insert into public.solicitudes_cotizacion(pais_id,remitente_nombre,remitente_email,producto,mensaje,creado_en,estado)
select (select id from public.paises where codigo='CL'),'Bandeja63 '||i,'bandeja63@fge.test','Producto '||i,'Ficticio',now()-i*interval '1 minute',
(case when i=22 then 'cerrada' else 'solicitada' end)::public.estado_cotizacion from generate_series(1,22) i;
insert into public.solicitudes_cotizacion(pais_id,remitente_nombre,remitente_email,producto,mensaje)
values((select id from public.paises where codigo='AR'),'Bandeja63 exterior','exterior63@fge.test','Extranjero','Ficticio');
insert into public.solicitudes_cotizacion(pais_id,remitente_nombre,remitente_email,producto,mensaje,eliminado_en)
values((select id from public.paises where codigo='CL'),'Bandeja63 borrada','borrada63@fge.test','Eliminado','Ficticio',now());
select set_config('test.solicitud', (select id::text from public.solicitudes_cotizacion where remitente_nombre='Bandeja63 1'), true);
-- Dos organizaciones de un carrito; los nombres son instantáneas de la solicitud.
insert into public.organizaciones(id,nombre,representante,telefono,correo,redes_sociales,pais_id,region,comuna,direccion,tipo,publico_objetivo,beneficiarios_atendidos,descripcion)
select ('63000000-0000-4000-8000-00000000001'||i)::uuid,'Org bandeja '||i,'Prueba',
'{"numero":"123456789","tipo":"movil","titular":"organizacion"}','{"posee":false}','{"posee":false}',
(select id from public.paises where codigo='CL'),'Región','Comuna','Dirección','centro_comunitario','Familias',1,'Ficticio' from generate_series(1,2) i;
insert into public.productos_cotizacion(id,organizacion_id,pais_id,nombre)
select ('63000000-0000-4000-8000-00000000002'||i)::uuid,('63000000-0000-4000-8000-00000000001'||i)::uuid,
(select id from public.paises where codigo='CL'),'Producto bandeja '||i from generate_series(1,2) i;
insert into public.solicitudes_cotizacion_detalle(solicitud_id,producto_id,organizacion_id,producto_nombre,organizacion_nombre,cantidad,creado_en)
select current_setting('test.solicitud')::uuid,('63000000-0000-4000-8000-00000000002'||i)::uuid,
('63000000-0000-4000-8000-00000000001'||i)::uuid,'Producto conservado '||i,'Organización conservada '||i,i+1,now()+i*interval '1 second' from generate_series(1,2) i;

set local role anon;
select throws_ok($$select public.consultar_bandeja_cotizaciones()$$,'42501',null,'Visitante no consulta bandeja');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"63000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select throws_ok($$select public.consultar_bandeja_cotizaciones()$$,'42501',null,'Invitado no consulta datos personales');
select set_config('request.jwt.claims','{"sub":"63000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63')->>'total')::int,22,'Coordinador cuenta solo su país y excluye eliminadas');
select is(jsonb_array_length(public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63')->'solicitudes'),20,'Primera página limitada a 20');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63')->>'hayMas')::boolean,true,'Indica segunda página');
select is(jsonb_array_length(public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63',p_pagina=>2)->'solicitudes'),2,'Segunda página incluye el resto');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'bAnDeJa63 22')->>'total')::int,1,'Busca fuera de la primera página sin distinguir mayúsculas');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'bandeja63@fge.test',p_estado=>'cerrada')->>'total')::int,1,'Combina correo y estado');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63',p_estado=>'cerrada')->'porEstado'->>'solicitada')::int,21,'Contadores incluyen los otros estados del mismo país y búsqueda');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'exterior63@fge.test')->>'total')::int,0,'La búsqueda no revela solicitudes ajenas');
select throws_ok($$select public.consultar_bandeja_cotizaciones(p_pais_id=>(select id from public.paises where codigo='AR'))$$,'42501',null,'Rechaza filtro de país ajeno');
select is(jsonb_array_length(public.consultar_bandeja_cotizaciones(p_busqueda=>current_setting('test.solicitud'))->'solicitudes'->0->'detalles'),2,'Referencia completa devuelve las dos organizaciones del carrito');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>current_setting('test.solicitud'))->'solicitudes'->0->'detalles'->0->>'producto'),'Producto conservado 1','Conserva nombre de producto de la solicitud');
select throws_ok($$select public.consultar_bandeja_cotizaciones(p_pagina=>0)$$,'22023',null,'Rechaza página inválida');
select throws_ok($$select public.consultar_bandeja_cotizaciones(p_busqueda=>repeat('x',201))$$,'22023',null,'Limita búsqueda en base');
select throws_ok($$select public.consultar_bandeja_cotizaciones(p_estado=>'inventado')$$,'22023',null,'Rechaza estado inválido');
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.admin'),'role','authenticated')::text,true);
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63')->>'total')::int,23,'Administrador consulta ambos países');
select is((public.consultar_bandeja_cotizaciones(p_busqueda=>'Bandeja63',p_pais_id=>(select id from public.paises where codigo='AR'))->>'total')::int,1,'Administrador puede acotar el país');
reset role;
select * from finish();
rollback;
