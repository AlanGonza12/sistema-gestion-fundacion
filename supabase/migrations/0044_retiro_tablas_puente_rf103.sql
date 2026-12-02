-- =====================================================================
-- 0044 · Retiro de las tablas puente Organizacion–Programa (RF103)
--
-- PROPIEDAD: S3-T01 (Diego) segun docs/fases.md; la ejecuta Bastian Salas
-- en el cierre de la Fase 3, con los consumidores ya adaptados.
-- Requerimientos: RF103 (sustituye a RF78) · RF19-RF21, RF33-RF34
-- (revalidados) · RNF38.
-- Pruebas: supabase/tests/11, 12, 14 y 28 actualizadas.
--
-- Con RF103 la Organizacion se relaciona con un Programa a traves de sus
-- Planes, y cada Accion puede indicar su linea (0035). `fases.md` fija que
-- las tablas puente se retiran «solo cuando no quedan consumidores ni datos
-- sin tratamiento acordado». Revisado al cierre del Sprint 3:
--
--   * Codigo: la interfaz ya no las usa. Se retiran en el mismo cambio la
--     Action `asociacionesProgramas`, `SelectorLineasAccion` y las consultas
--     y mutaciones de vinculacion de `src/modules/lineas-accion/`.
--   * Base: ninguna vista, politica ajena ni funcion las usa, salvo las dos
--     funciones de vinculacion de 0024, que se retiran aqui.
--   * Datos: solo las filas sinteticas de `supabase/seed.sql`, que deja de
--     generarlas. No hay datos reales: el sistema no esta en produccion.
--
-- Las politicas, los triggers de auditoria y los indices de ambas tablas se
-- van con ellas.
-- =====================================================================

drop function if exists public.vincular_programas_lineas(uuid, jsonb);
drop function if exists public.vincular_programa_lineas(uuid, uuid, uuid[]);

drop table if exists public.organizacion_linea_accion;
drop table if exists public.organizacion_programa;
