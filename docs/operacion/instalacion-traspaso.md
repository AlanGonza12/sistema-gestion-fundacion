# Instalación y traspaso

## Preparación de entrega al 6 de noviembre de 2026

El [paquete de entrega a Fundación/TDT](../entrega-aws/README.md) identifica los entregables, responsables y pendientes vigentes. Código de referencia publicado `d3e9171dd5ae1f147537b5edb2769097081009d3`, [PR 33](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/33), con [CI y despliegue aprobados](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42272027915). Gate 6 quedó cerrado con las decisiones del [expediente](../evidencias/gate-6.md).

El referente técnico de Fundación/TDT confirmó que Fundación/TDT define los servicios AWS, ejecuta las adaptaciones, la migración y el despliegue definitivo. El equipo entrega código/documentos, explica el sistema y atiende consultas puntuales. El receptor formal y la fecha se confirmarán para la revisión técnica y acta.

El restaurador corregido quedó publicado en el cierre. La copia Cloud del 3 de noviembre se recuperó en 49 min 20 s. Los respaldos del 4, 5 y 6 de noviembre aprobaron según la consulta del 6 de noviembre. Las referencias y el alcance de esa evidencia están en el índice de entrega. La clave fue repuesta y custodiada por Bastián para la copia del 3 de noviembre; la custodia institucional debe acordarse.

La instalación de referencia siguiente utiliza Supabase/Vercel. Para AWS, TDT debe adaptar los puntos del [mapa de servicios](../entrega-aws/servicios-y-migracion.md) y completar su procedimiento de operación. El [paquete de estructura y datos iniciales para TDT](../../entrega/base-inicial/README.md) está generado y ensayado en referencia PostgreSQL/Supabase. Fundación/TDT define su adaptación e instalación AWS y el administrador institucional.

## Antecedentes fechados de la candidata y sus ensayos

Actualización: 3 de noviembre de 2026. Responsable de consolidación: Salas. Candidata publicada `0490a869fa145f007fa2d2080d7dc97c0a025747`; CI aprobado y Vercel READY, historial Cloud hasta 0059. Instalación Android y reapertura sin datos privados tras logout reportadas por Bastián: [ensayo móvil](../evidencias/android-fase-6-2026-11-03.md). Las secciones fechadas siguientes son antecedentes históricos; no constituyen el estado actual. La guía no declara recepción ni Gate 6 aprobado.

## Estado operativo y pendientes al 3 de noviembre

Resultado posterior al diagnóstico listado abajo: Bastián actualizó token/clave y descifró una nueva copia del run 41573723999. Su recuperación funcional aislada aprobó en 49 min 20 s; se corrigió el restaurador para conservar los permisos del volcado frente a defaults adicionales del destino. Véase [resultado y límites](../evidencias/respaldo-cloud-fase-6-2026-11-03.md). Ese cambio está local pendiente de revisión/publicación; los puntos siguientes sobre token/clave/recuperación corresponden al diagnóstico previo, no al resultado final.

- La [publicación F6](../evidencias/publicacion-fase-6-2026-11-02.md) identifica commit, CI y despliegue. `firmar-documento` está publicado y la política 0059 ya figura en Cloud. En otro destino, revisar compatibilidad y publicar Edge antes de activar consumidores y restricción. No reaplicar una migración existente.
- El historial especial de 0052/0053 excluye datos demo; conservarlo. Los comandos generales de migración siguientes requieren revisión de pendientes y SQL efectivo, no autorizan replay del lote histórico sobre Cloud.
- Respaldo diario: ejecuciones aprobadas del 28 de octubre al 1 de noviembre. La del 2 de noviembre falla con `Invalid access token` al vincular Supabase. Se debe actualizar `SUPABASE_ACCESS_TOKEN` directamente en GitHub y repetir el respaldo, sin divulgar su valor. No se afirma que ya esté corregido.
- La clave `BACKUP_ENCRYPTION_KEY` debe estar custodiada fuera de GitHub para descifrar copias. Su ubicación aún no está confirmada. Una clave nueva no recupera las copias anteriores. No se rota ni sustituye como parte de esta actualización documental.
- La recuperación funcional de copia Cloud aislada y su RTO completo siguen pendientes; el ensayo local histórico no los sustituye. Véase [respaldos y recuperación](respaldos-recuperacion.md).
- El receptor FGE/TDT, titularidad, accesos y aceptación formal siguen pendientes de confirmación; no se inventan cuentas ni recepción. La migración AWS se coordina con FGE/TDT después, conforme al alcance acordado.

## Entornos

| Entorno | Destino y finalidad |
| --- | --- |
| Desarrollo | Supabase en Docker, proyecto `Proyecto_Fundacion_01`, API local 55321 y Astro 4321. Datos y contraseñas de desarrollo. |
| CI | Bases nuevas en runners de GitHub; migraciones, seed, pgTAP y Playwright. No utiliza los datos de Cloud. |
| Cloud de demostración | Vercel `proyecto-fundacion-01`, Supabase `ncairbgkkyjtsuiknors` en `sa-east-1`; cuenta compartida del equipo. |
| Entrega institucional | Se conserva como destino pendiente de aceptación y titularidad del receptor designado por FGE/TDT. No se confunde con una cuenta personal o de demo. |

La URL de demostración es https://proyecto-fundacion-01.vercel.app. No requiere una cuenta de Vercel para abrir el login; el acceso a gestión requiere una cuenta de la aplicación. Las URL de preview pueden exigir autenticación de Vercel.

## Instalación local

Requisitos: Git, Docker Desktop en ejecución, Node.js 24 y npm. El CI fija Node.js 24.15.0; las dependencias se instalan con el lockfile. Cada comando se ejecuta desde la raíz del repositorio.

```bash
npm ci
```

Se copia `.env.example` a `.env` y se completan las credenciales del Supabase **local**. No se copian claves ni contraseñas al repositorio.

La URL debe ser la raíz del proyecto/stack, sin `/rest/v1/`: cada cliente agrega sus rutas. URL y claves pertenecen al mismo destino. La plantilla mantiene claves vacías; una clave secreta publicada se elimina en el panel del proyecto afectado y se sustituye en los consumidores autorizados. Retirar su texto del repositorio no la invalida ni borra el historial. El incidente del commit `2c44b87` corresponde a otro proyecto y no justifica eliminar claves del Cloud FGE.

```bash
npm run db:start
```

```bash
npm run seed:auth
```

```bash
npm run dev
```

`seed:auth` usa `.env` y escribe países/perfiles/cuentas de desarrollo; nunca se ejecuta contra Cloud. `seed:volumen` pertenece a las mediciones locales. `db:reset` borra y reconstruye el entorno local, y el script ya reinicia los servicios; se reserva para datos locales descartables. Ningún procedimiento de entrega usa reset remoto.

## Configuración de Cloud

| Variable | Destino y alcance |
| --- | --- |
| `PUBLIC_SUPABASE_URL` | Vercel Production y preview de integración: URL HTTPS del proyecto Cloud. |
| `PUBLIC_SUPABASE_ANON_KEY` | Vercel Production y preview de integración: clave pública del mismo proyecto. El nombre de la aplicación conserva compatibilidad con la clave anon usada en el despliegue inicial. |
| `PUBLIC_SITE_URL` | URL HTTPS estable del entorno correspondiente. El preview usa su alias de rama, sin reemplazar el origen de producción. |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo scripts autorizados y Edge Functions. Nunca se necesita para saltar RLS desde Astro. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Correo de Invitados, con ensayo histórico limitado al destinatario autorizado de Resend; no acredita envío general ni reemplaza SMTP/Auth de recuperación. |

La integración de Marketplace también creó variables `NEXT_PUBLIC_*`, credenciales de PostgreSQL y claves privilegiadas. No se utilizan como sustituto de los nombres `PUBLIC_*` de Astro. Se revisó su presencia sin leer sus valores; la retirada de variables innecesarias y la inspección del build/respuestas siguen pendientes del ensayo de seguridad. No se publican valores en esta guía.

## Publicación de cambios

El encargado verifica rama, commit y proyecto antes de cada operación. En la copia vinculada se comprueba que `supabase/.temp/project-ref` corresponda a `ncairbgkkyjtsuiknors`. La CLI se autentica interactivamente; no se comparte su token en documentación ni en el chat.

```bash
npx supabase@2.121.0 link --project-ref ncairbgkkyjtsuiknors
```

```bash
npx supabase@2.121.0 db push --dry-run
```

Tras revisar las migraciones pendientes y el respaldo correspondiente:

```bash
npx supabase@2.121.0 db push
```

```bash
npx supabase@2.121.0 functions deploy auth-login --project-ref ncairbgkkyjtsuiknors
```

Las migraciones publicadas no se editan. Una migración nueva requiere revisar su número en todas las ramas y las pruebas de su titular. No se aplica el seed de desarrollo a Cloud. `auth-login` conserva `verify_jwt=false` porque recibe credenciales antes de que exista una sesión; comprueba internamente el acceso y el perfil activo.

### Retirada pública vigente en la candidata — migración 0060

La instalación local nueva aplica el historial hasta `0060_retirar_publicaciones_anonimas.sql`. La portada ya no contiene «Nuestro trabajo por país» ni «Experiencias compartidas». `/api/publico/cifras`, `/api/publico/multimedia` y `/api/publico/multimedia/[id]/firma` responden HTTP 410 para todos los métodos, sin consultas ni firmas. El handler actual de `publicar-multimedia` también responde 410 sin variables privilegiadas ni acceso a SQL/Storage. La consulta de Programas y Líneas **institucionales** en `/api/publico/institucional` permanece; no es catálogo comercial.

Para actualizar un destino existente, el responsable debe preparar una ventana y respaldo, revisar historial y SQL pendiente y coordinar **aplicación, Edge y base**. Se sustituye `publicar-multimedia` por su handler 410; en una base que ya tenga 0059 se añade únicamente 0060 mediante el procedimiento revisado. Si la base está en una versión anterior, se revisan también sus pendientes, incluida la firma privada auditada de 0059, sin repetir migraciones registradas. No eliminar la función sin otro cierre, no restaurar su handler histórico ni reaplicar 0046/0047 o los fixtures 0052/0053. Un despliegue de Astro por sí solo no cierra las invocaciones directas a Supabase. Los cambios Cloud requieren autorización del titular.

0060 revoca las consultas de cifras/multimedia a `PUBLIC` y `anon` y reafirma la denegación de la RPC de firma pública a `PUBLIC`, `anon` y `authenticated`. Conserva datos, consentimientos, consultas autenticadas existentes y catálogo institucional. `firmar-documento` sigue autorizando y auditando accesos privados; no necesita adaptarse para esta retirada. Verificar en el destino: cuatro rutas retiradas con 410, RPC anónimas denegadas, catálogo institucional accesible, consulta limitada de Invitados, login/recuperación y descarga privada autorizada con registro de auditoría. Una firma pública anterior puede servir hasta su vencimiento.

**Coordinación antes de integrar en `main`.** El workflow existente `verificacion.yml` despliega Astro en Vercel después de los checks de un push a `main`; no aplica migraciones SQL ni publica Edge Functions. Por tanto, el responsable debe coordinar el reemplazo de `publicar-multimedia` por su versión 410, la aplicación revisada de 0060 y la publicación web, con respaldo y autorización del titular. Abrir una PR no ejecuta ese procedimiento ni acredita su realización. El inicializador institucional limpio E04 y la adaptación AWS siguen sus pendientes y responsables propios.

El catálogo comercial se consulta en `/cotizacion`, el carrito en `/cotizacion/carrito` y el formulario en `/cotizacion/solicitud`. El personal autorizado atiende las solicitudes en `/app/cotizaciones`. Configurar `COTIZACIONES_DESTINATARIOS` como mapa JSON de códigos de país a correos, junto con `RESEND_API_KEY` y `EMAIL_FROM`, para enviar los avisos. Comprobar catálogo, cantidades, registro en bandeja y correo en el entorno destino con datos ficticios. La instalación institucional prepara los catálogos base de E04; los productos se cargan después de sus Organizaciones.

### Antecedente de publicaciones dinámicas — 21 de octubre, sustituido por 0060

La rama de pareja incorpora las migraciones 0046/0047 y la función `publicar-multimedia`, probadas en un stack local limpio. El 21 de octubre, tras autorización explícita, ambas migraciones se aplicaron en `ncairbgkkyjtsuiknors` y la función quedó ACTIVE, versión 1. Se comprobó una firma real de 300 segundos, descarga HTTP 200 y rechazos anónimos, sin modificar los registros de negocio existentes. La evidencia está en [s5-t09-publicaciones.md](../evidencias/s5-t09-publicaciones.md).

En esa versión, `verify_jwt=false` permitía solicitar multimedia pública y el RPC restringido autorizaba cada firma de 300 segundos. Este contrato se conserva como antecedente del ensayo y queda sustituido por el handler HTTP 410 y los privilegios de 0060. No seguir el procedimiento histórico para reactivar publicaciones. Las variables privilegiadas de Edge nunca se copian a Astro.

### Integración ensayada el 22 de octubre

Tras autorización explícita se aplicaron 0048/0049 en Cloud, para acceso y consulta limitada de Invitados. El historial queda en 49 migraciones. La 0050 del PR #22 pertenece a revisión local y no forma parte de este despliegue.

Se creó un preview de `integracion/fase-5` en el commit `61489e3`, con las tres variables públicas limitadas a esa rama y la protección general de Vercel conservada. En ese destino se comprobaron login, cookie httpOnly/Secure, RLS territorial, cobertura vigente/vencida, subida por formulario, firma/descarga, retirada de publicación/consentimiento y consulta/revocación de Invitado. El envío de correo se sustituyó únicamente como fixture de preparación: no se declara operativo sin su ensayo real. La evidencia está en [s5-t09-integracion-cloud.md](../evidencias/s5-t09-integracion-cloud.md) y [rnf15-cloud.md](../evidencias/rnf15-cloud.md).

Este ensayo no modifica `main` ni actualiza la URL estable de producción. Para repetirlo se verifican commit/destino y se usa `scripts/verificar-cloud.mjs`, con autorización sobre los fixtures persistentes. Requiere `FGE_CLOUD_CONFIRM` con la referencia exacta, claves pública/privilegiada únicamente en el proceso, URL verificada del preview y su acceso temporal si está protegido. `FGE_CLOUD_LOGIN_SAMPLES` vale 100 por defecto; reducirlo no equivale a las 100 muestras exigidas. El script tarda al menos 21 minutos en la sección de login porque conserva el límite de intentos.

`FGE_CLOUD_RESUME_RUN` permite recuperar exclusivamente un ensayo propio con su manifiesto local; reactiva esas cuentas ficticias y restaura sus filas antes de repetir el recorrido. No se utiliza para datos operativos. Los identificadores privados quedan en `test-results/cloud/`, ignorados por Git. El bloque de retirada usa borrado lógico, revoca accesos/coberturas y desactiva las tres cuentas; se comprueba su resultado antes de cerrar la jornada. No se pegan claves, contraseñas ni enlaces secretos en consola, documentación o chat.

Los pushes a `main` ejecutan [.github/workflows/verificacion.yml](../../.github/workflows/verificacion.yml); Vercel se publica después de tipos/build/Vitest, pgTAP y Playwright. Estos últimos prueban un stack local en CI, no certifican la instancia Cloud. El cron de actividad de Supabase está separado y no garantiza disponibilidad del plan gratuito. Ver [integracion-continua.md](integracion-continua.md).

## Preparación y retirada de demostración

Al 20 de octubre, Cloud contiene dos Organizaciones, tres Planes y dos Evidencias. Los conteos no permiten afirmar su carácter ficticio ni decidir su eliminación. Debe acordarse un inventario que identifique registros, archivos y cuentas conservados o retirados, con referencias y ensayo documentado.

Se conservan los países base y los catálogos institucionales. La retirada ordinaria usa los formularios y el borrado lógico previsto; no se usa un reset para convertir la demo en entrega. Los archivos y los antecedentes auditados se tratan según su procedimiento de conservación. Pablo aporta el respaldo y la recuperación antes del ensayo destructivo aislado.

El 24 de octubre se aprobó el ensayo local de inscripción/edición, archivo/reactivación y alta de Plan mediante formularios; una consulta independiente confirmó cero registros `Zz E2E` activos al finalizar. Cloud mantiene 2 Organizaciones, 3 Planes, 9 Acciones, 2 Evidencias y 2 perfiles activos; no se retiraron sus datos previos sin clasificación acordada. El procedimiento de carga, inventario y registro de recepción se desarrolla en [s5-t01-cierre-documental.md](../evidencias/s5-t01-cierre-documental.md).

El respaldo diario propuesto en PR #22 todavía no está en `main`. Al revisar el
27 de octubre se comprobaron los nombres de los secretos `SUPABASE_DB_URL`,
`SUPABASE_ACCESS_TOKEN` y `BACKUP_ENCRYPTION_KEY`, sin leer sus valores. La
[ejecución manual 40222238126](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/40222238126)
del commit `a1e71c7` terminó correctamente y conserva la copia cifrada como
artefacto con retención configurada. Esta evidencia sustituye el diagnóstico
anterior de secretos/destino ausentes; no acredita ejecución diaria automática,
consistencia global de una copia durante escrituras ni recuperación funcional
completa. Véase [respaldos-recuperacion.md](respaldos-recuperacion.md).

El 24 de octubre el equipo comprobó el correo de Invitado en producción: llegó
a spam y el enlace permitió iniciar la consulta. El remitente de prueba de
Resend sigue limitado al destinatario autorizado de la cuenta; sin dominio
verificado no se certifica entrega general. Este ensayo no demuestra el
restablecimiento de contraseña de Supabase Auth.

El cierre actualizó Cloud hasta 0058 mediante lote operativo autorizado y
ensayado, sin editar las migraciones publicadas. Se aplicó el esquema/RPC
de 0052 excluyendo su bloque demo y se registró 0053 como carga deliberadamente
omitida. El historial conserva el SQL efectivo: no se afirma aplicación literal
de esos fixtures. Véase [Gate 5](../evidencias/gate-5.md) y su manifiesto. Se
comprobaron cero productos nuevos y los recuentos previos de Organizaciones y
Planes. No ejecutar un `db push` general sobre una base 0049 sin resolver
primero esta excepción; no cargar `seed.sql` en Cloud.

## Lista pendiente de validación y traspaso

- Site URL y la redirección exacta `https://proyecto-fundacion-01.vercel.app/restablecer-password/nueva` quedaron corregidas y verificadas el 27 de octubre. `PUBLIC_SITE_URL` de producción ya coincidía. Falta publicar/desplegar el arreglo del intercambio PKCE y repetir correo → cambio → login en Cloud; véase [evidencia RF02](../evidencias/rf02-recuperacion-password.md).
- Completar logout, cambio de país y todos los módulos/roles aún no integrados. Login, cookie httpOnly/Secure, escritura territorial/cobertura y subida/descarga de Evidencias ya cuentan con ensayo Cloud de integración; no acredita recuperación ni bucket legal.
- Revisar variables privilegiadas, artefactos estáticos y respuestas al navegador con evidencia reproducible.
- Registrar límites/plan, disponibilidad multipaís y recuperación, sin presentar el cron como garantía contractual.
- Identificar receptor FGE/TDT, titularidad de Vercel/Supabase, facturación, recuperación y segundo factor de esas cuentas; comprobar accesos reales.
- Traspasar el único Administrador de la aplicación al correo oficial manteniendo el historial. El correo de demo pertenece al equipo; no constituye el traspaso institucional.
- Incorporar el ensayo de respaldos de Pablo, la guía de seguridad de Diego y el esquema de Alan.

La contraseña del administrador la establece el titular directamente. No se eliminan/recrean cuentas como procedimiento ordinario de recuperación: el ensayo debe acreditar el restablecimiento de acceso. La recreación excepcional de la cuenta de demo del 19 de octubre no reemplaza esa comprobación.
