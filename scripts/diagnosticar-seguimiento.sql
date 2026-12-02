-- Diagnóstico local, NO benchmark. Revierte todas las políticas al finalizar.
-- Compara el mismo SQL autenticado con y sin InitPlan; los índices 0045 se
-- mantienen en ambos casos para aislar el coste de autorización por fila.
begin;
alter policy "Lectura de organizaciones por pais" on public.organizaciones using (public.puede_leer_pais(pais_id));
alter policy "Lectura de planes por pais" on public.planes using (public.puede_leer_pais(pais_id));
alter policy "Lectura de acciones por pais" on public.acciones using (public.puede_leer_pais(pais_id));
select set_config('request.jwt.claims', json_build_object('role','authenticated','sub',
  (select id from public.perfiles where correo='coord.cl@fge.org'))::text, true);
set local role authenticated;
\echo AUTORIZACION POR FILA
explain (analyze, buffers)
select a.id,a.nombre,a.estado,a.fecha_termino,p.id,p.nombre,o.nombre,pr.nombre,pa.zona_horaria
from public.acciones a
left join public.planes p on p.id=a.plan_id
left join public.organizaciones o on o.id=p.organizacion_id
left join public.programas pr on pr.id=p.programa_id
left join public.paises pa on pa.id=a.pais_id
where a.eliminado_en is null and a.estado not in ('cumplida','cancelada')
  and a.pais_id=(select id from public.paises where codigo='CL')
order by a.fecha_termino,a.nombre,a.id limit 1000;
reset role;
alter policy "Lectura de organizaciones por pais" on public.organizaciones using ((select public.puede_leer_pais(null::uuid)));
alter policy "Lectura de planes por pais" on public.planes using ((select public.puede_leer_pais(null::uuid)));
alter policy "Lectura de acciones por pais" on public.acciones using ((select public.puede_leer_pais(null::uuid)));
set local role authenticated;
\echo AUTORIZACION POR SENTENCIA
explain (analyze, buffers)
select a.id,a.nombre,a.estado,a.fecha_termino,p.id,p.nombre,o.nombre,pr.nombre,pa.zona_horaria
from public.acciones a
left join public.planes p on p.id=a.plan_id
left join public.organizaciones o on o.id=p.organizacion_id
left join public.programas pr on pr.id=p.programa_id
left join public.paises pa on pa.id=a.pais_id
where a.eliminado_en is null and a.estado not in ('cumplida','cancelada')
  and a.pais_id=(select id from public.paises where codigo='CL')
order by a.fecha_termino,a.nombre,a.id limit 1000;
rollback;
