# Gate 6 / H6-CIERRE — expediente de cierre técnico autorizado

Fecha: 3 de noviembre de 2026, America/Santiago. Consolida Bastián Salas (P2). **Cierre técnico autorizado por Bastián mediante «sí dale» después de revisar resultados y aceptar expresamente las desviaciones. Se hace efectivo al quedar integradas las correcciones en main, aprobar su CI, quedar Vercel READY y comprobar el humo publicado.** Este expediente no se atribuye a una firma de PO/SM ni de otra persona. Safari/versiones omitidos por falta de equipos y login de 909 ms frente a 500 ms se conservan como omisión/desviación aceptadas; no cambian a ensayos exitosos.

Código de correcciones: 82617139bfebb6be3aa875b7ba8b90b90eae82eb, [PR #31](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/31), desde feat/fase-6-pareja-2 hacia integracion/fase-6. El merge posterior de esa integración a main y su ejecución de Verificación identifican la versión publicada; los SHA de fusión y resultados quedan en GitHub y el estado final del sprint en Jira. La autorización de publicación no inventa firmas humanas ajenas.

## Estado real y versión

Consulta actual de Jira: las doce tareas SCRUM-79 a SCRUM-90 están Finalizado. El Sprint 7 «Sprint 6 — QA y Correcciones» sigue active según la operación de sprint del tablero 1. El cambio de SCRUM-88 a Finalizado lo realizó Diego el 3 de noviembre a la 01:00:46 local; la consulta de comentarios/adjuntos no aporta evidencia adicional de Safari ni una decisión global de Gate. No se revierte el estado de las tareas ni se infiere cierre de sprint a partir de ellas.

Base publicada: **0490a869fa145f007fa2d2080d7dc97c0a025747**, [PR #30](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/30), [CI aprobado](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41568040783), https://proyecto-fundacion-01.vercel.app. Los nuevos cambios locales son la corrección del restaurador, contraste/semántica y la consolidación documental. La rama local correcta es feat/fase-6-pareja-2, actualizada por fast-forward a esa misma base sin crear commits ni publicar.

## Matriz de decisión

| Criterio H6 | Evidencia y alcance | Paso restante |
| --- | --- | --- |
| Commit/build/configuración/URL | Publicación base 0490a86 documentada; correcciones 8261713 revisadas y probadas. | Cierre efectivo cuando su integración a main tenga CI aprobado, Vercel READY y humo; trazabilidad en los PR y workflow. |
| Tipos, build, pruebas | Main tiene CI completo; las correcciones tienen regresión unitaria, tipos/build y auditoría de navegador. Recuperación tiene 78 pgTAP sobre esquema restaurado. | Conservar CI de la nueva revisión al publicarla; no presentar el CI anterior como ejecución de un SHA nuevo. |
| RF103, permisos, privacidad, fechas y concurrencia | Evidencias integradas s6-t01, s6-t03, s6-t04, s6-t10 y revisión P2/P3; restauración compara ACL y FK y vuelve a probar RF103 y firma. | Revisión técnica independiente de correcciones completada y vinculada; se conserva su alcance real. |
| Recuperación | [Copia Cloud recuperada](respaldo-cloud-fase-6-2026-11-03.md), once archivos íntegros, login/Plan/UI/permisos; RTO 49 min 20 s. | Corrección de defaults revisada e incluida en 8261713; publicación según condición inicial. Recepción institucional diferenciada. |
| Rendimiento | RNF14/16/17 locales y RNF15 local conservados. RNF18: S24, JPG 132 KB, 4G 33,8 Mbps, 2,94 s y apertura sin duplicados. Login Cloud final: 100/100 válidos, p95 909,02 ms. | Límite Cloud 500 ms incumplido, desviación aceptada expresamente por Bastián. [Medición y decisión](rnf15-cloud-fase6-final.md). No se inventa cumplimiento. |
| Compatibilidad y accesibilidad/PWA | [54 vistas automatizadas y correcciones](s6-accesibilidad-cierre-2026-11-03.md); Android instalado y logout/offline reportados por Bastián. | Versiones exigidas/Safari omitidos por instrucción expresa del usuario el 3 de noviembre, por falta de equipos. No se cuentan como pruebas exitosas. La cobertura automatizada no equivale a certificación completa de accesibilidad. |
| Manual/instalación/dossier/cuentas | Documentos consolidados para la candidata y dependencias PostgreSQL/Auth/Storage/Edge/PostgREST/Vercel. Acceso demo y custodia/descifrado reales. | El cierre técnico usa la demo autorizada. Titularidad/receptor/accesos FGE-TDT quedan como pendientes expresos de entrega institucional, no como recepción realizada. |
| Decisión y revisión independiente | Tareas finalizadas; revisión técnica por agente separado solicitada por Bastián y hallazgo corregido. Bastián acepta omisiones/desviación y autoriza integración/despliegue/cierre. | Se registra la autoridad real del usuario y se evita atribuir firmas de PO/SM o Pareja 3 que no existen. |
| Hitos | Término técnico 6 noviembre; presentación 20; documentación/instalación final 23. | La migración AWS posterior no es una tarea nueva de este cierre universitario. |

## Cambios preparados para revisión

Verificación final de la candidata local: 1.049 unitarias en 108 archivos; astro check sobre 458 archivos con cero errores, cero advertencias y 15 hints; build completo aprobado. Son resultados del worktree sobre 0490a86 con las correcciones copiadas, no una ejecución nueva de CI remoto. El manifiesto candidata-cierre-gate-6.json identifica los archivos preparados y sus hashes, excluyendo configuración personal y artefactos privados.

- Restaurador: neutraliza defaults extra del destino antes de crear objetos, conservando ACL del volcado; regresión real antes/después y comparación con Cloud documentadas.
- Interfaz: derivados verdes accesibles en textos/controles y group semántico de gráficos, conservando paleta decorativa y comportamiento.
- Documentación: manual, instalación, dossier, recuperación, rendimiento, evidencia móvil y expediente actual. Se corrigió el límite auxiliar de 5 ms promedio del RPC al criterio vigente de 500 ms p95 sin alterar sus muestras.

## Revisión técnica independiente y alcance actualizado

Un agente separado, sin historial de razonamiento del autor y en modo de solo lectura, revisó el diff contra 0490a86. Identificó una regresión visual de prioridad baja en los selectores de la ficha de Organización; se corrigió y el mismo revisor comprobó su resolución. No dejó defectos bloqueantes confirmados. El [registro de revisión](revision-independiente-cierre-gate-6.md) no se presenta como firma humana de Pareja 3 ni PO/SM.

El usuario indicó: «las versiones exigidas/safari vamos a omitirlas ya que nadie tiene el sistema de mac o iphone». Se aplica esa omisión al alcance de cierre solicitado. No se cambian retrospectivamente las descripciones de Jira ni se informa un Safari probado.

RNF15 se midió con cien muestras secuenciales del endpoint Cloud real, pausas de 13 s y logout local de cada sesión. auth-login v3 igual a la base local; cien respuestas válidas y cien sesiones cerradas, sin excluir muestras. p95 909,02 ms; límite 500 ms incumplido y desviación aceptada por el usuario. El resultado histórico permanece con su fecha y la nueva medición no se presenta como optimización.

Tras la autorización se creó y publicó 8261713 en la rama de Pareja 2 y se abrió PR #31. Se preservaron supabase/config.toml modificado y .claude/ preexistentes. SQL, copias descifradas, sesiones, credenciales y capturas privadas permanecen ignorados fuera del entregable.

## Registro de autorización y alcance

La autorización de Bastián cubre commit/push en Pareja 2, PR de integración y despliegue en main para completar el cierre. La revisión técnica independiente fue realizada por agente separado y terminó sin defectos bloqueantes confirmados tras corregir el hallazgo. Decisiones expresas: omitir versiones/Safari por falta de equipos y aceptar 909 ms de login Cloud. El cierre técnico se condiciona a publicación/CI/humo reales, conforme a la primera sección; no se afirma que el límite de 500 ms se cumplió ni se suplanta una firma humana. La entrega institucional posterior y la migración AWS conservan su alcance y fechas separados.
