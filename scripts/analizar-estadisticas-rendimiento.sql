-- Mantenimiento LOCAL tras cargar semillas/volumen. No modifica filas, RLS,
-- índices ni esquema. Actualiza estadísticas del planificador en public.
-- Registrar el antes/después y mantener la misma huella de datos al comparar.
do $$
declare tabla record;
begin
  for tabla in
    select tablename from pg_tables where schemaname = 'public' order by tablename
  loop
    execute format('analyze public.%I', tabla.tablename);
  end loop;
end $$;
