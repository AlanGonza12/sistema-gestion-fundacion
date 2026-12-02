-- S4-T03 · RF59. La urgencia se deriva de fecha y estado en cada consulta.
begin;
select plan(2);

select is(
  (
    select count(*)::integer
    from information_schema.columns
    where table_schema = 'public'
      and column_name ~* 'urgencia'
  ),
  0,
  'RF59: ninguna tabla publica almacena urgencia'
);

select is(
  (
    select count(*)::integer
    from information_schema.columns
    where table_schema = 'public'
      and column_name ~* 'color'
  ),
  0,
  'RF59: ninguna tabla publica almacena color de urgencia'
);

select * from finish();
rollback;
