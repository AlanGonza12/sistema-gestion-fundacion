begin;
select plan(10);

select ok(
  not has_function_privilege('anon', firma, 'execute')
  and not has_function_privilege('authenticated', firma, 'execute'),
  'Los roles del API no ejecutan directamente ' || firma
)
from (values
  ('public.registrar_auditoria()'),
  ('public.registrar_cambio_rol()'),
  ('public.validar_publicabilidad_evidencia()')
) as funciones(firma);

select ok(
  (select exists (
    select 1 from unnest(p.proconfig) as configuracion(valor)
    where configuracion.valor like 'search_path=%'
  ) from pg_proc as p where p.oid = firma::regprocedure),
  firma || ' tiene search_path fijo'
)
from (values
  ('public.actualizar_solicitud_privacidad()'),
  ('public.incrementar_version_evidencia()'),
  ('public.incrementar_version()'),
  ('public.registrar_auditoria()'),
  ('public.controlar_edicion_historicas()'),
  ('public.bloquear_modificacion_auditoria()')
) as funciones(firma);

select ok(has_function_privilege('anon', 'public.catalogo_institucional_publico()', 'execute'),
  'El catálogo institucional sigue disponible para visitantes');
select * from finish();
rollback;
