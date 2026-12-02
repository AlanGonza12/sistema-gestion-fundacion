# Avance de cierre Fase 6 — 3 noviembre 2026

> Actualización posterior: token y clave actualizados; copia Cloud del run 41573723999 descifrada por el custodio y recuperada funcionalmente en destino aislado en 49 min 20 s. Datos/archivos, Auth/Plan/UI, ACL, FK y pgTAP aprobados tras corregir defaults del restaurador. Véase [ensayo completo](respaldo-cloud-fase-6-2026-11-03.md). Los impedimentos de token/clave/Docker de esta consulta histórica quedaron resueltos para este ensayo. Resta revisión/publicación del cambio y consolidación de T08; no se alteraron estados Jira ni los demás requisitos pendientes.

> Consolidación final del mismo día: Jira ya muestra doce Finalizado. RNF18 confirmado en 4G; correcciones de contraste/ARIA revisadas técnicamente por un agente separado y hallazgo de estilo resuelto. Login Cloud final 100/100 válido, p95 909,02 ms; Bastián aceptó documentar la desviación frente a 500 ms y omitir versiones/Safari por falta de equipos. Véase [expediente vigente](gate-6.md), que sustituye los pendientes históricos de este archivo. La consolidación/publicación y el registro formal siguen identificados sin fingir aprobación humana.

## Consulta vigente de Jira

Sprint 7, proyecto SCRUM. Consulta de las doce tareas: siete Finalizado (SCRUM-79, 80, 81, 82, 83, 87 y 90), tres En revisión (84, 85 y 86) y dos En Curso (88 y 89). Los cinco pendientes no tenían comentarios en la consulta. No se modificaron estados ni se declaró cierre del sprint.

## Comprobaciones realizadas

- Se reutiliza CI aprobado de main 0490a86: https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41568040783. Su batería usa un Supabase local de CI; no se presenta como ensayo Cloud autenticado.
- Bastián ejecutó el ensayo Android real; sus datos y límites están en [android-fase-6-2026-11-03.md](android-fase-6-2026-11-03.md).
- Navegadores de escritorio reales automatizados: Chrome 156.0.8078.80 y Edge 156.0.4314.58, anchos 390 y 1365 px, sin sesión. Portada, login, recuperación (`/restablecer-password`) y redirección de `/app` a login: 16 comprobaciones aprobadas, sin desbordamiento horizontal. Inputs y botones visibles inspeccionados no inferiores a 48 × 48 px en esas vistas. El foco del login cambia el borde y se conserva captura; no se interpreta `outline:none` como ausencia de toda señal de foco. No se certifica teclado completo ni contraste de toda la aplicación.
- Primera exploración probó por error `/recuperar-password` y obtuvo 404; no es la URL enlazada por la aplicación. Se corrigió el destino del ensayo, sin cambiar producto.
- Inspección limitada de ocho respuestas públicas (HTML, worker, manifest.json y JS/CSS enlazados directamente): ninguna coincidencia de JWT con rol service_role ni claves con prefijo sb_secret_. Login y recuperación responden con no-store. Esto no sustituye una inspección de todos los bundles ni de todas las respuestas autenticadas. `/manifest.webmanifest` no es la ruta configurada; se comprobó `/manifest.json`.
- Supabase: auth-login, publicar-multimedia y firmar-documento ACTIVE, versiones 3, 3 y 2 respectivamente. No se consultaron valores de secretos.
- Manual, instalación, dossier y procedimiento de respaldo actualizados localmente a la candidata publicada y a los impedimentos reales.

Los artefactos técnicos y capturas se conservan ignorados en `test-results/cierre-fase-6-2026-11-03/`: navegadores.json e inspeccion-publica.json. Los informes no incluyen contraseñas, tokens ni sesiones.

## Requisitos que todavía no se pueden dar por cumplidos

| Tarea | Pendiente real |
| --- | --- |
| SCRUM-84, rendimiento | RNF15 final conserva medición histórica fuera del límite; falta medir/corregir con las condiciones del requisito. RNF18 requiere 4G y velocidad de subida comprobada; el ensayo Android por WiFi con fotos pequeñas no lo acredita. |
| SCRUM-85, recuperación | Token de Supabase del workflow inválido; clave anterior no localizada; motor Docker no disponible. Falta copia descifrable y ensayo funcional aislado completo con RTO y acceso del receptor. |
| SCRUM-86, teléfono real | Recorrido realizado por Bastián y documentado. Faltan nombres/formatos y capturas si se requieren para completar trazabilidad y revisión P2. No se inventan bytes exactos a partir de KB/MB mostrados en el teléfono. |
| SCRUM-88, navegadores/accesibilidad | Android/PWA y humo público Chrome/Edge disponibles. Faltan dos últimas versiones exigidas de todos los navegadores, Firefox y Safari reales, y cobertura autenticada/contraste/teclado completa. WebKit no sustituye Safari. |
| SCRUM-89, documentación | Documentos consolidados localmente. Falta revisión P3, validación reproducible de recuperación y receptor/cuentas institucionales o pendientes expresos de entrega. |

## Próximos pasos dependientes

Bastián actualiza SUPABASE_ACCESS_TOKEN en GitHub y, para una nueva copia, guarda una contraseña nueva fuera de GitHub antes de configurar BACKUP_ENCRYPTION_KEY. No se comparten valores por chat. Después se puede ejecutar el respaldo autorizado y ensayar su recuperación en un destino separado. La copia antigua no se considera recuperada con la clave nueva.

No se hicieron commits, push, nueva publicación, cambio de secretos, reset ni importación Cloud en esta revisión. Se preservaron supabase/config.toml y .claude/. Gate 6 sigue sin acreditarse completamente.
