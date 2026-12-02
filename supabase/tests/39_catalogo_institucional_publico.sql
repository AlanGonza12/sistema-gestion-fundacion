begin;
select plan(8);
insert into public.programas (id,nombre,objetivo_general,objetivos_especificos,descripcion,resultados_esperados,estado,eliminado_en)
values ('54000000-0000-4000-8000-000000000001','Zz E2E público','Interno','Interno','Descripción pública','Interno','activo',null),
('54000000-0000-4000-8000-000000000002','Zz E2E cerrado','Interno','Interno','No publicar','Interno','cerrado',null),
('54000000-0000-4000-8000-000000000003','Zz E2E eliminado','Interno','Interno','No publicar','Interno','activo',now());
insert into public.lineas_accion (id,programa_id,nombre,resultado_esperado,eliminado_en) values
('54000000-0000-4000-8000-000000000004','54000000-0000-4000-8000-000000000001','Visible','Resultado público',null),
('54000000-0000-4000-8000-000000000005','54000000-0000-4000-8000-000000000001','Retirada','No publicar',now());
set local role anon;
select lives_ok('select public.catalogo_institucional_publico()', 'anon consulta catálogo');
select ok(public.catalogo_institucional_publico() @> '[{"nombre":"Zz E2E público"}]', 'incluye programa activo');
select ok(not (public.catalogo_institucional_publico() @> '[{"nombre":"Zz E2E cerrado"}]'), 'excluye cerrado');
select ok(not (public.catalogo_institucional_publico() @> '[{"nombre":"Zz E2E eliminado"}]'), 'excluye eliminado');
select is((select array_agg(k order by k)::text from jsonb_array_elements(public.catalogo_institucional_publico()) p, jsonb_object_keys(p) k where p->>'id'='54000000-0000-4000-8000-000000000001'), '{descripcion,id,lineas,nombre}', 'solo campos explícitos');
select is((select jsonb_array_length(p->'lineas') from jsonb_array_elements(public.catalogo_institucional_publico()) p where p->>'id'='54000000-0000-4000-8000-000000000001'),1,'omite línea retirada');
select is((select count(*)::int from public.programas where id='54000000-0000-4000-8000-000000000001'),0,'no abre SELECT anónimo de gestión');
set local role authenticated;
select lives_ok('select public.catalogo_institucional_publico()', 'catálogo también disponible autenticado');
reset role;
select * from finish();
rollback;
