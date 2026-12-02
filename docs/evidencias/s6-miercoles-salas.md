# S6-T02 y S6-T09: comprobación del miércoles

Fecha: 28 de octubre de 2026, zona de Chile. Responsable: Bastián Salas,
Pareja 2. Estado: comprobaciones previstas para el miércoles realizadas;
S6-T09 continúa el jueves con los casos pendientes de RPC y Storage.

## Candidata y evidencia reutilizada

La rama local de trabajo es `codex/fase-6-miercoles`, basada en `f0e5a6b`.
El código de aplicación de esa base coincide con la publicación de `main`
`a555e8b2b7ff68e7326fc1bd6cee7faaaa845138`; el commit posterior solo añadió
documentación. Las modificaciones de esta revisión son evidencia y pruebas,
sin cambios de aplicación ni migraciones.

Se volvió a consultar Vercel: despliegue `dpl_8yLL2KWGpKNdxqkA8aV7VDX49Cfv`,
estado `READY`, producción, región `gru1`, commit `a555e8b`, alias
<https://proyecto-fundacion-01.vercel.app>. Supabase
`ncairbgkkyjtsuiknors` respondió `ACTIVE_HEALTHY`, región `sa-east-1`.

Se reutilizan el [CI de producción aprobado](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/40613375526),
el humo público y la confirmación manual de Bastián Salas del 27 de octubre:
correo nuevo → Nueva contraseña → cambio confirmado → login. Corresponden
a la misma versión que sigue desplegada. No se afirma una nueva ejecución
manual en Cloud, ni se solicitaron contraseñas o enlaces.

## Primera ejecución programada del respaldo

La ejecución [40661827128](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/40661827128)
terminó aprobada, evento `schedule`, commit `a555e8b`. GitHub registra su
creación el 28 de octubre a las 09:07:43 UTC. El cron configurado es 03:00 UTC;
no se presenta la hora observada como puntualidad del scheduler ni se atribuye
una causa a la diferencia.

El artefacto cifrado `supabase-backup-40661827128`, ID `12804697170`, ocupa
1.353.648 bytes y se comprobó no caducado. Solo se consultaron metadatos:
no se descargó ni descifró y esta revisión no inició otra exportación Cloud.
La primera ejecución programada ya tiene evidencia. No acredita continuidad
durante varios días, consistencia global ni recuperación funcional/RTO; esas
verificaciones corresponden a Pablo en S6-T08.

## Entorno de las pruebas repetidas

Supabase local exclusivo `FGE_GATE5_20261026`, API `127.0.0.1:55521`, base
55522, reanudado con 58 migraciones hasta 0058. No se ejecutó reset ni se
modificaron Cloud, el stack de trabajo `Proyecto_Fundacion_01` o el proyecto
Valdés e Hijas. Las cuentas semilla se alinearon únicamente en el stack aislado.
Los ensayos SQL se ejecutaron antes de E2E para que sus transacciones no
interfirieran con los fixtures de navegador.

| Comprobación | Resultado |
|---|---|
| Vitest, Auth y contexto de países | 52 pruebas, 7 archivos, aprobados. |
| pgTAP, archivos 01, 03, 09, 10, 14 y 33 | 88 comprobaciones, 6 archivos, aprobados; roles SQL reales y rollback. |
| Playwright, permisos, aislamiento y Auth/administración | 34 casos aprobados, escritorio/móvil, sin reintentos. |
| Playwright focal, Auth/administración y sesión desactivada | 10 casos aprobados, escritorio/móvil, sin reintentos. Ocho repiten el archivo reforzado; dos corresponden a la nueva regresión. No se suman como 44 casos diferentes. |
| Astro check | 433 archivos, 0 errores y 0 advertencias; 19 sugerencias informativas. |

Vitest no pudo iniciar en el primer intento por un `EPERM` al renombrar su
caché temporal dentro del sandbox: no llegó a ejecutar casos. Con el permiso
de ejecución del entorno local se repitió y aprobaron las 52 pruebas.

## Fronteras comprobadas

- El anónimo no consulta ni modifica Acciones; las peticiones se hacen
  directamente a PostgREST, además del rechazo de rutas de gestión.
- El Invitado técnico no modifica Acciones ni accede a administración.
- El Coordinador chileno lee Argentina, pero no modifica su Acción ni puede
  insertar bajo un Plan argentino declarando Chile o mover allí su Acción.
  Se comprueba también el control positivo: puede editar su propia Acción.
- Los UPDATE denegados se comprueban por cero filas y conservación del dato;
  no se confunde ausencia de error HTTP con una escritura autorizada.
- Logout retira las cookies de sesión y bloquea el acceso directo posterior
  tanto a `/app` como a `/admin`.
- La nueva prueba `sesion-desactivada.spec.ts` crea un Coordinador ficticio y
  un Plan propio con autorización ordinaria. El Administrador desactiva el
  perfil, se comprueba que Auth todavía reconoce su JWT, y aun así la siguiente
  petición web vuelve a login y RLS devuelve cero filas al leer/modificar el Plan.
  El Administrador comprueba que el nombre no cambió. No utiliza `service_role`.

La regresión nueva desactiva trazas, capturas y vídeo. Sus fixtures se retiran
mediante borrado lógico del Plan y desactivación de la cuenta, comprobando una
fila afectada en cada operación. La consulta posterior encontró **cero cuentas
y cero Planes activos** de ese ensayo. El seed local conserva sus cuentas.

Se amplió `e2e/auth-admin.spec.ts`, previamente de Pareja 3, únicamente con
la comprobación posterior a logout de cookies retiradas y rechazo de `/app`.
Se identifica ese cambio para coordinar su revisión, sin modificar el flujo
administrativo ni duplicar la implementación de sesiones.

## Hallazgo no bloqueante de esta revisión de seguridad

Durante Auth aparece en logs `Falta contexto territorial` al entrar a `/app`
con la cuenta técnica de Invitado. El middleware reserva el contexto del
selector a Administrador/Coordinador y esa página exige un país para cargar
sus métricas. La excepción se captura y prepara el aviso de carga del dashboard.
La prueba histórica de Auth solo comprueba rol/navegación y no detecta ese aviso.

No se observó una concesión de escritura o acceso administrativo; ambos se
rechazaron. Tampoco se equipara esta cuenta semilla al Invitado público por
solicitud, cuya sesión opaca y ruta `/invitado` son distintas, según
`docs/seguridad-accesos.md`. El hallazgo se conserva para el recorrido de
gestión S6-T04 de Zamora y la revisión de interfaz S6-T11 de José. No se cambia
el contrato de Invitados dentro de esta comprobación de permisos.

## Trabajo que continúa

El jueves se completan los casos pendientes de RPC, coberturas, Storage y
auditoría compartidos con Diego, reutilizando solo evidencia equivalente.
No se encontró hoy un fallo crítico que justifique una migración nueva.
El viernes se presentan cambios y resultados a Pareja 3 para revisión.
El acceso técnico comprobado no acredita traspaso institucional ni aprobación
automática del Gate o de H6-CIERRE. No se publicaron commits, ramas ni PR nuevos
en esta revisión; los cambios quedan locales.

Los logs se conservan bajo `test-results/s6-miercoles/` (ignorado):
`unitarias-auth.log`, `pgtap-criticos.log`, `e2e-criticos.log`, `e2e-sesion.log`
y `check.log`. La planificación del resto de integrantes no se reasigna.
