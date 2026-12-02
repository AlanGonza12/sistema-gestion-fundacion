-- =====================================================================
-- 36 · Publicaciones dinámicas, mínima exposición y revocación (0046).
--
-- PROPIEDAD: Pareja 2 (Bastian Salas).
-- Requerimientos: RF84, RF93, RF97 · RNF39 · S5-T09.
--
-- Tablas reales y roles reales; cada cambio se revierte al terminar.
-- =====================================================================
begin;
select no_plan();

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;
truncate public.auditoria;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord.cl@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invitado@ext.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo) values
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord Chile', 'coord.cl@fge.test'),
  ('10000000-0000-0000-0000-000000000004', 'invitado',    null,                                   'Invitado',    'invitado@ext.test');

insert into public.organizaciones (id, nombre, representante, telefono, correo, redes_sociales,
  pais_id, region, comuna, direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion) values
  ('30000000-0000-0000-0000-0000000000c1', 'Comedor Chile', 'R',
   '{"numero":"1","tipo":"movil","titular":"organizacion"}'::jsonb, '{"posee":false}'::jsonb, '{"posee":false}'::jsonb,
   '00000000-0000-0000-0000-0000000000c1', 'Metropolitana', 'Santiago', 'Calle 1', 'comedor_solidario_merendero', 'Familias', 10, 'D');

insert into public.planes (id, organizacion_id, programa_id, pais_id, nombre, situacion,
  objetivo_general, objetivos_especificos, resultado_esperado, responsable_id, fecha_inicio, fecha_termino)
values ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000c1',
  (select id from public.programas order by nombre limit 1), '00000000-0000-0000-0000-0000000000c1',
  'Plan', 'S', 'O', 'O', 'R', '10000000-0000-0000-0000-000000000002', current_date, current_date + 30);

insert into public.acciones (id, plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino)
values ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000c1', 'Accion', '10000000-0000-0000-0000-000000000002',
  current_date, current_date + 10);

-- Una evidencia privada con personas (consentida) y una publicable.
insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Privada', 'p.webp',
   '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000001.webp',
   'image/webp', 100, false, '10000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', 'accion',
   '60000000-0000-0000-0000-000000000001', 'Publica', 'q.webp',
   '00000000-0000-0000-0000-0000000000c1/30000000-0000-0000-0000-0000000000c1/evidencias/a0000000-0000-0000-0000-000000000002.webp',
   'image/webp', 100, false, '10000000-0000-0000-0000-000000000002');

insert into public.consentimientos (evidencia_id, declaracion, incluye_menores, declarado_por) values
  ('a0000000-0000-0000-0000-000000000002', 'Cuento con el consentimiento', false, '10000000-0000-0000-0000-000000000002');
update public.evidencias set publicable = true where id = 'a0000000-0000-0000-0000-000000000002';

truncate public.auditoria;

-- El fixture base contiene una imagen privada y otra publicable consentida.
-- Se añaden PDF y vídeo para comprobar que ni el consentimiento abre documentos.
insert into public.evidencias (id, pais_id, origen_tipo, origen_id, descripcion, nombre_archivo,
  ruta_storage, mime_type, tamano_bytes, publicable, subida_por)
select ('a0000000-0000-0000-0000-00000000000' || n)::uuid, pais_id, origen_tipo, origen_id,
  'Texto privado', 'nombre privado',
  replace(ruta_storage, '000000000002.webp', '00000000000' || n || case when n = 3 then '.pdf' else '.mp4' end),
  case when n = 3 then 'application/pdf' else 'video/mp4' end, 100, false, subida_por
from public.evidencias cross join generate_series(3, 4) n
where id = 'a0000000-0000-0000-0000-000000000002';
insert into public.consentimientos (evidencia_id, declaracion, declarado_por)
select id, 'Cuento con el consentimiento', subida_por from public.evidencias
where id in ('a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004');
update public.evidencias set publicable = true where id in
  ('a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004');
insert into storage.objects(bucket_id, name)
select 'evidencias', ruta_storage from public.evidencias;
update public.acciones set estado = 'cumplida';
set constraints all immediate;
truncate public.auditoria;

set local role anon;
select is((select count(*)::int from public.evidencias), 0, 'anon no lee metadatos privados de tabla real');
select is((select count(*)::int from public.consentimientos), 0, 'anon no lee consentimientos');
select is((select count(*)::int from storage.objects where bucket_id = 'evidencias'), 0, 'anon no accede directamente a binarios ni firma con plazo arbitrario');
select throws_ok($$select * from public.cifras_publicas()$$, '42501', null, 'visitante no consulta cifras retiradas');
select throws_ok($$select * from public.listar_multimedia_publica()$$, '42501', null, 'visitante no consulta multimedia retirada');
select ok(has_function_privilege('anon', 'public.catalogo_institucional_publico()', 'EXECUTE'), 'catálogo institucional sigue disponible');
reset role;
-- Los helpers conservados se verifican con sesión autenticada, no como visitante.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select results_eq($$select "tipoArchivo" from public.listar_multimedia_publica() order by id$$,
  $$values ('imagen'::text), ('video'::text)$$, 'solo imagen y vídeo publicables consentidos; PDF excluido');
select is((select count(*)::int from public.listar_multimedia_publica(null, 1)), 1, 'límite SQL efectivo');
select results_eq($$select id from public.listar_multimedia_publica('a0000000-0000-0000-0000-000000000002', 1)$$,
  $$values ('a0000000-0000-0000-0000-000000000004'::uuid)$$, 'cursor estable por ID');
select throws_ok($$select * from public.listar_multimedia_publica(null, 101)$$, '22023', null, 'SQL rechaza más de 100');
select throws_ok($$select * from public.listar_multimedia_publica(null, 0)$$, '22023', null, 'SQL rechaza cero');
select throws_ok($$select * from public.listar_multimedia_publica(null, null)$$, '22023', null, 'SQL rechaza límite nulo');
select throws_ok($$select * from public.multimedia_publica_vigente()$$, '42501', null, 'sesión autenticada no llama helper con fila completa');
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'sesión autenticada no obtiene ruta por RPC privilegiado');
select results_eq($$select organizaciones, beneficiarios, "accionesEjecutadas" from public.cifras_publicas()$$,
  $$values (1::bigint, 10::bigint, 1::bigint)$$, 'cifras calculadas sin duplicar por planes o evidencias');
select is((select array_agg(k order by k) from public.cifras_publicas() c,
  lateral jsonb_object_keys(to_jsonb(c)) k),
  array['accionesEjecutadas','beneficiarios','organizaciones','pais'], 'RPC de cifras solo devuelve campos pactados');
reset role;
select is((select count(*)::int from public.auditoria), 0, 'listar no registra acceso al archivo');

-- Servicio restringido: esta misma autorización la usa Edge antes de Storage.
set local role service_role;
select is((select mime_type from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000002')),
  'image/webp', 'servicio autoriza imagen consentida');
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'servicio no abre evidencia privada');
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'servicio no abre PDF aunque sea publicable');
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('ffffffff-ffff-ffff-ffff-ffffffffffff')$$,
  '42501', null, 'ID inexistente usa la misma denegación');
reset role;
select is((select count(*)::int from public.auditoria where operacion = 'acceso'
  and usuario_id is null and rol is null and datos_nuevos->>'ambito' = 'publico'), 1,
  'acceso público auditado sin inventar usuario');

-- La retirada se prueba sin cambiar función, despliegue ni conexión.
update public.evidencias set publicable = false where id = 'a0000000-0000-0000-0000-000000000002';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 1, 'retirar publicación elimina inmediatamente la imagen del listado');
reset role;
set local role service_role;
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'retirar publicación bloquea nueva firma');
reset role;
update public.evidencias set publicable = true where id = 'a0000000-0000-0000-0000-000000000002';
-- Defensa independiente de la marca: también ante una revocación administrativa
-- que conserve publicable=true en datos heredados/importados.
update public.consentimientos set revocado_en = now()
  where evidencia_id = 'a0000000-0000-0000-0000-000000000002';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 1, 'consentimiento revocado se comprueba aun con publicable=true');
reset role;
set local role service_role;
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'marca heredada no abre una firma con consentimiento revocado');
reset role;
update public.consentimientos set revocado_en = null
  where evidencia_id = 'a0000000-0000-0000-0000-000000000002';
truncate public.auditoria;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is(public.revocar_consentimiento_evidencia('a0000000-0000-0000-0000-000000000002'), true, 'Coordinador revoca en su país');
select is(public.revocar_consentimiento_evidencia('a0000000-0000-0000-0000-000000000002'), false, 'repetir revocación no altera historia');
select ok((select revocado_en is not null and declaracion = 'Cuento con el consentimiento' from public.consentimientos
  where evidencia_id = 'a0000000-0000-0000-0000-000000000002'), 'declaración conservada con fecha de revocación');
select is((select publicable from public.evidencias where id = 'a0000000-0000-0000-0000-000000000002'), false, 'revocación retira publicación atómicamente');
select throws_ok($$update public.evidencias set publicable = true where id = 'a0000000-0000-0000-0000-000000000002'$$,
  '23514', null, 'no se puede republicar con consentimiento revocado');
reset role;
select is((select count(*)::int from public.auditoria where tabla = 'consentimientos' and operacion = 'UPDATE'), 1, 'RF99: revocación queda auditada una sola vez');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 1, 'revocar consentimiento oculta la imagen');
reset role;
set local role anon;
select throws_ok($$select public.revocar_consentimiento_evidencia('a0000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'anon no revoca consentimientos');
reset role;
set local role service_role;
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'retirar consentimiento bloquea nueva firma');
reset role;

update public.evidencias set eliminado_en = now() where id = 'a0000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 0, 'borrado lógico de evidencia oculta el vídeo');
reset role;
update public.evidencias set eliminado_en = null where id = 'a0000000-0000-0000-0000-000000000004';
update public.acciones set eliminado_en = now();
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 0, 'origen eliminado no publica');
select is((select "accionesEjecutadas" from public.cifras_publicas()), 0::bigint, 'cifras excluyen acciones eliminadas');
reset role;
update public.acciones set eliminado_en = null;
update public.planes set eliminado_en = now();
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 0, 'plan padre eliminado no publica');
reset role;
update public.planes set eliminado_en = null;
update public.organizaciones set estado = 'historica', archivada_en = current_date;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 0, 'organización histórica no publica');
select results_eq($$select organizaciones, beneficiarios, "accionesEjecutadas" from public.cifras_publicas()$$,
  $$values (0::bigint, 0::bigint, 0::bigint)$$, 'cifras excluyen organización histórica y su actividad');
reset role;
update public.organizaciones set estado = 'activa';
update public.paises set activo = false;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 0, 'país inactivo no publica multimedia');
select is((select count(*)::int from public.cifras_publicas()), 0, 'país inactivo no publica cifras');
reset role;
update public.paises set activo = true;

-- Un token autenticado no convierte estas rutas en acceso interno.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 1, 'Coordinador recibe el mismo listado público');
select throws_ok($$select * from public.preparar_acceso_evidencia_publica('a0000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'Coordinador no llama RPC reservado al servicio');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.listar_multimedia_publica()), 1, 'Invitado recibe el mismo listado público');
select throws_ok($$select * from public.multimedia_publica_vigente()$$, '42501', null, 'Invitado no llama helper privado');
select throws_ok($$select public.revocar_consentimiento_evidencia('a0000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'Invitado no revoca consentimientos');
reset role;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria)
values ('00000000-0000-0000-0000-0000000000a1', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires');
update public.perfiles set pais_id = '00000000-0000-0000-0000-0000000000a1'
  where id = '10000000-0000-0000-0000-000000000002';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.revocar_consentimiento_evidencia('a0000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'Coordinador de otro país sin cobertura no revoca con ID manipulado');
select ok((select revocado_en is null from public.consentimientos
  where evidencia_id = 'a0000000-0000-0000-0000-000000000004'), 'revocación denegada no modifica filas');
reset role;

select * from finish();
rollback;
