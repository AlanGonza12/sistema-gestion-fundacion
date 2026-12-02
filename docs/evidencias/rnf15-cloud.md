# RNF15 — Login y permisos en Supabase Cloud

Responsable: Bastián Salas, Pareja 2. Jornada iniciada el jueves 22 de octubre de 2026, America/Santiago; la medición cruza la medianoche al viernes 23. Se repite la comprobación local de Gate 4 contra el destino Cloud de S5-T01. El umbral es **p95 menor a 500 ms**, por separado para login y validación de permisos.

## Método y entorno

- Supabase `ncairbgkkyjtsuiknors`, PostgreSQL en `sa-east-1`, migraciones 0001–0049. Edge `auth-login` versión 2; no se modificó para medir.
- Commit integrado `61489e3071ce89d298758e63abac152007f0e3d2`; arnés nuevo de Salas `scripts/verificar-cloud.mjs`, sin commit durante la ejecución.
- Cliente: Windows 11, Node.js 24.11.1, peticiones HTTPS secuenciales desde el equipo del desarrollador. No se aplicó limitación artificial de ancho de banda. El tiempo HTTP incluye red; no se presenta como duración SQL aislada ni como navegación completa desde Vercel.
- El recorrido funcional usa un preview Vercel en `iad1`; las muestras de esta tabla llaman directamente a Supabase HTTPS. No se atribuye la región Vercel al procesamiento de estas muestras.
- Volumen propio: 3 países, 50 Organizaciones, 300 Planes y 2.100 Acciones. Durante el ensayo, incluyendo la demo previa, se observaron 52 Organizaciones, 303 Planes y 2.109 Acciones activas. No se ejecutaron `seed:volumen`, reset ni pgTAP contra Cloud.
- Cuenta de medición: Coordinador ficticio de Chile. Los permisos se ejecutan con su sesión real, sin `service_role`. El privilegio se limita a la preparación/retirada en el script y al cierre de las sesiones de muestra.

## Escenarios

1. **Login completo:** `POST /functions/v1/auth-login`, con comprobación de HTTP 200 y tokens presentes. Incluye bloqueo, Auth, perfil activo y registro del evento. Cada sesión de muestra se cierra antes de continuar. Se toman 100 muestras, separadas por 13 segundos para respetar 30 intentos por cinco minutos. No se rebaja el límite ni se descartan rechazos. No se omiten muestras iniciales de esta serie; los recorridos funcionales previos ya habían invocado login.
2. **RPC de permisos:** 200 muestras de `puede_escribir_pais` sobre el país principal; cada respuesta debe ser `true`.
3. **UPDATE denegado:** 200 muestras sobre una Acción argentina con la sesión chilena y sin cobertura vigente; cada respuesta debe afectar cero filas. No se confunde ausencia de error con autorización de escritura.
4. **Lectura con RLS:** 200 muestras de una página de 50 Acciones chilenas, cinco columnas explícitas, orden por ID; cada respuesta debe contener exactamente 50 filas.

En los tres escenarios de permisos se omiten únicamente tres llamadas iniciales de calentamiento, declaradas por el arnés. El percentil usa rango más cercano: posición `ceil(0,95 × n)` de las muestras ordenadas. Se conserva toda la serie medida, sin retirar valores atípicos ni errores por conveniencia.

## Resultado y muestras

**RNF15 Cloud no aprobado: el login supera el objetivo.** Las operaciones de permisos cumplen en este entorno.

| Escenario | n | Mínimo | p50 | p95 | Máximo | p95 < 500 ms |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Login completo | 100 | 400,9 ms | 474,8 ms | **990,7 ms** | 9.811,1 ms | No |
| RPC de permisos | 200 | 68,8 ms | 74,4 ms | **98,1 ms** | 486,9 ms | Sí |
| UPDATE denegado por RLS | 200 | 70,6 ms | 76,6 ms | **91,3 ms** | 115,7 ms | Sí |
| Lectura de 50 Acciones con RLS | 200 | 69,9 ms | 79,0 ms | **102,0 ms** | 156,9 ms | Sí |

Las [700 muestras completas](rnf15-cloud-muestras.json) conservan el resumen, el aviso original de limpieza y su verificación posterior, sin claves ni tokens. El registro inició en `2026-10-23T02:48:22.065Z` y su última escritura fue a las `03:12:31Z`: 23:48 del jueves a 00:12 del viernes en Chile. No hubo errores en los 100 logins ni se excluyó el máximo de 9,8 segundos.

### Retirada y comprobación posterior

El `finally` desactivó las tres cuentas ficticias y retiró lógicamente el volumen. Registró un fallo al reescribir la revocación de una cobertura que ya estaba revocada desde un intento anterior. La consulta posterior verificó las cinco coberturas propias revocadas; no quedó ninguna pendiente. El arnés se corrigió para actualizar únicamente coberturas con `revocada_en is null`, conservando retiradas anteriores y evitando validaciones redundantes. Se repitió esa retirada acotada al ensayo: cero filas afectadas, sin error. El aviso original y el código de salida 1 de la corrida se conservan: no se presentan como una ejecución sin incidencias.

La consulta independiente en Cloud confirmó:

| Comprobación posterior | Resultado |
| --- | ---: |
| Organizaciones / Planes / Acciones activos totales | 2 / 3 / 9, iguales al estado anterior al ensayo |
| Perfiles activos totales | 2, conservando las cuentas previas |
| Perfiles ficticios activos / cuentas ficticias bloqueadas | 0 / 3 |
| Coberturas propias sin revocar | 0 |
| Solicitudes propias activas / accesos propios sin revocar | 0 / 0 |
| Evidencias propias activas | 0 |

Los archivos, cuentas desactivadas y antecedentes auditados se conservan conforme al modelo; no se usó borrado físico. El enlace temporal del preview se revocó y el proveedor confirmó cero accesos temporales restantes para ese despliegue. El stack local descartable `FGE_S5_J22` también quedó detenido y retirado.

## Interpretación y seguimiento

El ensayo funcional comprueba que el login da acceso y que los permisos deniegan/permiten según el contexto, incluso si una duración supera el objetivo. Cumplimiento funcional y rendimiento se registran por separado. Un resultado local menor a 500 ms no sustituye el resultado Cloud.

La inspección complementaria de logs `function_edge_logs`, entre `02:48:22Z` y `03:13:00Z`, encontró 103 respuestas 200 de `auth-login` en `sa-east-1`, con p95 de ejecución de **942 ms** y máximo de **9.767 ms**. Confirma demora dentro del proveedor además de la red del cliente. Hubo también una respuesta 200 en `us-east-1` de 1.347 ms y un diagnóstico 405 que se excluye de ese agregado. Esos logs incluyen preparación/recorrido funcional y no se presentan como la misma cohorte exacta de las 100 muestras del cliente. No se declara aprobado el tiempo de backend usando el p95 local.

El código actual realiza en secuencia consulta del bloqueo, Auth, consulta de perfil y registro de éxito. Esa secuencia es un punto de investigación, no una causa aislada demostrada. No se eliminan controles de seguridad ni se cambia la función desplegada para mejorar la cifra. Diego recibe el resultado para su consolidación; cualquier ajuste requiere preservar bloqueo, perfil activo y auditoría y repetir el ensayo completo.

## Alcance

La evidencia no certifica RNF14/RNF16/RNF17 Cloud, correo, recuperación de contraseña, Reportes pendiente ni continuidad contractual. La preparación y la retirada de los fixtures están descritas en [s5-t09-integracion-cloud.md](s5-t09-integracion-cloud.md). S5-T01, S5-T09 y Gate 5 mantienen sus comprobaciones pendientes.
