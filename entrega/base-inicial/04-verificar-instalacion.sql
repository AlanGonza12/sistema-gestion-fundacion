-- Validación de la referencia PostgreSQL/Supabase antes de crear el administrador.
BEGIN READ ONLY;
DO $fge_verificar$
DECLARE tabla text; tiene_datos boolean;
BEGIN
  IF (SELECT count(*) FROM public.paises) <> 3
    OR (SELECT count(*) FROM public.programas) <> 6
    OR (SELECT count(*) FROM public.lineas_accion) <> 17
    OR (SELECT count(*) FROM public.indicadores) <> 5 THEN
    RAISE EXCEPTION 'Los recuentos iniciales difieren del paquete';
  END IF;
  IF (SELECT count(*) FROM pg_tables WHERE schemaname='public') <> 30
    OR EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND NOT rowsecurity) THEN
    RAISE EXCEPTION 'Revisar el inventario de tablas y RLS';
  END IF;
  FOR tabla IN SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename LOOP
    IF tabla NOT IN ('paises','programas','lineas_accion','indicadores','auditoria') THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)',tabla) INTO tiene_datos;
      IF tiene_datos THEN RAISE EXCEPTION 'Se encontraron registros en %',tabla; END IF;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM auth.users) OR EXISTS (SELECT 1 FROM storage.objects) THEN
    RAISE EXCEPTION 'Se encontraron identidades o archivos en el estado inicial';
  END IF;
  IF (SELECT count(*) FROM storage.buckets) <> 3
    OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='evidencias' AND NOT public)
    OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='legal' AND NOT public)
    OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='programas' AND public) THEN
    RAISE EXCEPTION 'Revisar la configuración de buckets';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.indicadores'::regclass
      AND tgname='indicadores_auditoria_trigger' AND tgenabled='O') THEN
    RAISE EXCEPTION 'El trigger de auditoría debe quedar habilitado';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polrelid='storage.objects'::regclass
      AND polname='documentos_solo_firma_auditada' AND NOT polpermissive) THEN
    RAISE EXCEPTION 'Falta la política restrictiva de firma auditada';
  END IF;
  IF has_function_privilege('anon','public.preparar_acceso_evidencia(uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'El acceso privado no debe ejecutarse como anon';
  END IF;
END $fge_verificar$;
COMMIT;
