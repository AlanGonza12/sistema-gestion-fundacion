-- SCRUM-43 · RF14/RF15/RF34/RF103, RNF22. Integridad, no reemplaza QA RLS de Salas.
begin;
select plan(32);

create temp table rf103_contexto as
select o.id org, o.pais_id pais, pf.id responsable,
  (select id from public.programas where nombre = 'Programa de Formalización') programa,
  (select id from public.programas where nombre = 'Espacios con Valor') otro_programa
from public.organizaciones o join public.perfiles pf on pf.pais_id = o.pais_id
where pf.rol = 'coordinador' and pf.activo and o.nombre not like 'Volumen %' limit 1;
create function pg_temp.plan_rf103(p_id uuid, p_programa uuid) returns void
language sql as $$
  insert into public.planes(id, organizacion_id, programa_id, pais_id, responsable_id,
    nombre, situacion, objetivo_general, objetivos_especificos, resultado_esperado, fecha_inicio, fecha_termino)
  select p_id, org, p_programa, pais, responsable,
    'Plan ficticio RF103', 'Situacion', 'Objetivo', 'Objetivos', 'Resultado', current_date, current_date + 20
  from rf103_contexto;
$$;
create function pg_temp.accion_rf103(p_id uuid, p_linea uuid) returns void
language sql as $$
  insert into public.acciones(id, plan_id, linea_accion_id, pais_id, responsable_id, nombre, fecha_inicio, fecha_termino)
  select p_id, '80000000-0000-4000-8000-000000000001', p_linea, pais, responsable,
    'Accion ficticia RF103', current_date, current_date + 10 from rf103_contexto;
$$;
insert into public.lineas_accion(id, programa_id, nombre, resultado_esperado)
select '81000000-0000-4000-8000-000000000001'::uuid, programa, 'Linea ficticia RF103', 'Resultado' from rf103_contexto
union all
select '81000000-0000-4000-8000-000000000002'::uuid, programa, 'Otra linea ficticia RF103', 'Resultado' from rf103_contexto
union all
select '81000000-0000-4000-8000-000000000003'::uuid, otro_programa, 'Linea ajena ficticia RF103', 'Resultado' from rf103_contexto;

select col_type_is('public', 'acciones', 'linea_accion_id', 'uuid', 'RF103: UUID');
select col_is_null('public', 'acciones', 'linea_accion_id', 'RF103: nullable');
select has_index('public', 'acciones', 'acciones_linea_accion', 'RF103: indice');
select ok(exists(select 1 from pg_constraint where conname = 'acciones_linea_accion_fkey' and confdeltype = 'r'), 'RF103: ON DELETE RESTRICT');
select ok(to_regclass('public.organizacion_programa') is null and to_regclass('public.organizacion_linea_accion') is null, '0044 retira las tablas puente');
select ok(not has_table_privilege('authenticated', 'private.rf103_guardas', 'SELECT,INSERT,UPDATE,DELETE'), 'Guardas privadas inaccesibles');
select ok(not has_function_privilege('authenticated', 'private.bloquear_relacion_rf103(text,uuid)', 'EXECUTE'), 'Guardas sin RPC publico');

select lives_ok($$select pg_temp.plan_rf103('80000000-0000-4000-8000-000000000001', (select programa from rf103_contexto))$$, 'RF34: Plan sin asociacion previa');
select lives_ok($$select pg_temp.plan_rf103('80000000-0000-4000-8000-000000000002', (select programa from rf103_contexto))$$, 'RF34: varios Planes misma combinacion');
select lives_ok($$select pg_temp.accion_rf103('82000000-0000-4000-8000-000000000001', null)$$, 'RF103: Accion sin linea');
select lives_ok($$select pg_temp.accion_rf103('82000000-0000-4000-8000-000000000002', '81000000-0000-4000-8000-000000000001')$$, 'RF103: linea del Programa correcto');
select throws_ok($$select pg_temp.accion_rf103('82000000-0000-4000-8000-000000000003', '81000000-0000-4000-8000-000000000099')$$, '23503', 'La linea de accion no existe', 'Rechaza inexistente');
select throws_ok($$select pg_temp.accion_rf103('82000000-0000-4000-8000-000000000003', '81000000-0000-4000-8000-000000000003')$$, '23514', 'La linea debe pertenecer al Programa del Plan', 'Rechaza otro Programa');

-- Comprobar las transiciones de referencia y sus eventos, no solo el INSERT inicial.
select set_config('request.jwt.claims', jsonb_build_object('sub', (select id from public.perfiles where rol='administrador'), 'role','authenticated')::text,true);
update public.acciones set linea_accion_id='81000000-0000-4000-8000-000000000001' where id='82000000-0000-4000-8000-000000000001';
select ok(exists(select 1 from public.auditoria where tabla='acciones' and registro_id='82000000-0000-4000-8000-000000000001'
  and operacion='UPDATE' and datos_anteriores->>'linea_accion_id' is null
  and datos_nuevos->>'linea_accion_id'='81000000-0000-4000-8000-000000000001'), 'Agregar referencia NULL a línea genera auditoría');
update public.acciones set linea_accion_id=null where id='82000000-0000-4000-8000-000000000001';
select ok(exists(select 1 from public.auditoria where tabla='acciones' and registro_id='82000000-0000-4000-8000-000000000001'
  and operacion='UPDATE' and datos_anteriores->>'linea_accion_id'='81000000-0000-4000-8000-000000000001'
  and datos_nuevos->>'linea_accion_id' is null), 'Quitar referencia conserva su evento anterior/nuevo');

update public.lineas_accion set eliminado_en = now() where id = '81000000-0000-4000-8000-000000000001';
select throws_ok($$select pg_temp.accion_rf103('82000000-0000-4000-8000-000000000003', '81000000-0000-4000-8000-000000000001')$$, '23514', 'No se puede asignar una linea archivada', 'Rechaza asignacion archivada');
select lives_ok($$update public.acciones set nombre = 'Edicion ordinaria', linea_accion_id = linea_accion_id where id = '82000000-0000-4000-8000-000000000002'$$, 'Conserva archivada al editar otros campos');
select is((select linea_accion_id::text from public.acciones where id = '82000000-0000-4000-8000-000000000002'), '81000000-0000-4000-8000-000000000001', 'Historia conserva referencia');
select throws_ok($$delete from public.lineas_accion where id = '81000000-0000-4000-8000-000000000001'$$, '23503', null, 'FK impide borrado fisico');
select throws_ok($$update public.planes set programa_id = (select otro_programa from rf103_contexto) where id = '80000000-0000-4000-8000-000000000001'$$, '23514', 'El cambio de Programa deja lineas incompatibles en el Plan', 'Plan rechaza cambio incompatible');
select is((select programa_id from public.planes where id = '80000000-0000-4000-8000-000000000001'), (select programa from rf103_contexto), 'No hay cambio parcial del Plan');
select throws_ok($$update public.lineas_accion set programa_id = (select otro_programa from rf103_contexto) where id = '81000000-0000-4000-8000-000000000001'$$, '23514', 'El cambio de Programa de la linea deja Acciones incompatibles', 'Catalogo no rompe referencias');

-- Auditoria con identidad interna, usando las politicas existentes.
select set_config('request.jwt.claims', jsonb_build_object('sub', (select id from public.perfiles where rol = 'administrador'), 'role', 'authenticated')::text, true);
update public.acciones set linea_accion_id = '81000000-0000-4000-8000-000000000002' where id = '82000000-0000-4000-8000-000000000002';
select is((select version from public.acciones where id = '82000000-0000-4000-8000-000000000002'), 3, 'RNF22: editar linea incrementa version');
with cambio as (update public.acciones set nombre = 'Version obsoleta' where id = '82000000-0000-4000-8000-000000000002' and version = 1 returning id)
select is((select count(*)::integer from cambio), 0, 'RNF22: version obsoleta no sobrescribe');
select lives_ok($$update public.acciones set linea_accion_id = null where id = '82000000-0000-4000-8000-000000000002'$$, 'Puede quitar referencia');
select lives_ok($$update public.planes set programa_id = (select otro_programa from rf103_contexto) where id = '80000000-0000-4000-8000-000000000001'$$, 'Cambio valido tras quitar referencia explicitamente');
select ok(exists(select 1 from public.auditoria where tabla = 'acciones' and datos_nuevos->>'linea_accion_id' = '81000000-0000-4000-8000-000000000002'), 'RF103: cambio de linea auditado');
select ok(exists(select 1 from public.auditoria where tabla = 'acciones' and datos_anteriores->>'linea_accion_id' = '81000000-0000-4000-8000-000000000002' and datos_nuevos->>'linea_accion_id' is null), 'RF103: retirada auditada');

update public.programas set estado = 'cerrado' where id = (select otro_programa from rf103_contexto);
select throws_ok($$select pg_temp.plan_rf103('80000000-0000-4000-8000-000000000003', (select otro_programa from rf103_contexto))$$, '23514', 'Solo se pueden crear Planes con Programas activos', 'RF15: Programa cerrado impide nuevo Plan');
select lives_ok($$update public.planes set nombre = 'Plan historico consultable' where id = '80000000-0000-4000-8000-000000000001'$$, 'RF15: Plan anterior conservado');
select ok(exists(select 1 from pg_trigger where tgname = 'acciones_heredar_pais') and exists(select 1 from pg_trigger where tgname = 'planes_propagar_pais'), '0035 conserva herencia y propagacion de pais');
select is((select pais_id from public.acciones where id = '82000000-0000-4000-8000-000000000002'), (select pais from rf103_contexto), 'Pais de Accion sigue siendo el del Plan');
select * from finish();
rollback;
