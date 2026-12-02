# Procedimiento de respaldo y recuperación (S5-T08)

## Estado de entrega al 6 de noviembre de 2026

El [paquete de entrega](../entrega-aws/README.md) registra las fuentes, accesos y pendientes institucionales. La corrección del restaurador está publicada desde `8261713` e incluida en main `d3e9171`. La recuperación de la copia Cloud del run 41573723999 se completó en un Supabase separado en 49 min 20 s, con once archivos íntegros y comprobaciones funcionales y de permisos. La [evidencia del 3 de noviembre](../evidencias/respaldo-cloud-fase-6-2026-11-03.md) delimita el ensayo.

La consulta del 6 de noviembre confirmó los respaldos diarios exitosos [41812335160](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41812335160), [42007381067](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42007381067) y [42200183835](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42200183835), del 4 al 6 de noviembre. El custodio repuso token/clave y abrió la nueva copia del 3 de noviembre. Las copias anteriores conservan su requisito de clave original.

Fundación/TDT definirá respaldo, retención, custodia, RPO y RTO del destino AWS y ensayará su recuperación. El respaldo de la demo contiene datos e identidades del origen y se trata por su procedimiento protegido. La base inicial institucional se prepara con estructura y catálogos mínimos según [su guía](../entrega-aws/base-inicial-y-validacion.md).

### Referencia del esquema

El esquema y sus permisos están verificados localmente hasta `0060_retirar_publicaciones_anonimas.sql`. Se conservan las correcciones del restaurador. El ensayo de recuperación de copias corresponde a la evidencia del 3 de noviembre citada arriba; no acredita una restauración de una copia que incluya 0060.

## Antecedentes y diagnósticos históricos

**Responsable:** Pablo (Pareja 1)
**Requerimientos:** S5-T08, RNF31 y RNF32
**Estado:** implementación, copia manual y ensayo funcional local disponibles; ejecución diaria, recuperación funcional desde una copia Cloud y RTO operativo pendientes. Ensayo local adicional: 27 de octubre de 2026, descrito abajo.

**Estado actualizado al finalizar el 3 de noviembre:** el token y la clave fueron actualizados por el custodio; el run 41573723999 aprobó y la copia Cloud se recuperó en un Supabase local separado en 49 min 20 s, con Auth, Plan, archivos, UI, permisos y pgTAP. El restaurador necesitó corregir defaults de privilegios del destino; el cambio está local, pendiente de revisión/publicación. Véase [ensayo completo y límites](../evidencias/respaldo-cloud-fase-6-2026-11-03.md). Los apartados anteriores que dicen pendiente conservan su fecha histórica y no sustituyen este resultado. Recepción institucional y garantías en otros entornos siguen sin acreditarse.

## Actualización de Fase 6 — 3 de noviembre de 2026

El workflow ya está en `main`. Las ejecuciones del 28 de octubre al 1 de noviembre aprobaron. La del 2 de noviembre, [41427530746](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41427530746), falla durante `supabase link`: el log indica `Invalid access token`. No se trata de una causa inferida por latencia. Actualizar `SUPABASE_ACCESS_TOKEN` directamente en GitHub y repetir la ejecución después de confirmar la configuración; nunca imprimir el token ni incorporarlo al informe.

Bastián indica que no tiene guardada la contraseña de cifrado. No se ha localizado custodia alternativa. Las copias anteriores siguen requiriendo su clave original. Para una nueva copia recuperable, el custodio debe crear y guardar una contraseña fuera de GitHub y configurar `BACKUP_ENCRYPTION_KEY` directamente en Secrets. No se ha realizado esa sustitución ni generado una copia nueva en esta revisión. Cambiar la clave no descifra los artefactos anteriores.

El motor Docker local no responde durante esta revisión; no se inició una restauración ni se modificó el Supabase operativo. Cuando estén disponibles Docker y una copia descifrable, ejecutar el ensayo funcional aislado, incluyendo Auth, Plan, objetos de Storage, funciones y permisos; registrar todo el tiempo de recuperación y su resultado. El objetivo sigue siendo cuatro horas como máximo, no acreditado todavía.

## Alcance implementado

`scripts/respaldo-supabase.mjs` genera volcados PostgreSQL, datos y migraciones de Auth/Storage, objetos de los buckets `evidencias`, `legal` y `programas`, y un manifiesto versión 2 con hashes SHA-256. El hash detecta cambios respecto del manifiesto; no es una firma de autenticidad. El CLI Supabase se invoca en versión `2.121.0`.

`scripts/restaurar-supabase.mjs` valida el manifiesto, ensaya la importación en un contenedor PostgreSQL sin red y copia los objetos a un directorio temporal separado, comprobando nuevamente sus hashes. Las importaciones SQL usan procesos separados con `ON_ERROR_STOP`; no forman una transacción global. Esto no levanta las APIs Supabase ni prueba login, consulta de Plan o descarga autorizada desde Storage. Al terminar se retiran los bytes temporales y, por defecto, el contenedor creado por el ensayo; el respaldo de entrada se conserva. `SUPABASE_RESTORE_KEEP_CONTAINER=1` conserva únicamente ese contenedor para inspección, no los bytes temporales.

La [evidencia Cloud del 25 de octubre](../evidencias/s5-t08-restauracion-cloud.md) identifica la ejecución manual `40222238126` y describe ensayos posteriores de Auth/Storage con sus limitaciones. La copia cifrada, sus hashes y la recuperación aislada no bastan para cerrar RNF31/RNF32: falta demostrar periodicidad, permisos positivos reales y RTO completo. Los 17 segundos registrados en esa evidencia corresponden solo a una fase del ensayo, no al tiempo de recuperación del sistema.

## Configuración del respaldo Cloud

El workflow [`.github/workflows/respaldo-diario.yml`](../../.github/workflows/respaldo-diario.yml) solicita estos valores en **GitHub → Settings → Secrets and variables → Actions**:

| Tipo | Nombre | Uso |
|---|---|---|
| Secret | `SUPABASE_DB_URL` | Conexión PostgreSQL con contraseña, solo en el runner |
| Secret | `SUPABASE_ACCESS_TOKEN` | Enlace del CLI y acceso a Storage |
| Secret | `BACKUP_ENCRYPTION_KEY` | Cifrado AES-256 del paquete antes de conservarlo |
| Variable | `SUPABASE_PROJECT_REF` | Proyecto Cloud al que se vincula el CLI |
| Variable | `BACKUP_RETENTION_DAYS` | Retención decidida por el equipo, de 1 a 400 días y dentro del límite del repositorio |

No guardar estos secretos en el repositorio ni en archivos versionados. El token debe tener permisos de lectura requeridos por `supabase link` y las conexiones PostgreSQL/Storage deben ser autorizadas. La contraseña de base se toma de `SUPABASE_DB_URL` para evitar una pregunta interactiva del CLI. Si una credencial se rota, actualizar el secret correspondiente.

El workflow se programa a las 03:00 UTC cuando esté en la rama predeterminada. Primero genera el respaldo y verifica los hashes; después cifra el paquete y lo conserva como artefacto de GitHub Actions hasta la retención configurada. Solo el `.tar.gz.gpg` se sube; la clave debe conservarse en un gestor institucional separado del repositorio, pues perderla impide recuperar la copia. El artefacto es accesible a personas con permisos de lectura del repositorio.

Antes de habilitar el schedule, el responsable debe acordar la retención, quién puede leer y descifrar copias, y dónde custodiar la clave. GitHub limita el máximo efectivo de retención según la configuración del repositorio/organización.

## Ejecución y restauración local

Para un respaldo local de desarrollo:

```bash
SUPABASE_BACKUP_MODE=local node scripts/respaldo-supabase.mjs
node scripts/verificar-respaldo.mjs <directorio-del-respaldo>
node scripts/restaurar-supabase.mjs <directorio-del-respaldo>
```

La restauración requiere Docker y una imagen Supabase PostgreSQL compatible disponible localmente. Nunca apuntar el restaurador a la base operativa: usa un contenedor aislado. Si falla, no se considera ensayo aprobado.

Para recuperar una copia existente, descargar el artefacto cifrado, descifrarlo con la clave custodiada y extraerlo en un directorio protegido. Ejecutar solamente la verificación y el ensayo sobre ese directorio; no volver a generar un respaldo local como paso de recuperación. El directorio contiene datos institucionales y debe manejarse con acceso restringido.

### Equipo sin contenedor de origen

1. Revisar las cabeceras `-- Dumped from database version ...` de los SQL sin publicar su contenido. El restaurador obtiene de ellas una única versión mayor; si faltan todas o se contradicen, aborta. No confundir esa versión con `Dumped by pg_dump`, que identifica la herramienta. No editar el volcado ni el manifiesto para forzar compatibilidad.
2. Seleccionar una imagen oficial de `supabase/postgres` o `public.ecr.aws/supabase/postgres` con versión fija completa o digest SHA-256 conocido. Revisar manualmente procedencia, extensiones requeridas y versiones de Auth/Storage. El ejemplo siguiente utiliza una versión citada en la evidencia, no una versión universalmente compatible:

   ```powershell
   # Preparación manual autorizada de la imagen en el equipo de ensayo:
   docker pull public.ecr.aws/supabase/postgres:17.11.0.006
   $env:SUPABASE_RESTORE_IMAGE = 'public.ecr.aws/supabase/postgres:17.11.0.006'
   node scripts/verificar-respaldo.mjs '<directorio-del-respaldo>'
   if ($LASTEXITCODE -ne 0) { throw 'La copia no supera la verificación' }
   node scripts/restaurar-supabase.mjs '<directorio-del-respaldo>'
   ```

   Sustituir la imagen por la versión/digest revisado para el respaldo. No usar `latest`, repositorios arbitrarios, espacios ni opciones Docker dentro de la variable. Se recomienda registrar el digest además de la etiqueta de versión.
3. Con `SUPABASE_RESTORE_IMAGE` el script no lee `supabase/config.toml` ni consulta el contenedor de origen. Usa `--pull=never`: no descarga imágenes automáticamente. Crea un destino nuevo sin red ni puertos publicados y consulta `SHOW server_version_num` antes de cualquier importación SQL. Otra versión mayor o una respuesta inválida abortan la importación. La coincidencia de versión mayor es una condición necesaria de este ensayo, no prueba de compatibilidad de extensiones ni de recuperación funcional.
4. Sin la variable explícita se conserva el recorrido local anterior: resolver la imagen del contenedor configurado por `SUPABASE_SOURCE_DB_CONTAINER` o `project_id`. Si el origen ya no existe, configurar la imagen explícita; no es necesario recrear ni iniciar el stack original.

Este es un ensayo de PostgreSQL y bytes. La recuperación de servicio requiere un procedimiento separado y autorizado en un Supabase aislado: preparar versiones/configuración, cargar objetos a Storage preservando rutas/metadatos, configurar Auth y servicios dependientes y verificar login, Plan, permisos positivos y negativos y archivos. El restaurador no realiza esos pasos ni acredita un RTO. Registrar cada resultado y el tiempo total sin modificar el destino operativo.

### Ensayo funcional local adicional — 27 de octubre de 2026

Se recuperó la copia ficticia `supabase-2026-10-27T04-06-36-945Z` en un Supabase **vacío y separado**, `FGE_RESTORE_FUNCTIONAL_20261027` (API `127.0.0.1:55721`, PostgreSQL `55722`, aplicación `localhost:4340`). No se modificaron Cloud, la demo ni el stack de origen.

El procedimiento complementario fue: verificar manifiesto/hashes; preparar el destino sin migraciones de aplicación ni seeders; detener sus APIs durante la importación de roles, esquemas y datos Auth/Storage/aplicación; contrastar recuentos del SQL; reactivar las APIs; cargar los 12 objetos mediante Storage API y desplegar **localmente** las funciones de esta misma versión. La restauración de datos no recupera por sí sola el código de esas funciones: también se necesita el repositorio y la configuración del destino. Las credenciales usadas para reconstruir archivos pertenecieron exclusivamente al entorno local de ensayo; los controles funcionales usaron cuentas normales.

| Comprobación | Resultado |
|---|---|
| Auth y REST | Login de cuentas recuperadas, lectura de Plan, escritura propia y rechazo de modificación territorial ajena correctos. |
| Archivos | 12 objetos recuperados y descargados por API; SHA-256 idéntico al respaldo. La carga conserva rutas y contenido, pero puede actualizar versiones/fechas de Storage. |
| Permisos Storage | Lectura autorizada correcta; subida a territorio ajeno y descarga anónima rechazadas. |
| Aplicación compilada | Login desde el formulario real, detalle de Plan, firma y apertura del archivo recuperado, logout y bloqueo sin sesión correctos. |
| PWA | Registro automático desde login, manifiesto sin errores de instalación en Chromium y aviso offline sin recuperar páginas privadas. No sustituye instalar en un celular real. |

**Fixture y reversibilidad:** los 12 objetos de entrada estaban vinculados a evidencias archivadas; su denegación inicial a usuarios normales era correcta. Para el control positivo se activaron temporalmente una evidencia y su cadena ficticia Organización–Plan–Acción **solo en el destino de ensayo**, mediante cuenta normal y sin cambiar RLS. Se restituyeron las fechas de archivo originales al terminar. Las sesiones, versiones y eventos de auditoría producidos por el ensayo permanecen únicamente en ese destino desechable. Se detuvieron sus servicios conservando el respaldo de entrada.

Logs, arneses privados y resultados sin credenciales: `test-results/recuperacion-funcional/` (ignorado por Git; no publicar volcados ni archivos de entorno). Este resultado acredita recuperación funcional **local**. No demuestra ejecución diaria, recuperación de una copia Cloud cifrada, consistencia bajo escrituras concurrentes ni el RTO operativo de cuatro horas; esos pendientes continúan en S6-T08.

## Evidencia que falta para cerrar S5-T08

- Configurar secretos/variables y obtener una ejecución programada exitosa en la rama predeterminada; confirmar que el artefacto cifrado puede descargarse y descifrarse por el custodio autorizado.
- Restaurar un respaldo Cloud en un Supabase de prueba realmente separado y registrar origen, destino, versiones, duración y resultados. El restaurador actual solo demuestra PostgreSQL y recuperación de bytes; falta cargar los objetos al Storage del entorno aislado.
- Verificar en ese destino login, consulta de Plan y acceso autorizado a un archivo, además de pgTAP/integridad/RLS. No se declara RTO menor a cuatro horas hasta cronometrar un ciclo completo.
- Acordar y registrar la retención y custodia de la clave; no se fija un plazo institucional en este documento.

## Consistencia del volcado SQL y ventana sin escrituras

Los volcados de aplicación, Auth, Storage y las descargas de binarios se ejecutan sucesivamente y **no comparten un snapshot global**. La publicación del directorio final es atómica como operación de archivos; no convierte las fuentes en una copia instantánea coherente. Los hashes detectan alteraciones respecto al manifiesto y el inventario compara rutas; ninguno demuestra que el SQL y los binarios representen el mismo momento ni detecta una sustitución de contenido bajo la misma ruta.

Mientras no exista un mecanismo de snapshot/versionado coordinado, usar una **ventana sin escrituras** administrada por el responsable del entorno:

1. Acordar y registrar destino, responsable, inicio, duración prevista y tratamiento de las escrituras pendientes. Congelar modificaciones desde aplicación, clientes directos, procesos de fondo, despliegues/migraciones y APIs de Auth/Storage; avisar a los operadores y drenar las operaciones en curso. Ocultar formularios o cerrar una sesión no bloquea otros escritores.
2. Confirmar que la restricción es efectiva antes del primer volcado y mantenerla hasta terminar la copia de todos los objetos, generar el manifiesto y verificar hashes e inventario. No prometer continuidad de escritura durante esta ventana.
3. Si aparece una escritura concurrente o no se puede confirmar el congelamiento, registrar esa limitación y no aprobar la copia como consistente. Conservarla identificada para investigación; programar un nuevo ensayo controlado. No borrar respaldos anteriores ni datos operativos.
4. Registrar fin y resultado, reabrir las escrituras de forma controlada y verificar el servicio. Un fallo de la copia requiere igualmente resolver y registrar la reapertura; no dejar el sistema congelado indefinidamente.

El script y el workflow actual **no imponen este congelamiento**. Un cron no acredita que se haya cumplido: la operación diaria debe disponer de una ventana coordinada verificable o de una solución posterior de snapshots/versionado. Esa implementación queda fuera de esta corrección; RNF31/RNF32 no se cierran por añadir esta guía.

El volcado general de datos se limita expresamente a `public,private`; `auth-data.sql`
solo conserva Auth y `storage-data.sql` solo Storage. Esta separación evita que
`auth.users`, `storage.buckets` u otras tablas queden insertadas dos veces al
restaurar. El script aborta si detecta instrucciones `COPY` o `INSERT INTO` de
Auth/Storage dentro de `data.sql`. Si la aplicación incorpora otro esquema de
datos propio además de `public` y `private`, debe añadirse explícitamente y
probarse antes de activar la copia diaria. Esto se debe contrastar con el inventario
de esquemas del proyecto Cloud.

En modo `linked`, el CLI se ejecuta con salida capturada para sanear los errores
antes de mostrarlos en los logs de Actions. Esta protección no sustituye la
revisión del almacenamiento de secretos ni el aislamiento del runner.

`verificar-respaldo.mjs` contrasta además el inventario `storage.objects` del
volcado `storage-data.sql` con los objetos presentes en los tres buckets del
respaldo. Por eso rechaza una descarga incompleta incluso si el manifiesto
coincide con los archivos efectivamente descargados. La comprobación admite
el formato `COPY` que genera el comando `--use-copy`.

### Validación operativa pendiente (no se certifica solo con estas fuentes)

1. Un responsable autorizado debe confirmar el destino exacto de Supabase y
   configurar los secretos/variables indicados arriba en GitHub Actions sin
   incorporarlos al repositorio ni comunicarlos por chat. Para el volcado usar
   la conexión PostgreSQL directa o el *session pooler*, con permisos suficientes;
   no dar por equivalente el pooler de transacciones para `pg_dump`.
2. Comprobar que el workflow exista en la rama predeterminada. Los eventos
   `schedule` solo se ejecutan en ella; un workflow únicamente en una rama de
   PR no acredita backups diarios. Lanzar una ejecución manual autorizada,
   inspeccionar los logs saneados, el `manifest.json`, las comprobaciones SHA-256
   y la aparición de un artefacto cifrado con retención admitida por el repositorio.
3. Para acreditar recuperación, descifrar el artefacto **en un entorno seguro**,
   ejecutar `verificar-respaldo.mjs`, recuperar base y objetos en un Supabase de
   prueba separado, comprobar funciones de login, Plan, políticas RLS y descarga
   autorizada de un archivo propio, y registrar origen/destino/versiones/tiempos.
   El restaurador actual reconstruye PostgreSQL y una copia aislada de los bytes
   de Storage; no constituye por sí solo una restauración funcional de sus APIs.
4. Cronometrar el ciclo completo (obtención de la copia, aprovisionamiento del
   destino, carga de datos, recuperación de objetos, pruebas de acceso). No
   declarar un RTO de cuatro horas hasta disponer de ese registro.
5. Configurar `BACKUP_RETENTION_DAYS` dentro del límite efectivo de GitHub:
   hasta 90 días en repositorios públicos y hasta 400 en privados, sujeto a la
   política de la organización. Conservar la clave de cifrado en custodia
   institucional independiente de GitHub.

**Seguridad:** no usar `supabase db reset --linked`, `db push` ni comandos SQL
que borren esquemas para ensayar un backup en el proyecto Cloud operativo.
