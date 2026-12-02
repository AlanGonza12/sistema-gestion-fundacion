# S3-T09 y S3-T10 — Seguridad, Storage y presentación de evidencias

Fecha: 12 de octubre de 2026. Responsable: Bastián Salas, Pareja 2. Incluye
los ajustes del cierre de la Fase 3 sobre tareas de otras parejas, que se
señalan como tales.

## Inventario técnico

| Servicio | Estado | Finalidad | Ubicación |
|---|---|---|---|
| PostgreSQL · RLS de la Fase 3 | Implementado | Lectura y escritura de evidencias, consentimientos, indicadores, metas y donaciones según rol y país. El Invitado solo ve lo publicable y nunca consentimientos, donantes ni autores | `0034`, pruebas `25` |
| PostgreSQL · país de la evidencia | Implementado | El país se deriva del origen (acción, acta, plan o donación) y lo sigue si la Organización cambia de país | `0034` (`heredar_pais_evidencia`, `propagar_pais_evidencias`) |
| PostgreSQL · ruta del archivo | Implementado | La ruta debe ser `<pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>` del origen, y un archivo pertenece a una sola evidencia | `0039`, pruebas `30` |
| Storage · bucket privado `evidencias` | Implementado | Lectura solo de objetos de evidencias confirmadas visibles para la cuenta. Subida solo en la ruta del contrato y en un país con escritura. Sin sobrescritura. Borrado solo de cargas sin confirmar | `0036` y `0039`, pruebas `26` y `30` |
| API de datos · `preparar_acceso_evidencia()` | Implementado | Comprueba el permiso, registra el acceso en `auditoria` (RF97) y devuelve la ruta para firmar | `0043`, pruebas `32`; la usa `firmarDescarga` |
| API de datos · `nombres_personal()` | Implementado | Nombre del personal interno para mostrar autoría sin abrir `perfiles` | `0037`, pruebas `27` |
| Storage · URL firmadas | Implementado (pareja 1) | Subida directa desde el navegador; descarga por 300 segundos | `src/modules/evidencias/storage.ts`, `src/pages/api/storage/sign.ts` |
| Auth · sesión | Configurado | La sesión vive en cookies `httpOnly`: el cliente de Supabase del navegador es anónimo. Toda operación que requiere identidad (verificar integridad, firmar, registrar) pasa por el servidor | `src/lib/supabase/server.ts`, `src/modules/evidencias/verificacion.ts` |

## RF103 y seguridad

RF103 no agrega tablas: añade `acciones.linea_accion_id` (Diego, `0035`). Las
líneas de acción son un catálogo global de lectura (`0022`); la escritura de
Acciones ya está limitada al país autorizado (`0021`, pruebas `10` y `16`), y la
integridad de la referencia la cubren los triggers de `0035` (pruebas `28`). No
se requiere una política nueva.

La retirada de las tablas puente (`0044`) se ejecutó en el cierre, con los
consumidores ya adaptados: se quitaron la Action `asociacionesProgramas`,
`SelectorLineasAccion` y `src/modules/lineas-accion/`, junto con las dos
funciones de vinculación de `0024`. Los únicos datos eran las filas
sintéticas de `supabase/seed.sql`, que ya no se generan; el sistema no tiene
datos reales.

## Defectos encontrados en el cierre

- **Acceso a archivos sin auditar.** `firmarDescarga` insertaba directamente en
  `auditoria`, que solo escribe la base; RLS descartaba el registro sin error y
  su prueba unitaria verificaba la llamada, no el registro. Corregido con
  `preparar_acceso_evidencia()` (`0043`).
- **Ninguna carga se completaba.** `upload.ts` verificaba la integridad del
  objeto con el cliente del navegador, que es anónimo, y Storage respondía «no
  encontrado». La verificación pasó al servidor (`verificacion.ts` y la
  operación `verificar` de `sign.ts`).
- **La Action de alta siempre fallaba.** `0034` dejó `pais_de_origen_evidencia()`
  sin permiso de ejecución para `authenticated`; corregido en `0043`.
- **Los PDF se rechazaban** en `procesarArchivoEvidencia`, aunque Storage, el
  esquema y la previsualización los admiten. Se aceptan sin comprimir,
  validando 10 MB y la cabecera `%PDF-`.
- **El formulario de carga era una maqueta** (PR #14): pasaba una función desde
  Astro a la isla, simulaba la subida y no pedía consentimiento. Se reescribió
  sobre `crearSesionCargaEvidencia` y la Action de Zamora.
- **Menú móvil más alto que la pantalla**: «Cerrar sesión» quedaba fuera de
  alcance. El panel tiene ahora alto máximo con desplazamiento.

## Presentación (S3-T10)

- Galería (`GaleriaEvidencias.tsx`): metadatos, autor, consentimiento y
  marca de publicable con texto. No carga archivos: abrir uno queda
  auditado y un listado no debe generar esos registros (RF97).
- Detalle (`/app/evidencias/[id]`): vista previa a pedido de imagen, video o PDF
  con URL de cinco minutos, y la marca de publicable para quien escribe en el
  país (requiere consentimiento, `0042`).
- Indicadores (`/app/indicadores`): catálogo con su unidad y la suma de metas y
  resultados del país consultado; un resultado pendiente no cuenta como cero.

## Pruebas

pgTAP `25`, `26`, `27`, `30` y `32`; Vitest de consultas, galería, formulario,
selector de línea, resumen de indicadores, firma y compresión de PDF;
Playwright `e2e/evidencia-carga.spec.ts`: subida real desde la interfaz, medida
en la red (el archivo va a Storage y no al servidor), galería, detalle y
registro del acceso en la auditoría.
