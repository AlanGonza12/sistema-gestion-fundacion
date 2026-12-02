-- Productos demo para entornos que ya tenian Organizaciones antes de 0052.
-- En una base local nueva, supabase/seed.sql completa esta carga despues de
-- crear las Organizaciones.

insert into public.productos_cotizacion (organizacion_id, pais_id, nombre, descripcion, unidad)
select od.organizacion_id, od.pais_id, cd.nombre,
  'Producto elaborado por una Organizacion acompanada por FGE.', 'unidad'
from (
  select distinct on (p.codigo) o.id as organizacion_id, p.id as pais_id, p.codigo
  from public.paises p
  join public.organizaciones o on o.pais_id = p.id
  where p.codigo in ('CL', 'AR', 'UY')
    and p.activo and o.estado = 'activa' and o.eliminado_en is null
  order by p.codigo, o.nombre
) od
join (values
  ('CL', 'Mochila artesanal'),
  ('CL', 'Canasto de fibras naturales'),
  ('AR', 'Vela aromatica natural'),
  ('UY', 'Taza ceramica artesanal')
) as cd(codigo, nombre) on cd.codigo = od.codigo
where not exists (
  select 1 from public.productos_cotizacion pc
  where pc.organizacion_id = od.organizacion_id and pc.nombre = cd.nombre
);
