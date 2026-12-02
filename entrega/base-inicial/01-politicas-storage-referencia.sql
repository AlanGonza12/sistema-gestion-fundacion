-- Políticas de Storage de referencia para su adaptación por TDT.
BEGIN;
CREATE POLICY "Programas imagenes alta administrador" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'programas'::text) AND es_administrador()));
CREATE POLICY "Programas imagenes baja administrador" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'programas'::text) AND es_administrador()));
CREATE POLICY "Programas imagenes edicion administrador" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'programas'::text) AND es_administrador())) WITH CHECK (((bucket_id = 'programas'::text) AND es_administrador()));
CREATE POLICY "documentos_solo_firma_auditada" ON "storage"."objects" AS RESTRICTIVE FOR SELECT TO "authenticated" USING (((bucket_id <> ALL (ARRAY['evidencias'::text, 'legal'::text])) OR storage.allow_any_operation(ARRAY['object.list'::text, 'object.list_v2'::text, 'object.get_authenticated_info'::text, 'object.head_authenticated_info'::text, 'object.info_authenticated'::text, 'object.sign_upload_url'::text, 'object.upload'::text, 'object.upload_signed'::text, 'object.upload_update'::text, 'object.delete'::text, 'object.delete_many'::text])));
CREATE POLICY "evidencias_objetos_lectura" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'evidencias'::text) AND ((EXISTS ( SELECT 1
   FROM evidencias e
  WHERE ((e.ruta_storage = objects.name) AND (e.eliminado_en IS NULL) AND (split_part(objects.name, '/'::text, 2) = (organizacion_de_origen_evidencia(e.origen_tipo, e.origen_id))::text)))) OR (puede_subir_evidencia(name) AND (NOT objeto_evidencia_registrado(name))))));
CREATE POLICY "evidencias_objetos_limpieza" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'evidencias'::text) AND puede_subir_evidencia(name) AND (NOT objeto_evidencia_registrado(name))));
CREATE POLICY "evidencias_objetos_subida" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'evidencias'::text) AND puede_subir_evidencia(name)));
CREATE POLICY "legal_actualizacion_por_pais" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'legal'::text) AND puede_escribir_pais(((string_to_array(name, '/'::text))[1])::uuid))) WITH CHECK (((bucket_id = 'legal'::text) AND puede_escribir_pais(((string_to_array(name, '/'::text))[1])::uuid)));
CREATE POLICY "legal_eliminacion_por_pais" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'legal'::text) AND puede_escribir_pais(((string_to_array(name, '/'::text))[1])::uuid)));
CREATE POLICY "legal_escritura_por_pais" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'legal'::text) AND puede_escribir_pais(((string_to_array(name, '/'::text))[1])::uuid)));
CREATE POLICY "legal_lectura_por_pais" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'legal'::text) AND puede_leer_legal(((string_to_array(name, '/'::text))[1])::uuid)));
COMMIT;
