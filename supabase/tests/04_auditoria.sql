BEGIN;
-- Declaramos la cantidad de pruebas que vamos a ejecutar
SELECT plan(5);

-- 1. Verificar que la tabla existe
SELECT has_table('public', 'auditoria', 'La tabla auditoria debe existir en el esquema public');

-- Insertamos un registro semilla directamente (saltando RLS porque el test corre como superusuario)
INSERT INTO public.auditoria (operacion, tabla) VALUES ('TEST_INICIAL', 'prueba_inmutabilidad');

-- 2. Verificar que UPDATE falla (Inmutabilidad - RF96)
-- throws_ok evalúa que la sentencia SQL genere un error específico.
SELECT throws_ok(
  $$ UPDATE public.auditoria SET operacion = 'HACK' WHERE tabla = 'prueba_inmutabilidad' $$,
  'P0001',
  'Violacion de seguridad (RF96): Los registros de auditoria son inmutables y no pueden modificarse ni eliminarse.',
  'RF96: Un UPDATE sobre la tabla auditoria debe ser rechazado y bloqueado por el trigger'
);

-- 3. Verificar que DELETE falla (Inmutabilidad - RF96)
SELECT throws_ok(
  $$ DELETE FROM public.auditoria WHERE tabla = 'prueba_inmutabilidad' $$,
  'P0001',
  'Violacion de seguridad (RF96): Los registros de auditoria son inmutables y no pueden modificarse ni eliminarse.',
  'RF96: Un DELETE sobre la tabla auditoria debe ser rechazado y bloqueado por el trigger'
);

-- 4 y 5. Probar la generación automática del registro (RF64)
-- Para esto, creamos una tabla de gestión temporal en memoria y le enganchamos tu trigger
CREATE TABLE public.tabla_prueba_gestion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pais_id uuid,
  nombre text
);

CREATE TRIGGER prueba_gestion_auditoria_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.tabla_prueba_gestion
FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();

-- Disparamos un INSERT
INSERT INTO public.tabla_prueba_gestion (nombre) VALUES ('Prueba Trigger');

SELECT is(
  (SELECT count(*)::integer FROM public.auditoria WHERE tabla = 'tabla_prueba_gestion' AND operacion = 'INSERT'),
  1,
  'RF64: Un INSERT en una tabla de gestión debe generar un registro de auditoría automáticamente'
);

-- Disparamos un UPDATE
UPDATE public.tabla_prueba_gestion SET nombre = 'Prueba Trigger Modificado';

SELECT is(
  (SELECT count(*)::integer FROM public.auditoria WHERE tabla = 'tabla_prueba_gestion' AND operacion = 'UPDATE'),
  1,
  'RF64: Un UPDATE en una tabla de gestión debe generar un registro de auditoría automáticamente'
);

-- Deshacemos todos los cambios (las pruebas no deben dejar basura en la base de datos)
ROLLBACK;