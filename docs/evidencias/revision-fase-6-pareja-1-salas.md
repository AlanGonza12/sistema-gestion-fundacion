# Revisión independiente de Pareja 1 — Fase 6

Fecha: 30 de octubre de 2026, zona America/Santiago. Revisor: Bastián Salas (P2). Rama examinada: `origin/feat/fase-6-pareja-1`, commit `72017e9` (código de aplicación igual a `d3106b6`). No se publicó aprobación ni comentario. En la consulta inicial solo estaba abierto el PR #27 de P3; esta es una revisión de la rama de P1, no de un PR de P1 inexistente en esa consulta.

## Resultado

Los cambios de Reportes revisados separan las divisas y filtran Planes de Organizaciones eliminadas y Compromisos de Actas eliminadas. No se identificó un defecto funcional nuevo en esos cambios durante la revisión. La validación independiente aprobó **132 pruebas en 10 archivos** (Reportes y PDF) y `astro check`: **428 archivos, 0 errores, 0 advertencias, 15 hints**.

La aceptación de rendimiento sigue pendiente de corregir las siguientes afirmaciones documentales. Las pruebas locales no certifican Vercel/Cloud, RNF18 ni H6-CIERRE.

## Comentarios preparados para revisión

- **[P2] `docs/mediciones-rendimiento.md:504`:** se atribuye el p95 Cloud histórico de 990,7 ms exclusivamente a latencia transfronteriza y se descarta capacidad de procesamiento sin medición desglosada que lo demuestre. Se debe conservar el valor y el incumplimiento Cloud como antecedentes, presentar esa causa como hipótesis y comprobarla antes de concluirla. Los 42 ms locales no acreditan el límite de producción.

## Coherencia de artefactos

Al recalcular nearest-rank desde las muestras enteras de `rnf15-fase6.json`, se obtuvieron p95 de login 42 ms, RPC 7 ms, UPDATE denegado 7 ms y listado 7 ms. El resumen guarda 42, 6,8, 7,5 y 6,5 ms respectivamente; la tabla documental indica 6,7 ms para el listado. Se debe conservar precisión suficiente o documentar el redondeo y regenerar los resúmenes desde las muestras archivadas. Esta divergencia no demuestra por sí misma un fallo de rendimiento ni permite atribuir una causa.

## Límites y coordinación

Los primeros intentos usaron dependencias incompletas de la copia principal y no sirven para juzgar el producto. La repetición utilizó las dependencias completas del worktree previo, con caché local separada. No se instaló ni actualizó ninguna dependencia. Los logs quedan en `test-results/s6-jueves-viernes/p1-unitarias-repeticion.log` y `p1-check-repeticion.log`.

No se ejecutó benchmark nuevo, carga de volumen, restauración ni modificación de Cloud. La revisión de P3 corresponde a P1 y no se sustituye por esta revisión. La corrección de seguridad de P2 se entrega separadamente a P3 para revisión independiente.
## Actualización de la rama durante la revisión

Se detectó y revisó 72017e9 mediante un segundo fetch. Corrige el aprobado de RNF18 y vuelve a medir navegación, Dashboard y PDF sobre d3106b6; esos puntos ya no se presentan como pendientes. No cambia archivos de aplicación ni tests, por lo que las 132 pruebas y el check siguen siendo equivalentes para su código. Permanece la atribución causal no demostrada del resultado Cloud y la diferencia de precisión del artefacto RNF15. Ese artefacto sigue identificando f0e5a6b y cinco calentamientos, mientras el texto general dice que todas las mediciones se repitieron sobre d3106b6 con uno: debe distinguirse la evidencia reutilizada.
