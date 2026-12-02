# Auditoría de Fase 6 y H6-CIERRE — 2 de noviembre de 2026

> Actualización del 3 de noviembre: esta matriz conserva la consulta histórica del día 2, no un estado Jira actualizado. La candidata fue publicada en main (`0490a86`) con CI aprobado y Vercel READY; se confirmó 0059 ya aplicada en Cloud. Véase `publicacion-fase-6-2026-11-02.md`. Bastián completó y reportó el ensayo funcional en Samsung S24/Android 16/Chrome 156 por WiFi, incluyendo archivos, interrupción sin duplicados, instalación y reapertura sin datos privados tras logout; véase `android-fase-6-2026-11-03.md`. Esto actualiza la evidencia de T02/T07/T11, sin declarar completo todo su alcance ni modificar Jira. Persisten los demás pendientes de cierre.

Responsable de consolidación: Bastián Salas (P2). Estado: **cierre todavía no acreditado**. La revisión compara el Sprint 6 real de Jira, las ramas remotas, las evidencias integradas y los servicios; no declara completas tareas sin sus pruebas.

## Fuentes y candidata

- Jira: proyecto SCRUM, tablero 1, Sprint 7 «Sprint 6 — QA y Correcciones», **activo**. Inicio registrado: 29 de octubre de 2026 a las 18:57:07 UTC; fin planificado: 31 de octubre a las 02:30 UTC. El fin planificado no equivale a cierre ejecutado.
- Las doce tareas SCRUM-79–SCRUM-90 pertenecen a ese sprint: 7 En revisión, 3 En Curso y 2 Por Hacer; cero Finalizado. Se leyeron sus descripciones completas. Ninguna tenía comentarios ni adjuntos en la consulta.
- Candidata integrada: `3f78537e40a01cc06bb97e3b9b63b784a2429b7b`. PR #27, #28 y #29 fusionados; no hay PR abiertos en la consulta.
- [CI integrado 41564541650](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41564541650): aprobado. Jobs de tipos/build/unitarias, migraciones/pgTAP y Playwright aprobados; el job de producción se omite porque la rama no es main. No se repite la batería por costumbre.
- Producción: Vercel READY, despliegue `dpl_8yLL2KWGpKNdxqkA8aV7VDX49Cfv`, commit `a555e8b`, región gru1; no es la candidata F6.
- Supabase `ncairbgkkyjtsuiknors`: ACTIVE_HEALTHY, sa-east-1, historial hasta **0058**. La política 0059 aún no está aplicada en Cloud.

## Matriz de las doce tareas

| Tarea Jira | Responsable | Estado Jira | Contraste técnico y paso restante |
| --- | --- | --- | --- |
| [T01 / SCRUM-79](https://proyecto-fge.atlassian.net/browse/SCRUM-79) | Diego | En revisión | RF103, instalación limpia/incremental, tipos y concurrencia documentados en s6-t01-integridad-rf103.md e integrados por #27. CI integrado aprobado. Debe relacionarse el cierre con la candidata y la revisión P1; fusionar no sustituye una aprobación explícita. |
| [T02 / SCRUM-82](https://proyecto-fge.atlassian.net/browse/SCRUM-82) | Salas | Por Hacer | El trabajo existe, pero producción sigue en F5. Falta publicar y comprobar la candidata final: versión, login, Acta, Evidencia, Plan, Reportes/Invitado y recuperación. La confirmación de recuperación del 27 de octubre es histórica y no se convierte en prueba de la candidata nueva. |
| [T03 / SCRUM-81](https://proyecto-fge.atlassian.net/browse/SCRUM-81) | Zamora | En revisión | Evidencia de Indicadores, Donaciones y avance integrada en #27; CI aprobado. Contrastar los criterios con los escenarios finales y registrar revisión P1. |
| [T04 / SCRUM-80](https://proyecto-fge.atlassian.net/browse/SCRUM-80) | Zamora | En revisión | Recorridos y datos E2E aislados integrados; Playwright admite baseURL Cloud y proyectos adicionales. CI integrado aprobado. Las omisiones y los motores/versiones realmente probados deben conservarse separados del ensayo real de navegadores de T11. |
| [T05 / SCRUM-84](https://proyecto-fge.atlassian.net/browse/SCRUM-84) | Alan | En revisión | RNF14/16/17 tienen mediciones locales; RNF15 Cloud mantiene p95 histórico 990,7 ms frente a 500 ms y requiere medición final. RNF18 no está acreditado por la prueba funcional móvil. La fila auxiliar de 5 ms promedio no es el límite RNF15 de Jira (500 ms p95). |
| [T06 / SCRUM-83](https://proyecto-fge.atlassian.net/browse/SCRUM-83) | Alan | En revisión | Separación de divisas y filtros de borrado lógico revisados por P2; 132 pruebas focales previas y check aprobados; cambios integrados y CI final aprobado. Está en condición de consolidar el cierre técnico con sus enlaces y límites de evidencia. |
| [T07 / SCRUM-86](https://proyecto-fge.atlassian.net/browse/SCRUM-86) | Pablo | En revisión | No se localizó evidencia S6 de teléfono real con imagen horizontal, vertical y video, dispositivo, navegador, formatos/pesos y resultado. El usuario no tiene confirmación de un ensayo externo. La prueba funcional acepta la conexión disponible; no acredita por sí sola RNF18/36/37. Se prepara ensayo Android. |
| [T08 / SCRUM-85](https://proyecto-fge.atlassian.net/browse/SCRUM-85) | Pablo | En revisión | Respaldos programados del 28 de octubre al 1 de noviembre aprobados; el del 2 de noviembre falla. La restauración funcional documentada del 27 es LOCAL, no de una copia Cloud. Falta restauración Cloud aislada con Auth, Plan, archivo, permisos, referencias, RTO completo y acceso del receptor. |
| [T09 / SCRUM-87](https://proyecto-fge.atlassian.net/browse/SCRUM-87) | Salas | Por Hacer | Trabajo real integrado: 0059 y firma auditada, 1.001 unitarias/568 pgTAP/16 E2E locales, mutación negativa. [Diego revisó #28 y aprobó 25 casos focales](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/28#issuecomment-6544465663). CI integrado aprobado; Jira está desactualizado. Corresponde consolidar el cierre técnico y mantener separada la publicación Cloud de T02. |
| [T10 / SCRUM-90](https://proyecto-fge.atlassian.net/browse/SCRUM-90) | Diego | En Curso | Privacidad, sesiones, desconexión y expiración real documentadas e integradas por #27. Se conserva el alcance local y los escenarios reutilizados; falta relacionar revisión P1 y cierre de tarea con la candidata. |
| [T11 / SCRUM-88](https://proyecto-fge.atlassian.net/browse/SCRUM-88) | José | En Curso | No se localizó evidencia final de instalación PWA real ni de las dos últimas versiones exigidas de Chrome/Firefox/Edge/Safari. Android permite comprobar Chrome/PWA móvil, pero no acredita Safari ni toda la matriz. Accesibilidad automática y revisión manual se mantienen diferenciadas. |
| [T12 / SCRUM-89](https://proyecto-fge.atlassian.net/browse/SCRUM-89) | José | En Curso | Manual/instalación/dossier no están consolidados con F6; el dossier aún contiene estados del 24 de octubre y 49 migraciones Cloud. Deben reflejar 0058 Cloud, 0059 candidata, nueva Edge y servicios reales, instalación/recuperación y recepción o pendientes expresos. |

No se interpreta la falta de un archivo como prueba de que una persona nunca trabajó; indica que no se encontró evidencia verificable en las fuentes consultadas. Las consultas de reviews formales de #27/#28/#29 devolvieron listas vacías; se conserva por separado la revisión escrita de Diego en #28. No se inventa una aprobación formal a partir de una fusión.

## Incidencia de respaldo encontrada

[41427530746 — 2 de noviembre](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41427530746): falló el paso «Ejecutar respaldo institucional Cloud». El error saneado indica fallo de `supabase link --project-ref ncairbgkkyjtsuiknors`; la causa concreta no se ha establecido. No se atribuye a red, credenciales o base de datos sin diagnóstico.

[41295080181 — 1 de noviembre](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41295080181): aprobado, schedule, commit a555e8b. Es una posible copia de ensayo cuando se confirme custodia de la contraseña y se verifique el artefacto. No se ha descargado ni descifrado en esta auditoría.

Las ejecuciones del 28, 29, 30 y 31 de octubre también aprobaron. Esto amplía la evidencia de continuidad respecto del miércoles anterior, pero no borra el fallo de hoy ni acredita restauración.

## Secuencia de cierre propuesta

1. Preparar y publicar la candidata final identificada, con revisión independiente y autorización de publicación. Para 0059: Edge firmar-documento → aplicación consumidora → migración. No repetir el lote histórico 0050–0058.
2. Humo Cloud y medición de login/permisos sobre esa misma versión; repetir los casos afectados por publicación.
3. Ensayo real Android y PWA siguiendo guia-pruebas-android-fase-6.md, con archivos ficticios y resultados registrados. Completar la matriz de navegadores disponible y dejar visible lo que no pueda probarse.
4. Resolver el fallo del respaldo, verificar una copia Cloud conservada, descifrarla localmente con su custodio y recuperar en Supabase aislado. Cronometrar obtención, preparación, base, objetos y verificaciones funcionales.
5. Actualizar documentación y matriz de requisitos/ensayos; registrar quién recibe y qué queda pendiente. La futura migración AWS corresponde a la coordinación FGE/TDT y no se ejecuta como requisito nuevo del cierre universitario.
6. Vincular evidencias y revisiones a las doce tareas, transicionar solo las que cumplan y registrar la decisión PO/SM e independiente. Cerrar Sprint 6 y H6 solo cuando los criterios aplicables estén acreditados o las excepciones estén acordadas y documentadas, sin presentarlas como pruebas aprobadas.

## Cambios realizados en esta auditoría

Solo consulta de Jira/GitHub/Vercel/Supabase y preparación local de esta matriz y la guía Android. No se ejecutaron pruebas de volumen, resets, restauraciones, despliegues, commits, push, cambios de estado Jira ni cierre de sprint. Se conservaron supabase/config.toml modificado y .claude/ sin seguimiento.
