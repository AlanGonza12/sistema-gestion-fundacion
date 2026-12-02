-- Metadatos de buckets Supabase. TDT adapta estos permisos y límites a AWS.
BEGIN;
INSERT INTO storage.buckets ("id", "name", "public", "file_size_limit", "allowed_mime_types") VALUES ('evidencias', 'evidencias', false, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets ("id", "name", "public", "file_size_limit", "allowed_mime_types") VALUES ('legal', 'legal', false, 10485760, ARRAY['application/pdf']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets ("id", "name", "public", "file_size_limit", "allowed_mime_types") VALUES ('programas', 'programas', true, 614400, ARRAY['image/webp']::text[]) ON CONFLICT (id) DO NOTHING;
COMMIT;
