-- S5-T11 / RF93-RF94: catálogo global con campos públicos explícitos.
-- No amplía SELECT anónimo sobre tablas de gestión ni publica imagen_url.
create function public.catalogo_institucional_publico()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'nombre', p.nombre, 'descripcion', p.descripcion,
    'lineas', coalesce((select jsonb_agg(jsonb_build_object(
      'id', l.id, 'nombre', l.nombre, 'resultadoEsperado', l.resultado_esperado
    ) order by l.orden, l.id) from public.lineas_accion l
       where l.programa_id = p.id and l.eliminado_en is null), '[]'::jsonb)
  ) order by p.nombre, p.id), '[]'::jsonb)
  from public.programas p where p.estado = 'activo' and p.eliminado_en is null;
$$;
revoke all on function public.catalogo_institucional_publico() from public;
grant execute on function public.catalogo_institucional_publico() to anon, authenticated;
