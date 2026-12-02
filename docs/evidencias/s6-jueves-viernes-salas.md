# S6-T02 y S6-T09 — pendientes del jueves y preparación del viernes

Fecha de ejecución: 30 de octubre de 2026, zona America/Santiago. Responsable: Bastián Salas (P2). Se ejecutan ahora los bloques planificados para el jueves 29 y viernes 30; no se atribuye ejecución a una fecha anterior.

## Candidata y preservación

Rama local `codex/fase-6-jueves-viernes`, basada en `origin/integracion/fase-6` `c98bba8`. Worktree: `test-results/s6-candidata` de la copia principal. Se copiaron los seis archivos pendientes del miércoles desde el worktree anterior, que permanece sin cambios adicionales en `codex/fase-6-miercoles`. La copia principal conserva `supabase/config.toml` modificado y `.claude/` sin seguimiento. No se efectuaron commit, push, merge, despliegue ni comunicación externa.

La actualización remota inicial encontró P1 `d3106b6` y P3 `ee4c79b`; una segunda actualización encontró P1 `72017e9`, revisado también. Integración sigue en `c98bba8`; `main`, producción Vercel READY y el alias público permanecen en `a555e8b`. Supabase Cloud se consultó ACTIVE_HEALTHY y con migraciones hasta 0058. La única consulta SQL Cloud de esta jornada verificó la existencia de `storage.allow_any_operation(text[])`: está disponible. No se ejecutó DDL/DML Cloud.

## Hallazgo reproducido y corrección

La firma de evidencias desde la aplicación pasaba por `preparar_acceso_evidencia()` y se auditaba. Sin embargo, un Coordinador con JWT ordinario podía solicitar una firma directamente a Storage: la petición aprobaba y el contador de auditoría permanecía en uno. La regresión `e2e-auditoria-directa.log` conserva el fallo: se esperaban dos registros al aceptar una segunda firma y solo existía uno. No se probó explotación en Cloud.

Se añade **0059_descarga_privada_auditada.sql**, sin modificar migraciones publicadas. Una política SELECT restrictiva conserva metadatos, subida y limpieza de los buckets `evidencias`/`legal`, y rechaza firma simple/múltiple, descarga autenticada, render y S3 fuera de la frontera auditada. Las operaciones desconocidas o sin contexto se deniegan. Las políticas territoriales existentes siguen aplicándose.

La nueva Edge Function `firmar-documento` valida el JWT con Auth y ejecuta el RPC correspondiente **con ese mismo JWT**, comprobando el perfil vigente y registrando el acceso. Solo después usa la clave de servicio dentro de Edge para firmar una ruta obtenida del RPC. No acepta bucket, ruta ni duración del cliente. La clave no se incorpora a Astro, al navegador ni a nuevas variables de aplicación. Evidencias conserva TTL de 300 s; documentos legales conserva TTL de 60 s y descarga como adjunto.

`src/lib/storage-privado.ts` conecta las descargas de Evidencias y la Action legal con esa función. La intervención sobre `src/actions/legal.ts`, previamente P1, queda identificada por RF77/RF97. Se actualiza el catálogo documental a 0059 y los dos ensayos históricos de Storage indican explícitamente cuándo evalúan metadatos.

## Entorno y resultados

Stack exclusivo `FGE_GATE5_20261026`, API 55521, PostgreSQL 55522. Se reanudó sin reset; comenzó con 58 migraciones y terminó con 59. La política se iteró mediante SQL local y después se registró con `supabase migration up --local`, usando el archivo definitivo. Los stacks de trabajo y Valdés e Hijas no se reiniciaron ni modificaron.

| Comprobación | Resultado |
| --- | --- |
| pgTAP focal anterior al arreglo | 18 archivos, 278 aserciones aprobadas. No acreditaban el acceso directo omitido. |
| pgTAP completo tras el arreglo | **43 archivos, 568 aserciones aprobadas**. |
| Detección de retirar la corrección | **8 aserciones fallan** al retirar la política dentro de una transacción; rollback conserva el arreglo. |
| pgTAP 43 tras registrar 0059 | **13 aserciones aprobadas**. Se solapa con el total de 568; no se suma. |
| Vitest final | **102 archivos, 1.001 pruebas aprobadas**. |
| Playwright final | **16 casos aprobados**, Chromium escritorio y Pixel 7, un worker, cero reintentos, cero omitidos. |
| Tipos y build | **446 archivos, 0 errores, 0 advertencias y 15 hints; build aprobado** con configuración Astro original. |
| Limpieza | **Cero cuentas, Planes, Organizaciones legales, documentos legales y evidencias activos** de los fixtures comprobados. |

Los 16 E2E comprueban login/logout y cookies retiradas; rechazo administrativo; desactivación con JWT aún válido; carga real y apertura de archivo desde la interfaz; cobertura vigente/revocada sobre el mismo JWT; UPDATE denegado con cero filas y dato conservado; identificadores inexistentes y ruta territorial manipulada; rechazo anónimo e Invitado; imposibilidad de insertar auditoría; descarga legal a través de su Action; rechazo de las firmas/descargas directas. Se contrasta contenido binario y TTL y se comprueba que listar no registra acceso. Los casos históricos de cortes de subida no se repitieron: son ajenos al cambio.

Las pruebas nuevas no usan service_role para preparar datos ni demostrar permisos. La limpieza ordinaria comprueba filas. La política legal impide archivar sus documentos por API; para esos fixtures se usa exclusivamente el runner Docker local, con contenedor fijo, UUID propios, tablas permitidas y conteos dentro de transacción. Ese privilegio no participa en las pruebas de acceso. Los objetos confirmados y las referencias archivadas se conservan como antecedentes, sin borrado físico.

Los advisors locales muestran seis avisos de search_path mutable en funciones preexistentes: bloquear_modificacion_auditoria, controlar_edicion_historicas, registrar_auditoria, incrementar_version, incrementar_version_evidencia y actualizar_solicitud_privacidad. 0059 no crea ni altera esas funciones. Se registran para revisión; no se declara una auditoría global sin hallazgos.

## Incidencias conservadas

- Las dependencias de la copia principal estaban incompletas para esta candidata. Se reutilizaron las dependencias completas del worktree previo sin instalarlas ni actualizarlas. Vite necesitó acceso temporal a ese directorio y cachés separadas durante E2E; se restauró Astro al finalizar.
- El primer fixture de cobertura omitía `otorgada_por`; se corrigió y repitió. No fue un rechazo incorrecto de RLS.
- El dashboard integrado cambió el h1 a Inicio. La prueba histórica de autorización buscaba Hola/Panel de gestión; se adaptó al encabezado real y la corrida final aprobó.
- El caso legal inicial pulsó un botón SSR antes de hidratar y agotó la espera. Se hizo explícita la espera de hidratación. Las siguientes ejecuciones descargaron, pero la limpieza por API fue rechazada; se adaptó únicamente la limpieza local y se archivaron cinco fixtures de esos intentos, contando cinco documentos, cinco expedientes y cinco Organizaciones. La consulta final encontró cero activos.
- La primera regresión unitaria posterior a 0059 detectó su ausencia en el inventario documental: 1 fallo y 1.000 aprobadas. Se corrigió el catálogo y la repetición completa aprobó 1.001.

Los logs de todos los intentos se conservan en `test-results/s6-jueves-viernes/` de la copia principal, ignorados por Git. Los archivos de entorno y los logs de arranque no se publican ni se imprimen. Los resultados parciales y repetidos no se suman como casos diferentes.

## Revisión y cierre del viernes

La revisión de P1 está en `revision-fase-6-pareja-1-salas.md`: 132 pruebas focales y check aprobados; incorpora la actualización 72017e9 y retira observaciones que ya fueron corregidas. Permanecen las precisiones sobre RNF15 y la atribución causal del p95 Cloud. No se emite aprobación en GitHub.

La candidata P2 y el borrador de PR quedan preparados para P3. P3 ee4c79b no se integró ni se presenta como validado por estas pruebas; sus escenarios se contrastaron documentalmente para no duplicar expiración real de URLs, revocación de consentimiento y sesiones de Invitado. Los contactos para Diego y José quedan redactados localmente.

S6-T09 queda verificado localmente para revisión independiente. La publicación nueva de S6-T02 y la apertura del PR siguen pendientes de autorización para commit/push. No se declara GO global, cierre H6-CIERRE, traspaso institucional, restauración Cloud, rendimiento Cloud ni instalación PWA. Permanecen las responsabilidades y pendientes del resto del equipo.

## Secuencia de publicación propuesta — no ejecutada

1. Revisión independiente P3 de la candidata y numeración de 0059, verificando nuevamente las ramas.
2. Con autorización, desplegar primero `firmar-documento` y verificar su configuración y rechazo anónimo.
3. Publicar la aplicación que usa Edge y comprobar descargas auditadas.
4. Aplicar 0059 en Cloud solamente cuando esos consumidores estén activos; aplicar la restricción antes rompería la descarga de la aplicación anterior.
5. Repetir el humo Cloud autorizado y registrar commit, despliegue y migración reales. No reutilizar el lote histórico 0050–0058 ni atribuir este ensayo local a Cloud.

Referencia de plataforma: las operaciones de Storage pueden distinguirse mediante [sus helpers oficiales](https://supabase.com/docs/guides/storage/schema/helper-functions). Las llamadas autenticadas a Edge deben conservar la identidad del usuario según [la documentación oficial de autenticación](https://supabase.com/docs/guides/functions/auth).
## Estado final del entorno

Se detuvo únicamente FGE_GATE5_20261026, conservando sus volúmenes. Se retiró el .env activo a test-results/s6-jueves-viernes/entorno-local.env de la copia principal y se restauraron el project_id y los puertos originales del worktree, conservando solamente la nueva sección functions.firmar-documento como cambio de producto. Astro quedó idéntico a la integración. Los worktrees no se eliminaron; sus node_modules están enlazados y no deben borrarse recursivamente.

Las firmas emitidas antes de la corrección no se invalidan retroactivamente; esta política impide nuevas firmas y descargas directas. No se enumeraron ni investigaron posibles tokens históricos de producción.

Para repetir, primero se debe preparar exclusivamente el project_id FGE_GATE5_20261026 con puertos 555xx y el entorno privado local conservado, verificar la API 55521, reanudar sin reset y servir firmar-documento con supabase functions serve. La prueba nueva rechaza otros destinos; admite también el stack descartable 55321 de GitHub Actions mediante el control explícito de CI descrito a continuación. Se ejecutaron Playwright con E2E_AUTH=1, PLAYWRIGHT_PORT=4357, TZ=America/Santiago, un worker, cero reintentos y trazas deshabilitadas; archivos auth-admin, sesion-desactivada, evidencia-carga y seguridad-rpc-storage, excluyendo solamente el caso histórico de corte de carga. Los ensayos SQL terminan antes de comenzar los ensayos de navegador en una repetición ordinaria.
## Revisión previa al push autorizado

El usuario autorizó posteriormente commit, push y apertura del PR. La verificación de compatibilidad encontró que el runner descartable de GitHub Actions usa API 55321 y el proyecto Proyecto_Fundacion_01. La prueba nueva reconoce exclusivamente CI=true junto con GITHUB_ACTIONS=true para ese destino; en ejecución local exige E2E_S6_SEGURIDAD=1 y mantiene API 55521/FGE_GATE5_20261026. La limpieza usa solamente el contenedor correspondiente a esos destinos cerrados. Se repiten los cuatro casos afectados con ese selector explícito; la corrida se conserva en e2e-prepush.log. No se cambia la aplicación ni la migración con este ajuste. La batería completa de CI del commit publicado queda pendiente y se informa separadamente.