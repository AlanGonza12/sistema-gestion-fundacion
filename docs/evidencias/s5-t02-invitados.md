# S5-T02 — Dominio, pantallas y frontera de Invitados

Responsable: Diego. Verificación: 22 de octubre de 2026, America/Santiago. Base `4275263`, con cambios locales de T02 sin publicar. Estado: implementación de aplicación y persistencia local; ensayo Cloud e integración final pendientes. No se considera cerrada SCRUM-68.

## Entrega propia

- Esquemas Zod compartidos, reglas de estados, generación/hash de secretos separados de enlace y sesión.
- Casos de uso de solicitud, aprobación/rechazo, reenvío y revocación; destinatario persistido, resultado de correo separado y confirmación por emisión.
- Adaptador de persistencia tipado y explícito; un RPC inexistente falla con indisponibilidad, sin simular éxito.
- Adaptador Resend de servidor con texto plano e idempotencia por emisión; respuestas administrativas sin token/enlace.
- Formularios de servidor en `/solicitar-acceso`, `/admin/invitados`, entrada y consulta en `/invitado`; validación de origen, cookies limitadas y respuestas sin caché.
- Actions separadas que reutilizan los mismos adaptadores HTTP y registro mínimo de `invitados` en el índice central; las páginas propias también usan POST directo.
- Migración nueva 0048 con transiciones atómicas, sesión opaca, privilegios y auditoría sin hashes; tipos regenerados desde el esquema local aplicado.
- Consulta mediante proyecciones cerradas y los DTO de Salas; sin reusar fichas internas con contactos/responsables.
- [Contrato de integración](../tecnica/contratos-invitados.md) con argumentos, respuestas, invariantes, permisos y pruebas de persistencia exigibles.

## Comprobaciones ejecutadas

| Comando | Resultado y alcance |
| --- | --- |
| `npm run test -- src/modules/invitados` | 35 aprobadas en 6 archivos. Validación, vigencia presentada, decisiones, orden de envío/confirmación, fallos, hashes, sesiones sin caché, DTO y guardas HTTP. |
| `npm run test -- --maxWorkers=2` | 758 aprobadas en 82 archivos, frente a 723 en la base de PR #20. Dos workers evitan los timeouts observados bajo carga de Docker. |
| `npm run check` | 0 errores, 0 warnings, 8 hints preexistentes. |
| `npm run build` | Compilación SSR y empaquetado Vercel completos. |
| `npx playwright test e2e/invitados.spec.ts --workers=2 --reporter=line` | 12 aprobadas: seis casos en Chromium y móvil. Formulario, validación del servidor, origen ajeno, GET de enlace sin consumo, falta de sesión y protección administrativa/gestión. |
| Playwright `invitados.spec.ts` + `invitados-flujo.spec.ts`, un worker, stack/buzón aislados | 16 aprobadas en Chromium y móvil: las doce anteriores y cuatro recorridos con persistencia real. Incluyen aprobación/correo, rechazo, fallo/reenvío, consumo único, consulta, expiración, revocación y cierre con secreto anterior denegado. |
| `37_invitados.sql` vía psql/pgTAP | 41 aprobadas contra roles y tablas reales del stack aislado, incluida lectura proyectada de Organizaciones/Planes/Acciones. |
| Supabase CLI `test db` en `FGE_S5_T02` | 497 aprobadas en 37 archivos, incluyendo la batería previa y las 41 nuevas. |
| `INVITADOS_TEST_DB_CONTAINER=supabase_db_FGE_S5_T02 node scripts/test-concurrencia-invitados.mjs` | Dos conexiones, exactamente un consumo ganador, un evento auditado y sesión revocada denegada. |

La primera corrida E2E aprobó diez y falló dos por esperar el texto de nuestra guarda cuando Astro ya había bloqueado el POST entre sitios. Se ajustó la aserción al rechazo funcional HTTP 403, conservando el control, y se repitieron las doce con resultado aprobado.

El recorrido con formularios reales detectó que `Referrer-Policy: no-referrer` convertía Origin en `null` y Astro rechazaba también el POST legítimo. Se corrigió a `same-origin`, manteniendo el rechazo de origen ajeno. Se ajustaron las aserciones al 401/SQLSTATE 42501 que PostgREST devuelve para anon, la limpieza de URL de entrada y el tiempo de arranque de Auth. La última repetición completa aprobó los 16 casos. Después de corregir la cabecera se repitieron las 35 unitarias del módulo, todas aprobadas.

Los doce casos de frontera de navegador no envían solicitudes válidas ni modifican datos. Los tests unitarios usan dobles explícitos; la atomicidad y revocación se comprobaron además mediante SQL y dos conexiones reales. El transporte local de correo acredita el protocolo de aplicación; la entrega efectiva por Resend requiere el ensayo del entorno desplegado.

## Pendientes concretos

1. Configuración y ensayo Cloud acordado con S5-T01: migración, remitente/dominio, variables de servidor, recepción real y cookies sobre HTTPS.
2. José puede integrar enlaces de navegación a las rutas estables; Zamora puede continuar el registro de otras Actions sin depender de cambios internos de este módulo.
3. Revisar numeración al integrar con otros frentes. 0048 estaba libre en las ramas remotas consultadas; no se modifican migraciones publicadas.
4. Registrar el commit candidato cuando se publique y mantener la revisión cruzada de seguridad y el despliegue acordado.

Las 48 migraciones se aplicaron en `FGE_S5_T02`, con puertos propios y configuración fuera del repositorio. No se han alterado políticas ni datos de Cloud. El archivo local del plan está excluido mediante `.git/info/exclude`; no forma parte de esta entrega.

## Repetir el recorrido aislado

Preparar un workdir de Supabase separado, con `project_id = "FGE_S5_T02"`, API `55421`, base `55422`, las migraciones/seed de esta versión y Edge `auth-login` operativa. El contenedor requerido es `supabase_db_FGE_S5_T02`; las cuentas y datos deben ser ficticios. No utilizar el proyecto Cloud ni cambiar el `.env` compartido.

Configurar las siguientes variables solo en los procesos de prueba:

| Variable | Valor local |
| --- | --- |
| `PUBLIC_SUPABASE_URL` | `http://127.0.0.1:55421` |
| `PUBLIC_SUPABASE_ANON_KEY` | Clave pública del stack aislado, obtenida con Supabase CLI `status`. |
| `PUBLIC_SITE_URL` / `PLAYWRIGHT_PORT` | `http://localhost:4361` / `4361` |
| `E2E_INVITADOS` | `1` |
| `INVITADOS_TEST_DB_CONTAINER` | `supabase_db_FGE_S5_T02` |
| `INVITADOS_MAILBOX_PORT` | `55181` |
| `INVITADOS_MAILBOX_URL` / `RESEND_BASE_URL` | `http://127.0.0.1:55181` |
| `RESEND_API_KEY` / `EMAIL_FROM` | `re_prueba_local_sin_envios` / `Pruebas <pruebas@example.test>` |
| `ASTRO_DEV_BACKGROUND` | `0` |

Iniciar `node e2e/fixtures/correo-invitados.mjs` y `npm run dev -- --port 4361 --ignore-lock` con ese entorno. Cuando respondan, ejecutar `npx playwright test e2e/invitados.spec.ts e2e/invitados-flujo.spec.ts --workers=1 --reporter=line`. El buzón conserva mensajes únicamente en memoria y no envía correo real. Las trazas del recorrido con secretos están desactivadas. Detener estos procesos y el stack de prueba al terminar.

## Ajuste aprobado y verificado el 22 de octubre de 2026

La propuesta fue aprobada por Diego tras contrastar el contexto del equipo anterior. El Invitado consulta identificación/descripción de organizaciones, objetivos y avance de planes, sin nombres/fechas/estados de acciones. La matriz del requisito y del servidor se actualizaron; 0049 redefine la consulta y añade un resumen agregado con validación de sesión. El cálculo del avance no cambia y el personal mantiene el detalle operativo. La base local habitual está actualizada a 0049; no se modificó Cloud.

La interfaz utiliza un layout de consulta con logo, paleta y tipografía de la home, menú reducido, selector de país, resumen con cuatro organizaciones y directorio paginado, buscador de las tarjetas visibles, estados legibles, barras de avance y migas de navegación. El menú y la portada de administración incluyen Invitados. La aprobación distingue revisión, envío, vigencia y revocación.

Verificaciones de esta revisión: 758 unitarias aprobadas en 82 archivos; 151 focalizadas aprobadas al verificar permisos de personal/invitado; Astro check sin errores ni warnings y 8 hints preexistentes; build SSR/Vercel completo; pgTAP de Invitados, 43 aprobadas. La revisión automatizada real de escritorio y Pixel 7 comprobó resumen, navegación a planes, búsqueda y ausencia de enlaces operativos, sin desborde horizontal ni errores JS; se inspeccionaron capturas. Los fixtures visuales se retiraron al terminar. Se actualizó el spec del flujo completo; los 16 casos de correo de la revisión anterior no se reejecutaron en esta pasada. El correo real sigue pendiente de configurar.
