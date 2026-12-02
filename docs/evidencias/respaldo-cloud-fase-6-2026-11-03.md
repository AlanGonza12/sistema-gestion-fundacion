# Respaldo Cloud de candidata F6 — 3 noviembre 2026

**Resultado final:** copia Cloud descifrada por el custodio y recuperada funcionalmente en un Supabase local separado. Login, Plan, archivo, logout y permisos comprobados; RTO conservador **49 min 20 s**, incluidas esperas, diagnóstico y corrección del restaurador. No es recepción institucional ni cierre automático de Gate 6. La corrección de `scripts/restaurar-supabase.mjs` está local, pendiente de revisión/publicación.

## Ejecución comprobada

Tras la actualización directa de `SUPABASE_ACCESS_TOKEN` y `BACKUP_ENCRYPTION_KEY` por Bastián, se ejecutó el workflow manual sobre main. No se consultaron valores de secretos. El usuario indica que guardó la nueva contraseña fuera de GitHub siguiendo las instrucciones; su recuperabilidad se contrasta con el descifrado local, todavía pendiente en este registro.

- Run [41573723999](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41573723999): **success**.
- Commit: `0490a869fa145f007fa2d2080d7dc97c0a025747`, misma candidata publicada.
- Exportación Cloud: 03:42:11–03:49:50 UTC del 3 de noviembre.
- Verificación de integridad: aprobada a las 03:49:50 UTC.
- Cifrado: aprobado; conservación como artefacto: aprobada a las 03:49:55 UTC.
- Artefacto `supabase-backup-41573723999`, id `13202424322`, no expirado al consultar; tamaño del artefacto descargable 4.358.114 bytes.
- Archivo descargado: `supabase-2026-11-03T03-42-12-035Z.tar.gz.gpg`, 4.356.582 bytes.
- SHA-256 del archivo cifrado: `BC2AA7F055DB9BFB8DB9C16F0CA73260C1A06B44250898F7AB4BC2E8B5751A62`.

La nueva ejecución confirma que el fallo anterior de token ya no impide generar esta copia. No borra el fallo del 2 de noviembre ni recupera las copias cifradas con la contraseña anterior.

## Preparación del destino

Docker Desktop iniciado desde su ubicación instalada en AppData. Se creó worktree separado de la candidata en `test-results/recuperacion-cloud-2026-11-03/candidata`, con proyecto `FGE_RESTORE_CLOUD_20261103`, puertos 558xx y migraciones/seed deshabilitados. Base public vacía comprobada antes de importar. Se conservan Cloud y los stacks preexistentes.

La red nueva es `fge_restore_cloud_20261103`. El CLI publicó inicialmente en todas las interfaces; antes de importar datos se recrearon exclusivamente los tres contenedores nuevos con configuración/volúmenes conservados y bindings a `127.0.0.1`: API 55821, DB 55822, correo local 55824. Se comprobó el estado healthy de esos servicios. Imagen disponible PostgreSQL `17.11.0.006`, digest `sha256:c141fd17ac6a76c4323e90b3aee8ff1a23d2e89e547c2b963cfadc309c079cc2`; debe contrastarse la versión del volcado antes de importar.

## Preparación previa al ensayo (registro histórico)

Se abrió una ventana local para que el custodio introduzca la contraseña. No se pide por chat, no se incluye en argumentos ni se escribe a un archivo. Falta confirmar descifrado, validar manifiesto/hashes, importar y probar Auth, Plan, documentos, permisos y funciones. El RTO completo todavía no está acreditado.

Los archivos y logs privados quedan ignorados en `test-results/recuperacion-cloud-2026-11-03/`. Este informe no contiene credenciales ni datos de los volcados. No se ha cerrado Jira, Sprint ni Gate 6 por generar el respaldo.

## Corrección del asistente de descifrado

El usuario comunicó un fallo del primer asistente de terminal. Se reprodujo un fallo de arranque de GPG/MSYS bajo permisos restringidos y un fallo de comunicación de su agente con datos sintéticos. Se preparó GPG 2.4.9 en un contenedor auxiliar nuevo y se desconectó de la red tras instalarlo; NetworkSettings.Networks vacío comprobado. No se accede al gestor de contraseñas ni a secretos de GitHub.

La prueba sintética AES256, con contraseña Unicode de prueba, demostró además que enviar la contraseña mediante WriteLine de PowerShell (CRLF) falla con 11_BAD_PASSPHRASE, mientras Write sin salto y UTF-8 explícito descifra el contenido idéntico. Se corrigió descifrar-terminal.ps1 con ese envío, preflight anterior al prompt y diagnóstico categorizado sin revelar la contraseña. El asistente sigue pidiendo entrada oculta directamente al custodio. La prueba sintética no valida la contraseña real ni cuenta como restauración de la copia Cloud; se espera repetir ese paso con la copia descargada.

## Recuperación final comprobada

Bastián ejecutó el asistente y descifró la copia a las 04:12:54 UTC del 3 de noviembre. SHA-256 del tar descifrado: `12C842414B8707846C40767E81B4294797D1540BDF53DEB8F6747D327F96A63C`. La copia se extrajo después de rechazar rutas absolutas, retrocesos de directorio y tipos de archivo diferentes de archivo/directorio. Manifiesto e inventario/hashes íntegros. Cabeceras del volcado: PostgreSQL 17.6; destino 17.11.0.006, misma versión mayor.

| Comprobación | Resultado |
| --- | --- |
| Datos | 64 recuentos de tablas de aplicación, Auth, Storage e historiales coinciden con los bloques COPY de la copia, antes de las pruebas funcionales. 30 tablas públicas, las 30 con RLS; seis usuarios y once objetos recuperados. |
| Referencias | 59 FK de tablas públicas comprobadas mediante búsqueda de huérfanos: cero. |
| Archivos | Once objetos, 3.094.909 bytes en el inventario, cargados a Storage local y descargados; todos con SHA-256 idéntico. Legal y programas sin objetos en esta copia; no se inventa un ensayo positivo de archivo legal ausente. |
| Funciones | auth-login, firmar-documento y publicar-multimedia servidas localmente desde el código de 0490a86. El respaldo de datos necesita también código/configuración; no contiene por sí solo esas implementaciones. |
| API y UI | Quince controles aprobados: login Auth, identidad, Plan, firma auditada y TTL 300 s, descarga íntegra, firma directa denegada, descarga anónima denegada, Edge anónima 401, login Coordinador, formulario real de login, cookies httpOnly, detalle Plan, apertura del archivo desde UI y logout que impide volver al Plan. |
| Permisos | 82 funciones públicas y 90 pares tabla/rol comparados con los permisos efectivos de Cloud: idénticos después de la corrección. 75 políticas recuperadas. |
| pgTAP | Cuatro archivos de la candidata sobre el esquema recuperado: 16 + 17 + 32 + 13 = 78 aserciones aprobadas. Prueban roles, escritura/cobertura, RF103 y firma privada. Recuentos públicos iguales antes/después del rollback. |
| Pruebas del script | 36 unitarias de respaldo/recuperación aprobadas. |

Para iniciar sesión sin solicitar contraseñas operativas se asignó una contraseña aleatoria temporal a dos cuentas **solo en el destino aislado**. Los hashes y fechas de bloqueo originales se restituyeron en finally; no se cambiaron cuentas Cloud. Esto comprueba funcionamiento de cuentas/perfiles recuperados con recuperación de contraseña local de ensayo, no conocimiento ni validación de las contraseñas originales. Las sesiones y auditoría del ensayo permanecen únicamente en el destino local. La carga API de Storage conserva rutas y bytes, pero puede cambiar versiones/fechas internas del objeto.

No había una Acción extranjera sin cobertura adecuada para la prueba directa con las cuentas conservadas; se registra como no disponible en ese recorrido. El control territorial sí pasó en pgTAP 02 sobre este mismo esquema restaurado, con fixtures y rollback. No se suman ambos como dos ejecuciones exitosas del mismo caso.

## Defecto reproducido y corrección de recuperación

El primer ensayo pgTAP devolvió 77 aprobadas y una fallida: anon podía ejecutar puede_leer_pais en el destino; en Cloud ese permiso es falso. El volcado **sí contiene** el REVOKE de PUBLIC y los GRANT autorizados. La causa fue la concesión adicional directa a anon por defaults del destino al crear funciones, no pérdida de datos ni ausencia total de ACL en el respaldo. La [documentación de Supabase](https://supabase.com/docs/reference/cli/supabase-db-dump) explica la necesidad de revocar defaults del destino antes de restaurar privilegios.

Se corrigió el restaurador para neutralizar los defaults adicionales por esquema public de postgres/supabase_admin para tablas, secuencias y funciones antes de crear objetos. Se preservan los defaults globales PostgreSQL y se reponen los ACL explícitos del volcado. No se editó ninguna migración ni permiso Cloud. Se reconstruyó solamente el destino desechable, se reprodujeron defaults amplios y se repitió la importación: la aserción antes fallida aprobó, y las cuatro pruebas terminaron 78/78. Después se repitieron los quince controles funcionales y la comparación completa de permisos.

El primer intento del arnés esperaba un mensaje de inicialización que no existe al reutilizar un contenedor/volumen preparado; se sustituyó esa espera del arnés por pg_isready. Otra preparación encontró que functions serve había retirado su contenedor al detenerlo; se gestionó aparte. Se conservan los logs privados de los intentos y no se contabilizan como éxitos.

## Tiempo y límites

Inicio conservador: **03:41:45 UTC**; fin verificado: **04:31:04,966 UTC**, 2.960 segundos (49,33 minutos), frente a 14.400 segundos del límite. Incluye generación de la nueva copia, descarga, preparación, espera/intervención del custodio, descifrado, diagnóstico y corrección, nueva importación, APIs/archivos, UI, pgTAP y comparación de permisos/referencias. No se reporta únicamente el tiempo del SQL. En Chile corresponde aproximadamente a 00:41:45–01:31:05 del 3 de noviembre.

El resultado acredita este ensayo Cloud → Supabase local separado con la corrección y el código conservado. No garantiza RTO en otro equipo, otra dimensión de datos, indisponibilidad del proveedor ni AWS. Bastián comprobó acceso local a la copia y su descifrado; no se inventa recepción por FGE/TDT. Las copias anteriores continúan dependiendo de su clave anterior. La validez de formatos de archivos heredados no se deduce de que sus hashes coincidan.

Artefactos técnicos privados: integridad-restaurada.json, recuperacion-funcional.json, pgtap-restaurado.json, integridad-final.json y recuperacion-rto.json. Los SQL, sesiones, credenciales locales y capturas de gestión no se publican. Quedan pendientes revisión independiente del cambio y consolidación en Git/Jira con la evidencia; no se declara Gate 6 cerrado.

## Cierre del entorno de ensayo

Se detuvieron Astro (4350), el servidor de funciones, todos los contenedores FGE_RESTORE_CLOUD_20261103 y fge_gpg_helper_20261103. Consulta final sin contenedores de recuperación activos. Se conservaron volúmenes, copia cifrada y archivos privados de evidencia; no se eliminó ningún stack previo. Se restauró astro.config.mjs del worktree exactamente a 0490a86 y se retiró su .env activo a un archivo privado ignorado fuera de la candidata. No se borró el junction de dependencias. La rama de trabajo sigue siendo feat/fase-6-pareja-2; supabase/config.toml y .claude/ previos se conservaron. No se hizo commit, push ni despliegue de la corrección del restaurador.
