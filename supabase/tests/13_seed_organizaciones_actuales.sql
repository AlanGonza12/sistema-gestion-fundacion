-- =====================================================================
-- 13 · Datos de trabajo del seed
--
-- Excluye los datos de volumen (Organizaciones "Volumen %", cargadas a
-- pedido con npm run seed:volumen) y los registros con borrado logico, que
-- dejan las pruebas end-to-end al limpiar. Sin eso, esta prueba fallaba
-- despues de correr la suite e2e hasta hacer db:reset.
-- =====================================================================
begin;

select plan(5);

create temporary view organizaciones_seed as
  select o.id, p.codigo
  from public.organizaciones o
  join public.paises p on p.id = o.pais_id
  where o.nombre not like 'Volumen %' and o.eliminado_en is null;

select is(
  (select count(*)::integer from organizaciones_seed where codigo = 'CL'),
  4,
  'el seed contiene 4 Organizaciones de Chile'
);

select is(
  (select count(*)::integer from organizaciones_seed where codigo = 'AR'),
  16,
  'el seed contiene 16 Organizaciones de Argentina'
);

select is(
  (select count(*)::integer from organizaciones_seed where codigo = 'UY'),
  2,
  'el seed contiene 2 Organizaciones de Uruguay'
);

select is(
  (select count(*)::integer from public.planes pl
    where pl.eliminado_en is null and pl.organizacion_id in (select id from organizaciones_seed)),
  0,
  'el seed no genera Planes'
);

select is(
  (select count(*)::integer from public.acciones a
    join public.planes pl on pl.id = a.plan_id
    where a.eliminado_en is null and pl.eliminado_en is null
      and pl.organizacion_id in (select id from organizaciones_seed)),
  0,
  'el seed no genera Acciones'
);

select * from finish();
rollback;
