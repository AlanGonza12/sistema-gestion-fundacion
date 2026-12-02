-- 1. CREACIÓN DE BUCKETS PRIVADOS
-- Creamos los buckets asegurando que public = false para forzar el uso de URLs firmadas (RNF39)
INSERT INTO storage.buckets (id, name, public) 
VALUES 
  ('evidencias', 'evidencias', false),
  ('legal', 'legal', false)
ON CONFLICT (id) DO NOTHING;

-- 2. POLÍTICAS RLS (Aislamiento por país)
-- La clave aquí es que la estructura de carpetas en el Storage obligatoriamente 
-- comenzará con el ID del país. Ejemplo: "ID_DEL_PAIS/ID_ORGANIZACION/archivo.pdf"

-- LECTURA: El Coordinador puede leer si tiene acceso al país de la carpeta. Administrador lee todo.
CREATE POLICY "Lectura de archivos por pais"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id IN ('evidencias', 'legal') AND
  public.puede_leer_pais((string_to_array(name, '/'))[1]::uuid)
);

-- ESCRITURA (INSERT): Solo Coordinadores con acceso al país (principal o cobertura vigente).
CREATE POLICY "Escritura de archivos por pais"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id IN ('evidencias', 'legal') AND
  public.puede_escribir_pais((string_to_array(name, '/'))[1]::uuid)
);

-- ACTUALIZACIÓN (UPDATE)
CREATE POLICY "Actualizacion de archivos por pais"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id IN ('evidencias', 'legal') AND
  public.puede_escribir_pais((string_to_array(name, '/'))[1]::uuid)
);

-- ELIMINACIÓN (DELETE)
CREATE POLICY "Eliminacion de archivos por pais"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id IN ('evidencias', 'legal') AND
  public.puede_escribir_pais((string_to_array(name, '/'))[1]::uuid)
);