BEGIN;
-- Decisión de alcance de Diego, 5 de noviembre de 2026:
-- la portada pública conserva información institucional; cifras y evidencias
-- se consultan mediante los accesos autorizados, no como visitante anónimo.
-- No altera registros, consentimientos ni el acceso privado a evidencias.
revoke execute on function public.cifras_publicas() from public, anon;
revoke execute on function public.listar_multimedia_publica(uuid, integer) from public, anon;
revoke execute on function public.preparar_acceso_evidencia_publica(uuid) from public, anon, authenticated;

comment on function public.cifras_publicas() is
  'Consulta conservada para sesiones autenticadas. Retirada del sitio público el 05-11-2026.';
comment on function public.listar_multimedia_publica(uuid, integer) is
  'Metadatos conservados para sesiones autenticadas. Sin ejecución anónima desde el 05-11-2026.';

COMMIT;
