# Publicación técnica de Fase 5 e inicio de QA

Fecha: 27 de octubre de 2026, zona de Chile. La publicación técnica no acredita
recepción institucional ni completa por sí sola los criterios operativos del Gate.

## Versión publicada

- Commit de producción: `a555e8b2b7ff68e7326fc1bd6cee7faaaa845138`.
- Los PR #22, #23, #24 y #25 quedaron fusionados en `integracion/fase-5`.
  El [PR #26](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/26) publicó
  esa candidata en `main`; no quedan PR abiertos de Fase 5.
- [Pipeline de producción aprobado](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/40613375526).
- Vercel: `dpl_8yLL2KWGpKNdxqkA8aV7VDX49Cfv`, estado `READY`, destino
  `production`, región `gru1`, alias público
  <https://proyecto-fundacion-01.vercel.app>.
- Supabase: `ncairbgkkyjtsuiknors`, migraciones hasta 0058. Se conserva la
  excepción demo de 0052/0053 en el historial y el manifiesto
  [cierre-cloud-0058.json](cierre-cloud-0058.json). No se cargó seed en Cloud.

## Comprobaciones

El pipeline de `main` aprobó tipos/build, 957 unitarias, migraciones/pgTAP
y Playwright escritorio/móvil: **173 aprobadas y 9 omitidas, sin reintentos**.
La reconstrucción y el ensayo incremental previo aprobaron 555 aserciones SQL.
Las dos intermitencias observadas en el CI anterior del candidato quedan
registradas; una corrida exitosa no demuestra que se haya eliminado su causa.

Sobre el dominio público se comprobaron por HTTP portada, login, recuperación,
health, API institucional, manifiesto y worker con respuesta 200. La API devolvió
el contrato `datos` sin caché. Gestión y Usuarios redirigieron a login sin sesión.
En navegador a 1280 y 390 px se comprobó el rechazo de recuperación sin sesión,
sin exponer el formulario de contraseña, y el worker registrado desde login.
No se equipara esa comprobación a instalar la PWA manualmente en un dispositivo.

La recuperación completa con correo se comprobó localmente, también sin
JavaScript. El 27 de octubre de 2026, Bastián Salas confirmó la comprobación
manual sobre la versión publicada: solicitó un correo nuevo desde el dominio
público, abrió «Nueva contraseña», completó el cambio e inició sesión con la
nueva contraseña. La evidencia de esta ejecución es su confirmación en el chat;
no se recibieron contraseña ni enlace, ni se atribuye una observación automatizada.
El recorrido funcional de recuperación en Cloud queda comprobado para ese ensayo.

## Continuidad y pendientes

La copia manual previa a la migración aprobó. Se autorizó expresamente una
nueva copia cifrada desde `main`, ejecución
[40613480817](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/40613480817),
que terminó **aprobada** sobre `a555e8b`. Generación, verificación, cifrado y
conservación aprobaron. El artefacto `supabase-backup-40613480817`, ID
`12783792764`, ocupa 1.353.908 bytes y se comprobó no caducado. No se descargó
ni descifró en esta sesión. El workflow diario quedó publicado en
`main`, programado a las 03:00 UTC. El 28 de octubre se comprobó la primera
ejecución por `schedule`, **40661827128**, aprobada, con artefacto cifrado
`12804697170` no caducado. Se conserva su hora real y sus límites en
[s6-miercoles-salas.md](s6-miercoles-salas.md). No se acredita todavía
continuidad durante varios días ni recuperación funcional desde esa copia Cloud.

| Pendiente | Seguimiento de Sprint 6 |
|---|---|
| Nueva medición de login/permisos Cloud; el p95 histórico de login fue 990,7 ms | Alan, S6-T05, con Salas S6-T02. El cambio a `gru1` no prueba cumplir 500 ms. |
| Continuidad de ejecuciones diarias y recuperación aislada de base, archivos y servicios, con RTO completo | Pablo, S6-T08; primera ejecución programada ya comprobada. |
| Intermitencias de navegación territorial y edición de filtros en el ensayo | Zamora, S6-T04; registrar navegación/hidratación antes de atribuir una causa. |
| Instalación y compatibilidad reales de PWA | José, S6-T11. |
| Receptor FGE y recepción de cuentas, manual y dossier | Salas S6-T02 y José S6-T12, con PO/SM y contraparte. |

Las ramas de Fase 6 se preparan desde esta publicación para continuar QA,
sin añadir funcionalidades. No existían ramas anteriores de Fase 6 que borrar.
La apertura de ramas no constituye autoaprobación del Gate ni de H6-CIERRE.
