begin;

select plan(7);

select is(
  (select count(*)::integer from public.programas where eliminado_en is null),
  6,
  'RF71: existen los seis Programas Institucionales'
);

select is(
  -- Solo los vigentes: un Programa eliminado de forma logica (RNF26) no se ofrece.
  (select count(*)::integer from public.programas p
   where p.eliminado_en is null and not exists (
     select 1 from public.lineas_accion l
     where l.programa_id = p.id and l.eliminado_en is null
   )),
  0,
  'RF13: todo Programa tiene al menos una linea de accion'
);

select is(
  (select count(*)::integer from public.lineas_accion
   where eliminado_en is null and length(trim(resultado_esperado)) = 0),
  0,
  'RF72: toda linea tiene su resultado esperado'
);

select ok(
  exists (
    select 1 from public.programas
    where nombre = 'Una vuelta +' and referencias_ods_esg like '%ODS 12%'
  ),
  'RF13: Una vuelta + conserva sus referencias ODS y ESG'
);

select hasnt_function(
  'public',
  'vincular_programa_lineas',
  array['uuid', 'uuid', 'uuid[]'],
  'RF103: la vinculacion directa Organizacion–Programa ya no existe (0044)'
);

select hasnt_function(
  'public',
  'vincular_programas_lineas',
  array['uuid', 'jsonb'],
  'RF103: la vinculacion multiple directa ya no existe (0044)'
);

select has_function(
  'public',
  'guardar_programa',
  array['uuid', 'text', 'text', 'text', 'text', 'text', 'text', 'text', 'jsonb'],
  'RF13/RF14: el guardado transaccional de Programas esta disponible'
);

select * from finish();
rollback;
