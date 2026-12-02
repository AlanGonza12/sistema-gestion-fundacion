-- RNF14/RNF16/RNF17: índices de consulta y autorización de lectura por sentencia.
-- RF05c (0011): puede_leer_pais ignora expresamente el país y exige perfil activo.
-- El SELECT sin correlación permite un InitPlan por sentencia, sin cachear entre
-- peticiones ni confiar en los claims de rol. Si cambia RF05c a lectura territorial,
-- estas tres políticas deberán volver a pasar el país de cada fila.
-- No cambia ninguna política INSERT/UPDATE/DELETE ni permisos de funciones.
alter policy "Lectura de organizaciones por pais" on public.organizaciones
  using ((select public.puede_leer_pais(null::uuid)));
alter policy "Lectura de planes por pais" on public.planes
  using ((select public.puede_leer_pais(null::uuid)));
alter policy "Lectura de acciones por pais" on public.acciones
  using ((select public.puede_leer_pais(null::uuid)));

-- El orden coincide con la paginación estable del seguimiento por país.
create index acciones_seguimiento_pais_fecha on public.acciones
  (pais_id, fecha_termino, nombre, id)
  where eliminado_en is null and estado not in ('cumplida', 'cancelada');
-- Joins de métricas y compilación: solo acciones vigentes de cada Plan.
create index acciones_plan_vigentes on public.acciones (plan_id, id)
  include (estado, fecha_inicio, fecha_termino)
  where eliminado_en is null;
create index planes_pais_vigentes on public.planes (pais_id, fecha_inicio desc, id)
  where eliminado_en is null;

analyze public.acciones;
analyze public.planes;
