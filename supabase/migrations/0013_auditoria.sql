REVOKE UPDATE, DELETE ON public.auditoria FROM PUBLIC;
REVOKE UPDATE, DELETE ON public.auditoria FROM authenticated;
REVOKE UPDATE, DELETE ON public.auditoria FROM anon;

CREATE OR REPLACE FUNCTION public.bloquear_modificacion_auditoria()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Violacion de seguridad (RF96): Los registros de auditoria son inmutables y no pueden modificarse ni eliminarse.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER auditoria_inmutable_trigger
BEFORE UPDATE OR DELETE ON public.auditoria
FOR EACH ROW EXECUTE FUNCTION public.bloquear_modificacion_auditoria();

ALTER TABLE public.auditoria ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lectura de auditoria solo para administrador" 
ON public.auditoria
FOR SELECT
TO authenticated
USING (public.es_administrador());

CREATE OR REPLACE FUNCTION public.registrar_auditoria()
RETURNS TRIGGER
SECURITY DEFINER
AS $$
DECLARE
  v_usuario_id uuid;
  v_rol text;
  v_ip text;
  v_pais_id uuid;
  v_registro_id uuid;
BEGIN
  v_usuario_id := auth.uid();
  
  IF v_usuario_id IS NOT NULL THEN
    SELECT rol INTO v_rol FROM public.perfiles WHERE id = v_usuario_id;
  END IF;

  -- Detras de un proxy (Vercel) x-forwarded-for trae una lista separada
  -- por comas; el primer valor es el cliente. Si no es una IP valida se
  -- registra NULL en vez de abortar la operacion auditada.
  v_ip := nullif(trim(split_part(
    coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''),
    ',', 1)), '');
  begin
    perform v_ip::inet;
  exception when others then
    v_ip := null;
  end;

  IF TG_OP = 'DELETE' THEN
    v_pais_id := (row_to_json(OLD)->>'pais_id')::uuid;
    v_registro_id := (row_to_json(OLD)->>'id')::uuid;
    
    INSERT INTO public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)
    VALUES (v_usuario_id, v_rol::public.rol_usuario, v_pais_id, v_ip::inet, TG_OP, TG_TABLE_NAME, v_registro_id, row_to_json(OLD)::jsonb, NULL);
    
    RETURN OLD;

  ELSIF TG_OP = 'UPDATE' THEN
    v_pais_id := (row_to_json(NEW)->>'pais_id')::uuid;
    v_registro_id := (row_to_json(NEW)->>'id')::uuid;

    INSERT INTO public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)
    VALUES (v_usuario_id, v_rol::public.rol_usuario, v_pais_id, v_ip::inet, TG_OP, TG_TABLE_NAME, v_registro_id, row_to_json(OLD)::jsonb, row_to_json(NEW)::jsonb);

    RETURN NEW;

  ELSIF TG_OP = 'INSERT' THEN
    v_pais_id := (row_to_json(NEW)->>'pais_id')::uuid;
    v_registro_id := (row_to_json(NEW)->>'id')::uuid;

    INSERT INTO public.auditoria (usuario_id, rol, pais_id, ip, operacion, tabla, registro_id, datos_anteriores, datos_nuevos)
    VALUES (v_usuario_id, v_rol::public.rol_usuario, v_pais_id, v_ip::inet, TG_OP, TG_TABLE_NAME, v_registro_id, NULL, row_to_json(NEW)::jsonb);

    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;