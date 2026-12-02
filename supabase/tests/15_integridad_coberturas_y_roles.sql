-- =====================================================================
-- 15 · Integridad de coberturas y logs de cambios de rol
-- =====================================================================
begin;
select plan(11);

truncate public.paises, public.perfiles, public.cobertura_temporal cascade;

insert into public.paises (id, codigo, nombre, codigo_telefonico, zona_horaria, activo) values
  ('00000000-0000-0000-0000-0000000000c1', 'CL', 'Chile', '+56', 'America/Santiago', true),
  ('00000000-0000-0000-0000-0000000000a2', 'AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires', true),
  ('00000000-0000-0000-0000-0000000000e3', 'UY', 'Uruguay', '+598', 'America/Montevideo', true);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord@fge.test', '', now(), now(), now(), '{}', '{}'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'inactive@fge.test', '', now(), now(), now(), '{}', '{}');

insert into public.perfiles (id, rol, pais_id, nombre, correo, activo) values
  ('10000000-0000-0000-0000-000000000001', 'administrador', null, 'Admin', 'admin@fge.test', true),
  ('10000000-0000-0000-0000-000000000002', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Coord', 'coord@fge.test', true),
  ('10000000-0000-0000-0000-000000000003', 'coordinador', '00000000-0000-0000-0000-0000000000c1', 'Inactive', 'inactive@fge.test', false);

select throws_ok(
  $$ insert into public.cobertura_temporal
    (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
    values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1',
      'Pais propio', current_date, current_date + 2, '10000000-0000-0000-0000-000000000001') $$,
  '23514', null, 'no se otorga cobertura sobre el pais principal'
);

select throws_ok(
  $$ insert into public.cobertura_temporal
    (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
    values ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a2',
      'Inactivo', current_date, current_date + 2, '10000000-0000-0000-0000-000000000001') $$,
  '23514', null, 'no se otorga cobertura a un Coordinador inactivo'
);

insert into public.cobertura_temporal
  (id, coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-0000000000a2', 'Programada', current_date + 2, current_date + 5,
   '10000000-0000-0000-0000-000000000001');

select throws_ok(
  $$ insert into public.cobertura_temporal
    (coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
    values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
      'Superpuesta', current_date + 3, current_date + 7, '10000000-0000-0000-0000-000000000001') $$,
  '23505', null, 'no admite coberturas superpuestas'
);

select throws_ok(
  $$ update public.cobertura_temporal
     set hasta_anterior = hasta, hasta = hasta + 2
     where id = '20000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'una cobertura futura no se extiende'
);

insert into public.cobertura_temporal
  (id, coordinador_id, pais_id, motivo, desde, hasta, otorgada_por)
values
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-0000000000e3', 'Vigente', current_date - 1, current_date + 2,
   '10000000-0000-0000-0000-000000000001');

select throws_ok(
  $$ update public.cobertura_temporal set hasta = hasta + 2
     where id = '20000000-0000-0000-0000-000000000002' $$,
  '23514', null, 'la extension debe conservar el termino anterior'
);

select lives_ok(
  $$ update public.cobertura_temporal set hasta_anterior = hasta, hasta = hasta + 2
     where id = '20000000-0000-0000-0000-000000000002' $$,
  'una cobertura vigente se extiende conservando el termino anterior'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is(
  (select count(*)::integer from public.paises_operables()),
  2,
  'RF08 ofrece el pais principal y la cobertura vigente'
);
select ok(
  (select es_principal from public.paises_operables() where codigo = 'CL'),
  'RF08 identifica el pais principal'
);
select is(
  (select count(*)::integer from public.paises_operables() where codigo = 'AR'),
  0,
  'RF08 no ofrece una cobertura futura'
);

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::integer from public.paises_operables()),
  3,
  'RF18 permite al Administrador consultar todos los paises activos'
);
reset role;

select set_config('request.headers', '{"x-forwarded-for":"200.1.2.3","user-agent":"pgTAP"}', true);
update public.perfiles set rol = 'invitado'
where id = '10000000-0000-0000-0000-000000000002';

select is(
  (select count(*)::integer from public.seguridad_eventos_auth
   where tipo = 'cambio_rol' and user_id = '10000000-0000-0000-0000-000000000002'
     and ip = '200.1.2.3' and user_agent = 'pgTAP'),
  1,
  'RNF7 registra cambio de rol con usuario e IP'
);

select * from finish();
rollback;
