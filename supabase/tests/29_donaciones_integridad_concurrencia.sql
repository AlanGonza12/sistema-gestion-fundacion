-- S3-T02: integridad, RLS existente, auditoría y compare-and-swap real.
begin;
select plan(31);
truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
insert into public.paises(id,codigo,nombre,codigo_telefonico,zona_horaria) values
 ('86000000-0000-4000-8000-000000000001','CL','Chile','+56','America/Santiago'),
 ('86000000-0000-4000-8000-000000000002','AR','Argentina','+54','America/Argentina/Buenos_Aires');
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data) values
 ('86100000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','don-admin@fge.test','',now(),now(),now(),'{}','{}'),
 ('86100000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','don-coord@fge.test','',now(),now(),now(),'{}','{}'),
 ('86100000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','don-guest@fge.test','',now(),now(),now(),'{}','{}');
insert into public.perfiles(id,rol,pais_id,nombre,correo) values
 ('86100000-0000-4000-8000-000000000001','administrador',null,'Admin ficticio','don-admin@fge.test'),
 ('86100000-0000-4000-8000-000000000002','coordinador','86000000-0000-4000-8000-000000000001','Coord ficticio','don-coord@fge.test'),
 ('86100000-0000-4000-8000-000000000003','invitado',null,'Invitado ficticio','don-guest@fge.test');
insert into public.organizaciones(id,nombre,representante,telefono,correo,redes_sociales,pais_id,region,comuna,direccion,tipo,publico_objetivo,beneficiarios_atendidos,descripcion) values
 ('86200000-0000-4000-8000-000000000001','Receptora ficticia CL','R','{"numero":"1","tipo":"movil","titular":"organizacion"}','{"posee":false}','{"posee":false}','86000000-0000-4000-8000-000000000001','R','C','D','comedor_solidario_merendero','Familias',10,'D'),
 ('86200000-0000-4000-8000-000000000002','Receptora ficticia AR','R','{"numero":"1","tipo":"movil","titular":"organizacion"}','{"posee":false}','{"posee":false}','86000000-0000-4000-8000-000000000002','R','C','D','comedor_solidario_merendero','Familias',10,'D');
create function pg_temp.alta(p_org uuid, p_programa uuid default null) returns uuid language plpgsql as $$
declare v_id uuid;
begin
 insert into public.donaciones(organizacion_id,programa_id,pais_id,fecha,donante,tipo_donante,origen,tipo,descripcion,registrada_por)
 values(p_org,p_programa,'86000000-0000-4000-8000-000000000002',current_date,'Donante ficticio','Empresa','Campaña','producto','Cajas',auth.uid()) returning id into v_id;
 return v_id;
end;
$$;
create function pg_temp.filas(p_sql text) returns integer language plpgsql as $$
declare n integer; begin execute p_sql; get diagnostics n=row_count; return n; end; $$;

select set_config('request.jwt.claims','{"sub":"86100000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select lives_ok($$select pg_temp.alta('86200000-0000-4000-8000-000000000001')$$,'Alta sin Programa opcional'); --1
select is((select version from public.donaciones limit 1),1,'Versión inicial 1'); --2
select is((select pais_id::text from public.donaciones limit 1),'86000000-0000-4000-8000-000000000001','País heredado, ignora país falsificado'); --3
select lives_ok($$select pg_temp.alta('86200000-0000-4000-8000-000000000001',(select id from public.programas order by nombre limit 1))$$,'Programa global sin puente directo'); --4
select throws_ok($$select pg_temp.alta('86200000-0000-4000-8000-000000000099')$$,'23503',null,'Rechaza Organización inexistente'); --5
select throws_ok($$select pg_temp.alta('86200000-0000-4000-8000-000000000001','86300000-0000-4000-8000-000000000099')$$,'23503',null,'Rechaza Programa inexistente'); --6
select throws_ok($$select pg_temp.alta('86200000-0000-4000-8000-000000000002')$$,'42501',null,'RLS rechaza escritura en Argentina'); --7

-- Una única fila recibe los ensayos siguientes.
reset role;
create temporary table donacion_ensayo as select id from public.donaciones order by creado_en,id limit 1;
grant select on donacion_ensayo to authenticated;
set local role authenticated;
select throws_ok($$update public.donaciones set cantidad=-1 where id=(select id from donacion_ensayo)$$,'23514',null,'Cantidad negativa'); --8
select throws_ok($$update public.donaciones set cantidad='NaN',unidad='cajas' where id=(select id from donacion_ensayo)$$,'23514',null,'Cantidad NaN'); --9
select throws_ok($$update public.donaciones set cantidad='Infinity',unidad='cajas' where id=(select id from donacion_ensayo)$$,'23514',null,'Cantidad infinita'); --10
select throws_ok($$update public.donaciones set cantidad=0,unidad=' ' where id=(select id from donacion_ensayo)$$,'23514',null,'Cero requiere unidad no vacía'); --11
select throws_ok($$update public.donaciones set valor_estimado=-1,moneda='CLP',metodo_valorizacion='Referencia' where id=(select id from donacion_ensayo)$$,'23514',null,'Valor negativo'); --12
select throws_ok($$update public.donaciones set valor_estimado='NaN',moneda='CLP',metodo_valorizacion='Referencia' where id=(select id from donacion_ensayo)$$,'23514',null,'Valor NaN'); --13
select throws_ok($$update public.donaciones set valor_estimado='Infinity',moneda='CLP',metodo_valorizacion='Referencia' where id=(select id from donacion_ensayo)$$,'23514',null,'Valor infinito'); --14
select throws_ok($$update public.donaciones set valor_estimado=0,moneda=null,metodo_valorizacion='Referencia' where id=(select id from donacion_ensayo)$$,'23514',null,'Cero requiere moneda'); --15
select throws_ok($$update public.donaciones set valor_estimado=0,moneda='CLP',metodo_valorizacion=' ' where id=(select id from donacion_ensayo)$$,'23514',null,'Cero requiere método'); --16
select throws_ok($$update public.donaciones set valor_estimado=1,moneda='pesos',metodo_valorizacion='Referencia' where id=(select id from donacion_ensayo)$$,'23514',null,'Moneda de tres letras'); --17
select throws_ok($$update public.donaciones set estado='pendiente' where id=(select id from donacion_ensayo)$$,'22P02',null,'Estado fuera de catálogo'); --18
select throws_ok($$update public.donaciones set tipo='alimento' where id=(select id from donacion_ensayo)$$,'22P02',null,'Tipo fuera de catálogo'); --19
select is(pg_temp.filas($$update public.donaciones set estado='recibida',cantidad=0,unidad='cajas',valor_estimado=19.9,moneda='USD',metodo_valorizacion='Referencia',version=999 where id=(select id from donacion_ensayo) and version=1$$),1,'Primera edición guarda con versión leída'); --20
select is((select version from public.donaciones where id=(select id from donacion_ensayo)),2,'Trigger ignora versión enviada y aumenta una vez'); --21
select is(pg_temp.filas($$update public.donaciones set donante='Sobrescritura' where id=(select id from donacion_ensayo) and version=1$$),0,'Segunda edición obsoleta no sobrescribe'); --22
select is((select donante from public.donaciones where id=(select id from donacion_ensayo)),'Donante ficticio','Conflicto conserva datos'); --23
select is((select moneda from public.donaciones where id=(select id from donacion_ensayo)),'USD','Conserva moneda, sin conversión'); --24
select lives_ok($$update public.donaciones set estado='cerrada' where id=(select id from donacion_ensayo) and version=2$$,'Permite cambiar estado sin transiciones impuestas'); --25
select lives_ok($$insert into public.donacion_respaldos(donacion_id,tipo_respaldo,ruta_storage,subido_por) select id,'comprobante','privado/1.pdf',auth.uid() from donacion_ensayo; insert into public.donacion_respaldos(donacion_id,tipo_respaldo,ruta_storage,subido_por) select id,'certificado','privado/2.pdf',auth.uid() from donacion_ensayo;$$,'Varios respaldos usando RLS de 0034'); --26
select is((select version from public.donaciones where id=(select id from donacion_ensayo)),3,'Asociar respaldos no modifica datos o estado'); --27
select throws_ok($$update public.donaciones set organizacion_id='86200000-0000-4000-8000-000000000002' where id=(select id from donacion_ensayo)$$,'23514',null,'No mueve el receptor ni sus archivos privados por petición directa');
reset role;
select is((select count(*)::integer from public.auditoria where tabla='donaciones' and registro_id=(select id from donacion_ensayo) and operacion='UPDATE'),2,'Audita ediciones exitosas, cero auditorías de conflicto'); --28
select ok(exists(select 1 from public.auditoria where tabla='donaciones' and registro_id=(select id from donacion_ensayo) and datos_anteriores->>'version'='1' and datos_nuevos->>'version'='2' and usuario_id='86100000-0000-4000-8000-000000000002'),'Auditoría conserva autor y versiones'); --29
select set_config('request.jwt.claims','{"sub":"86100000-0000-4000-8000-000000000003","role":"authenticated"}',true);
set local role authenticated;
select is((select count(*)::integer from public.donaciones)+(select count(*)::integer from public.donacion_respaldos),0,'Invitado no ve donantes ni respaldos'); --30
reset role;
select * from finish();
rollback;
