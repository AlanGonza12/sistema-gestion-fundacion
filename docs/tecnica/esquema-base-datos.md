# Esquema PostgreSQL y reconstrucción local

**Tarea:** S5-T06. **Responsable:** Alan (Pareja 1).
**Revisión documental:** 6 de noviembre de 2026; conserva los antecedentes de S5-T06.
**Estado:** inventario de fuentes locales; no acredita despliegue, reconstrucción ejecutada ni cierre del Gate 5.

## 1. Fuentes y alcance

Las migraciones de [supabase/migrations](../../supabase/migrations) definen los tipos SQL, claves, restricciones, índices, funciones y privilegios. El [contrato TypeScript](../../src/types/database.types.ts) describe las filas que consume la aplicación. Este documento distingue ambos: un tipo TypeScript string no permite inferir uuid, date, text o timestamptz, ni un valor predeterminado SQL.

El inventario local incluye **30 tablas public**, **18 enums** y migraciones de **0001 a 0063**. La presencia del archivo no demuestra que se haya aplicado en Cloud. Las pruebas documentales comparan tablas, columnas y enums con el contrato, los valores de enums con SQL y el catálogo con todos los archivos reales, sin un conteo fijo de migraciones. Bastián Salas añade 0059 en S6-T09; la evidencia de su ensayo se conserva separada de la publicación Cloud.

| Esquema | Propósito y frontera |
|---|---|
| public | Tablas y RPC de aplicación; el acceso requiere GRANT y, para tablas, sus políticas RLS. No todas las tablas ofrecen SELECT directo. |
| private | Funciones y guardas internas, incluidas private.rf103_guardas y private.bloquear_relacion_rf103; no constituyen API pública. |
| auth | Datos y esquema administrados por Supabase Auth; perfiles.id referencia auth.users. |
| storage | Metadatos de buckets y objetos. Los binarios se conservan por separado. |

El PostgreSQL concreto del destino se verifica por entorno; no se deduce del requisito ni de la versión del CLI. La recuperación aislada exige coincidir en versión mayor y revisar extensiones y versiones de servicios.

### Privilegios finales de publicación — 0060

`0060_retirar_publicaciones_anonimas.sql` no altera tablas, enums, registros ni archivos. Revoca `EXECUTE` a `PUBLIC` y `anon` sobre `cifras_publicas()` y `listar_multimedia_publica(uuid, integer)` y reafirma la denegación de `preparar_acceso_evidencia_publica(uuid)` a `PUBLIC`, `anon` y `authenticated`. Se conservan las dos primeras consultas autenticadas existentes, el catálogo institucional público y los accesos privados auditados de Evidencias/legal. La retirada HTTP se completa con los tres endpoints Astro y la Edge `publicar-multimedia`, todos con respuesta 410. Restaurar solo un esquema previo a 0060 no conserva el estado final de privacidad: se debe revisar el historial y actualizarlo antes de habilitar tráfico. Esto no sustituye una autorización para modificar Cloud.

## 2. Enums vigentes

Los valores siguientes corresponden a las declaraciones SQL y al contrato cliente. No deben sustituirse por etiquetas de presentación.

1. `estado_accion`: `'no_iniciada'`, `'en_desarrollo'`, `'cancelada'`, `'cumplida'`
2. `estado_compromiso`: `'pendiente'`, `'cumplido'`
3. `estado_cotizacion`: `'solicitada'`, `'en_gestion'`, `'cotizada'`, `'cerrada'`, `'rechazada'`
4. `estado_documento`: `'pendiente'`, `'no_aplica'`, `'cargado'`
5. `estado_donacion`: `'comprometida'`, `'recibida'`, `'entregada'`, `'cerrada'`
6. `estado_organizacion`: `'activa'`, `'historica'`
7. `estado_programa`: `'activo'`, `'cerrado'`
8. `estado_solicitud_invitado`: `'pendiente'`, `'aprobada'`, `'rechazada'`, `'revocada'`
9. `estado_solicitud_privacidad`: `'pendiente'`, `'en_revision'`, `'resuelta'`, `'rechazada'`
10. `origen_evidencia`: `'accion'`, `'acta'`, `'plan'`, `'donacion'`
11. `periodicidad`: `'diaria'`, `'semanal'`, `'mensual'`
12. `personalidad_juridica`: `'si'`, `'no'`, `'en_proceso'`
13. `rol_usuario`: `'administrador'`, `'coordinador'`, `'invitado'`
14. `tipo_documento_legal`: `'identidad_representante'`, `'identificacion_legal'`, `'estatutos'`
15. `tipo_donacion`: `'dinero'`, `'producto'`, `'servicio'`, `'insumos'`, `'otro'`
16. `tipo_organizacion`: `'comedor_solidario_merendero'`, `'centro_comunitario'`, `'emprendimiento_uv_mas'`, `'otra'`
17. `tipo_respaldo_donacion`: `'comprobante'`, `'acta_entrega'`, `'certificado'`, `'fotografia'`
18. `tipo_solicitud_privacidad`: `'acceso'`, `'rectificacion'`, `'eliminacion'`

## 3. Inventario de columnas del contrato cliente

Cada tabla tiene exactamente las columnas Row que constan en database.types.ts. La notación de enum remite a la sección anterior; Json y unknown conservan el significado del contrato generado. Las uniones con null son las del tipo cliente. unknown no permite inferir nulabilidad ni tipo SQL: consultar la migración correspondiente. Los valores predeterminados, acciones ON DELETE, CHECK y permisos se verifican en SQL, no se infieren de esta tabla.

### `accesos_invitado`

| Columna | Tipo Row |
|---|---|
| `creado_en` | `string` |
| `emision_id` | `string` |
| `enviado_en` | `string \| null` |
| `estado_envio` | `string` |
| `id` | `string` |
| `ip_primer_uso` | `unknown` |
| `primer_uso` | `string \| null` |
| `proveedor_id` | `string \| null` |
| `revocado_en` | `string \| null` |
| `sesion_hash` | `string \| null` |
| `solicitud_id` | `string` |
| `token_hash` | `string` |
| `vencimiento` | `string \| null` |

### `accion_indicador`

| Columna | Tipo Row |
|---|---|
| `accion_id` | `string` |
| `indicador_id` | `string` |
| `meta` | `number` |
| `resultado` | `number \| null` |
| `resultado_en` | `string \| null` |

### `acciones`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_accion` |
| `fecha_inicio` | `string` |
| `fecha_termino` | `string` |
| `id` | `string` |
| `linea_accion_id` | `string \| null` |
| `motivo_cancelacion` | `string \| null` |
| `nombre` | `string` |
| `pais_id` | `string` |
| `plan_id` | `string` |
| `responsable_id` | `string` |
| `version` | `number` |

### `acta_asistentes`

| Columna | Tipo Row |
|---|---|
| `acta_id` | `string` |
| `creado_en` | `string` |
| `id` | `string` |
| `nombre_externo` | `string \| null` |
| `perfil_id` | `string \| null` |

### `actas`

| Columna | Tipo Row |
|---|---|
| `accion_id` | `string \| null` |
| `actualizado_en` | `string` |
| `creada_por` | `string \| null` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `fecha` | `string` |
| `id` | `string` |
| `notas` | `string \| null` |
| `objetivo` | `string` |
| `pais_id` | `string` |
| `plan_id` | `string` |

### `auditoria`

| Columna | Tipo Row |
|---|---|
| `creado_en` | `string` |
| `datos_anteriores` | `Json \| null` |
| `datos_nuevos` | `Json \| null` |
| `id` | `string` |
| `ip` | `unknown` |
| `operacion` | `string` |
| `pais_id` | `string \| null` |
| `registro_id` | `string \| null` |
| `rol` | `rol_usuario \| null` |
| `tabla` | `string` |
| `usuario_id` | `string \| null` |

### `cobertura_temporal`

| Columna | Tipo Row |
|---|---|
| `coordinador_id` | `string` |
| `creado_en` | `string` |
| `desde` | `string` |
| `hasta` | `string` |
| `hasta_anterior` | `string \| null` |
| `id` | `string` |
| `motivo` | `string` |
| `otorgada_por` | `string` |
| `pais_id` | `string` |
| `revocada_en` | `string \| null` |

### `compromisos`

| Columna | Tipo Row |
|---|---|
| `accion_id` | `string \| null` |
| `acta_id` | `string \| null` |
| `actualizado_en` | `string` |
| `contacto` | `string` |
| `creado_en` | `string` |
| `descripcion` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_compromiso` |
| `fecha_limite` | `string` |
| `id` | `string` |
| `pais_id` | `string` |
| `responsable` | `string` |
| `version` | `number` |

### `consentimientos`

| Columna | Tipo Row |
|---|---|
| `creado_en` | `string` |
| `declaracion` | `string` |
| `declarado_por` | `string` |
| `evidencia_id` | `string` |
| `id` | `string` |
| `incluye_menores` | `boolean` |
| `revocado_en` | `string \| null` |

### `diagnostico_versiones`

| Columna | Tipo Row |
|---|---|
| `creado_en` | `string` |
| `creado_por` | `string \| null` |
| `datos` | `NonNullable<Json>` |
| `diagnostico_id` | `string` |
| `id` | `string` |

### `diagnosticos`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `actualizado_por` | `string \| null` |
| `creado_en` | `string` |
| `danos_detectados` | `string \| null` |
| `eliminado_en` | `string \| null` |
| `espacio_fisico` | `boolean` |
| `espacios_disponibles` | `string \| null` |
| `id` | `string` |
| `infraestructura` | `string \| null` |
| `mision` | `string \| null` |
| `necesidades_prioritarias` | `string \| null` |
| `observaciones` | `string \| null` |
| `organizacion_id` | `string` |
| `pais_id` | `string` |
| `periodicidad` | `periodicidad \| null` |
| `raciones` | `number \| null` |
| `recursos_existentes` | `string \| null` |
| `vision` | `string \| null` |

### `documentos_legales`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_documento` |
| `expediente_id` | `string` |
| `id` | `string` |
| `ruta_storage` | `string \| null` |
| `subido_por` | `string \| null` |
| `tipo` | `tipo_documento_legal` |

### `donacion_respaldos`

| Columna | Tipo Row |
|---|---|
| `creado_en` | `string` |
| `donacion_id` | `string` |
| `id` | `string` |
| `ruta_storage` | `string` |
| `subido_por` | `string \| null` |
| `tipo_respaldo` | `tipo_respaldo_donacion` |

### `donaciones`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `cantidad` | `number \| null` |
| `creado_en` | `string` |
| `descripcion` | `string` |
| `donante` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_donacion` |
| `fecha` | `string` |
| `id` | `string` |
| `metodo_valorizacion` | `string \| null` |
| `moneda` | `string \| null` |
| `organizacion_id` | `string` |
| `origen` | `string \| null` |
| `pais_id` | `string` |
| `programa_id` | `string \| null` |
| `registrada_por` | `string \| null` |
| `tipo` | `tipo_donacion` |
| `tipo_donante` | `string` |
| `unidad` | `string \| null` |
| `valor_estimado` | `number \| null` |
| `version` | `number` |

### `evidencias`

| Columna | Tipo Row |
|---|---|
| `creado_en` | `string` |
| `descripcion` | `string` |
| `eliminado_en` | `string \| null` |
| `id` | `string` |
| `mime_type` | `string` |
| `nombre_archivo` | `string` |
| `origen_id` | `string` |
| `origen_tipo` | `origen_evidencia` |
| `pais_id` | `string` |
| `publicable` | `boolean` |
| `ruta_storage` | `string` |
| `subida_por` | `string` |
| `tamano_bytes` | `number` |
| `version` | `number` |

### `expedientes_legales`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `fecha_constitucion` | `string \| null` |
| `id` | `string` |
| `numero_registro` | `string \| null` |
| `organizacion_id` | `string` |
| `pais_id` | `string` |
| `personalidad_juridica` | `personalidad_juridica` |
| `tipo_personalidad` | `string \| null` |
| `vigencia_directiva` | `string \| null` |

### `indicadores`

| Columna | Tipo Row |
|---|---|
| `id` | `string` |
| `nombre` | `string` |
| `unidad` | `string` |

### `lineas_accion`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `id` | `string` |
| `nombre` | `string` |
| `orden` | `number` |
| `programa_id` | `string` |
| `resultado_esperado` | `string` |

### `login_intentos`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `bloqueado_hasta` | `string \| null` |
| `correo` | `string` |
| `fallidos` | `number` |

### `organizaciones`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `archivada_en` | `string \| null` |
| `beneficiarios_atendidos` | `number` |
| `comuna` | `string` |
| `correo` | `NonNullable<Json>` |
| `creado_en` | `string` |
| `descripcion` | `string` |
| `direccion` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_organizacion` |
| `id` | `string` |
| `nombre` | `string` |
| `nombre_normalizado` | `string \| null` |
| `objetivos_acordados` | `string \| null` |
| `pais_id` | `string` |
| `publico_objetivo` | `string` |
| `redes_sociales` | `NonNullable<Json>` |
| `region` | `string` |
| `representante` | `string` |
| `telefono` | `NonNullable<Json>` |
| `tipo` | `tipo_organizacion` |
| `tipo_otro` | `string \| null` |
| `version` | `number` |

### `paises`

| Columna | Tipo Row |
|---|---|
| `activo` | `boolean` |
| `codigo` | `string` |
| `codigo_telefonico` | `string` |
| `creado_en` | `string` |
| `id` | `string` |
| `nombre` | `string` |
| `zona_horaria` | `string` |

### `perfiles`

| Columna | Tipo Row |
|---|---|
| `activo` | `boolean` |
| `actualizado_en` | `string` |
| `correo` | `string` |
| `creado_en` | `string` |
| `id` | `string` |
| `nombre` | `string` |
| `pais_id` | `string \| null` |
| `rol` | `rol_usuario` |

### `planes`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `fecha_inicio` | `string` |
| `fecha_termino` | `string` |
| `id` | `string` |
| `nombre` | `string` |
| `objetivo_general` | `string` |
| `objetivos_especificos` | `string` |
| `organizacion_id` | `string` |
| `pais_id` | `string` |
| `programa_id` | `string` |
| `responsable_id` | `string` |
| `resultado_esperado` | `string` |
| `situacion` | `string` |
| `version` | `number` |

### `productos_cotizacion`

| Columna | Tipo Row |
|---|---|
| `activo` | `boolean` |
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `descripcion` | `string` |
| `eliminado_en` | `string \| null` |
| `id` | `string` |
| `nombre` | `string` |
| `organizacion_id` | `string` |
| `pais_id` | `string` |
| `precio_referencial` | `number \| null` |
| `unidad` | `string` |

### `programas`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `descripcion` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_programa` |
| `id` | `string` |
| `imagen_url` | `string \| null` |
| `nombre` | `string` |
| `objetivo_general` | `string` |
| `objetivos_especificos` | `string` |
| `referencias_ods_esg` | `string \| null` |
| `resultados_esperados` | `string` |

### `seguridad_eventos_auth`

| Columna | Tipo Row |
|---|---|
| `correo` | `string \| null` |
| `creado_en` | `string` |
| `id` | `string` |
| `ip` | `string \| null` |
| `rol` | `rol_usuario \| null` |
| `tipo` | `string` |
| `user_agent` | `string \| null` |
| `user_id` | `string \| null` |

### `solicitudes_cotizacion`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `cantidad_estimada` | `number \| null` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_cotizacion` |
| `gestionada_por` | `string \| null` |
| `id` | `string` |
| `mensaje` | `string` |
| `organizacion_id` | `string \| null` |
| `pais_id` | `string` |
| `producto` | `string` |
| `remitente_email` | `string` |
| `remitente_nombre` | `string` |
| `remitente_telefono` | `string \| null` |

### `solicitudes_cotizacion_detalle`

| Columna | Tipo Row |
|---|---|
| `cantidad` | `number` |
| `creado_en` | `string` |
| `id` | `string` |
| `organizacion_id` | `string` |
| `organizacion_nombre` | `string` |
| `precio_referencial` | `number \| null` |
| `producto_id` | `string` |
| `producto_nombre` | `string` |
| `solicitud_id` | `string` |

### `solicitudes_datos_personales`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `datos_afectados` | `string` |
| `detalle` | `string` |
| `estado` | `estado_solicitud_privacidad` |
| `id` | `string` |
| `pais_id` | `string \| null` |
| `registrada_por` | `string` |
| `resolucion` | `string \| null` |
| `responsable_id` | `string \| null` |
| `resuelto_en` | `string \| null` |
| `solicitante` | `string` |
| `tipo` | `tipo_solicitud_privacidad` |
| `version` | `number` |

### `solicitudes_invitado`

| Columna | Tipo Row |
|---|---|
| `actualizado_en` | `string` |
| `creado_en` | `string` |
| `eliminado_en` | `string \| null` |
| `estado` | `estado_solicitud_invitado` |
| `id` | `string` |
| `institucion` | `string \| null` |
| `motivo` | `string \| null` |
| `revisada_en` | `string \| null` |
| `revisada_por` | `string \| null` |
| `solicitante_email` | `string` |
| `solicitante_nombre` | `string` |

## 4. Relaciones, integridad y seguridad

### Organización ← Plan → Programa (RF103)

Cada Plan vincula una Organización con un Programa; permite varios Planes para esa combinación sin asociación previa. Cada Acción pertenece a un Plan y acciones.linea_accion_id es opcional y nullable. Si se informa, la Línea debe pertenecer al Programa del Plan. La FK acciones_linea_accion_fkey usa ON DELETE RESTRICT. La migración 0044 retira organizacion_programa y organizacion_linea_accion: no pertenecen al inventario vigente.

Las guardas private.rf103_guardas y private.bloquear_relacion_rf103, con los triggers de 0035, protegen las relaciones concurrentes. Se impide asignar Líneas archivadas; una edición ordinaria conserva una referencia histórica ya existente. La asignación a otro Programa produce 23514 con «La linea debe pertenecer al Programa del Plan»; una referencia inexistente produce 23503. Crear un Plan con Programa cerrado se rechaza con «Solo se pueden crear Planes con Programas activos».

[supabase/tests/28_integridad_rf103.sql](../../supabase/tests/28_integridad_rf103.sql) declara 32 aserciones pgTAP sobre esas reglas, retiro de puentes, nulabilidad, guardas, edición histórica, auditoría y versión obsoleta. Se cita su contenido; este documento no afirma una ejecución nueva de pgTAP.

### Actas, compromisos y autoría

actas pertenece obligatoriamente a un Plan y puede referenciar una Acción. Sus columnas incluyen creada_por; no tiene una columna version. compromisos admite origen en Acta o Acción y exige uno de ellos; contacto es obligatorio. documentos_legales usa subido_por y evidencias usa subida_por. La diferencia de nombres debe respetarse al reconstruir o consultar.

### Lectura, escritura y auditoría

Las funciones de acceso consultan el perfil activo. Administrador y Coordinador tienen consulta transversal según RF05c y la categoría; la escritura del Coordinador exige país principal o cobertura vigente. La sesión opaca de Invitado de 0048/0049 utiliza accesos_invitado (singular), proyecta categorías autorizadas y no crea un usuario Auth externo.

La auditoría de cambios procede de triggers; el bloqueo de UPDATE/DELETE definido en 0013 lanza una excepción P0001. No se describe como un error 42501 universal. Los eventos de triggers usan INSERT/UPDATE/DELETE; la exportación de reportes usa operacion = 'exportacion' y tabla = 'reportes'. La función registrar_exportacion_reporte se incorpora en 0050 y recibe validación incremental en 0055. No basta ocultar controles de edición en la interfaz.

0052 incorpora productos_cotizacion y solicitudes_cotizacion_detalle. Las RPC públicas proyectan campos acordados; no se concede acceso directo indiscriminado a sus tablas. 0054 agrega catalogo_institucional_publico para Programas y Líneas vigentes sin imagen_url. 0056 valida cantidades finitas mediante cantidad_cotizacion_finita y estados y revoca ejecución pública de listar_cotizaciones/actualizar_cotizacion, manteniendo permisos para authenticated y controles internos.

`listar_productos_cotizacion` alimenta el catálogo comercial. `solicitar_cotizacion_carrito` valida la selección y registra una solicitud con sus líneas en la misma operación SQL. El carrito contiene entre 1 y 50 líneas, cantidades enteras de 1 a 10.000 y productos del país solicitado. La consulta pública no devuelve contactos de las Organizaciones ni datos de otras solicitudes. `listar_cotizaciones` exige personal autorizado y limita al Coordinador a su país principal; `actualizar_cotizacion` comprueba el permiso territorial de escritura. Los estados son Solicitada, En gestión, Cotizada, Cerrada y Rechazada.

### Índices y rendimiento

0045 define acciones_seguimiento_pais_fecha sobre (pais_id, fecha_termino, nombre, id), con filtro de acciones vigentes no cumplidas ni canceladas; acciones_plan_vigentes sobre (plan_id, id) con INCLUDE (estado, fecha_inicio, fecha_termino), y planes_pais_vigentes sobre (pais_id, fecha_inicio DESC, id), ambos con eliminado_en IS NULL. También modifica políticas de lectura para evaluar el permiso por sentencia.

Estos índices apoyan consultas y paginación. Su existencia no garantiza los tiempos RNF14–RNF18 ni certifica compilación y exportación en menos de tres segundos (RNF17). Hace falta medir el reporte completo en el entorno y volumen acordados.

## 5. Catálogo de migraciones locales

Los archivos se aplican por su orden numérico mediante el historial del CLI. No se promete que cada archivo admita ejecución manual repetida. El inventario debe ser contiguo desde 0001, sin duplicados ni archivos omitidos. La tabla siguiente documenta archivos existentes, no aplicaciones remotas.

| N° | Archivo | Alcance |
|---|---|---|
| 0001 | `0001_acceso_base.sql` | acceso base |
| 0002 | `0002_programas.sql` | programas |
| 0003 | `0003_organizaciones.sql` | organizaciones |
| 0004 | `0004_diagnosticos_legal.sql` | diagnosticos legal |
| 0005 | `0005_planes_acciones.sql` | planes acciones |
| 0006 | `0006_actas_compromisos.sql` | actas compromisos |
| 0007 | `0007_evidencias.sql` | evidencias |
| 0008 | `0008_indicadores.sql` | indicadores |
| 0009 | `0009_donaciones.sql` | donaciones |
| 0010 | `0010_solicitudes_auditoria.sql` | solicitudes auditoria |
| 0011 | `0011_funciones_acceso.sql` | funciones acceso |
| 0012 | `0012_rls_acceso.sql` | rls acceso |
| 0013 | `0013_auditoria.sql` | auditoria |
| 0014 | `0014_rls_gestion.sql` | rls gestion |
| 0015 | `0015_storage.sql` | storage |
| 0016 | `0016_seguridad_auth.sql` | seguridad auth |
| 0017 | `0017_triggers_auditoria.sql` | triggers auditoria |
| 0018 | `0018_ultimo_administrador.sql` | ultimo administrador |
| 0019 | `0019_crear_coordinador.sql` | crear coordinador |
| 0020 | `0020_seguridad_login.sql` | seguridad login |
| 0021 | `0021_rls_gestion_escritura.sql` | rls gestion escritura |
| 0022 | `0022_rls_programas_lineas.sql` | rls programas lineas |
| 0023 | `0023_coberturas_contexto_territorial.sql` | coberturas contexto territorial |
| 0024 | `0024_programas_institucionales.sql` | programas institucionales |
| 0025 | `0025_pais_heredado.sql` | pais heredado |
| 0026 | `0026_organizaciones_solo_lectura.sql` | organizaciones solo lectura |
| 0027 | `0027_rls_diagnosticos.sql` | rls diagnosticos |
| 0028 | `0028_expediente_legal.sql` | expediente legal |
| 0029 | `0029_concurrencia_y_rls_actas.sql` | concurrencia y rls actas |
| 0030 | `0030_selector_asistentes_acta.sql` | selector asistentes acta |
| 0031 | `0031_crear_acta_completa.sql` | crear acta completa |
| 0032 | `0032_integridad_actas_compromisos.sql` | integridad actas compromisos |
| 0033 | `0033_versionado_diagnostico.sql` | versionado diagnostico |
| 0034 | `0034_rls_evidencias_indicadores_donaciones.sql` | rls evidencias indicadores donaciones |
| 0035 | `0035_adaptacion_planes_acciones_rf103.sql` | adaptacion planes acciones rf103 |
| 0036 | `0036_storage_evidencias.sql` | storage evidencias |
| 0037 | `0037_nombres_personal.sql` | nombres personal |
| 0038 | `0038_concurrencia_donaciones.sql` | concurrencia donaciones |
| 0039 | `0039_ruta_evidencia_ligada_al_origen.sql` | ruta evidencia ligada al origen |
| 0040 | `0040_evidencias_consentimientos.sql` | evidencias consentimientos |
| 0041 | `0041_solicitudes_privacidad_version_evidencias.sql` | solicitudes privacidad version evidencias |
| 0042 | `0042_evidencias_publicables_consentidas.sql` | evidencias publicables consentidas |
| 0043 | `0043_acceso_auditado_evidencias.sql` | acceso auditado evidencias |
| 0044 | `0044_retiro_tablas_puente_rf103.sql` | retiro tablas puente rf103 |
| 0045 | `0045_indices_rendimiento_fase4.sql` | indices rendimiento fase4 |
| 0046 | `0046_publicaciones_dinamicas.sql` | publicaciones dinamicas |
| 0047 | `0047_revocacion_consentimiento.sql` | revocacion consentimiento |
| 0048 | `0048_acceso_invitados.sql` | Sesiones opacas y RPC de Invitados sobre accesos_invitado; no crea usuarios Auth externos. |
| 0049 | `0049_consulta_avances_invitados.sql` | Consultas limitadas de Organizaciones y avance de Planes por sesión de Invitado. |
| 0050 | `0050_auditoria_exportacion_reporte.sql` | RPC registrar_exportacion_reporte: evento exportacion con filtros y usuario. |
| 0051 | `0051_cotizaciones_publicas.sql` | RPC de solicitud pública y bandeja de cotizaciones; revoca acceso directo a la tabla. |
| 0052 | `0052_catalogo_cotizacion.sql` | Productos y detalle de carrito de cotización, RLS y RPC de proyección pública. |
| 0053 | `0053_catalogo_demo_existente.sql` | Productos demo en Organizaciones existentes; no sustituye una carga institucional acordada. |
| 0054 | `0054_catalogo_institucional_publico.sql` | RPC catalogo_institucional_publico con campos explícitos de Programas y Líneas vigentes; excluye imagen_url. |
| 0055 | `0055_validacion_exportacion_reporte.sql` | Valida tipo y filtros en registrar_exportacion_reporte antes de insertar auditoría. |
| 0056 | `0056_seguridad_cotizaciones.sql` | Valida cantidades finitas y estado de cotización; restringe EXECUTE de bandeja y actualización. |
| 0057 | `0057_catalogo_indicadores_exportacion.sql` | Primer ajuste del catálogo de filtros; sus nombres se corrigen incrementalmente en 0058 tras el ensayo local. |
| 0058 | `0058_claves_rf85_exportacion.sql` | Contrasta las cinco claves RF85 reales de `src/lib/constants.ts` y rechaza IDs desconocidos o nulos en auditoría. |
| 0059 | `0059_descarga_privada_auditada.sql` | RF77/RF97: impide firmas y descargas directas de evidencias/documentos legales; conserva metadatos, carga y limpieza. La firma pasa por Edge y el RPC auditado bajo el JWT real. |
| 0060 | `0060_retirar_publicaciones_anonimas.sql` | Revoca las consultas anónimas de cifras y multimedia retiradas del portal. Conserva el catálogo institucional y los accesos internos autorizados. |
| 0061 | `0061_corregir_hallazgos_auditoria.sql` | Revoca la ejecución de las funciones de cotización pública y de tres funciones de trigger para los roles del API. Fija el `search_path` de seis funciones de trigger. |
| 0062 | `0062_permisos_catalogo_cotizaciones.sql` | Autoriza las cuatro RPC de catálogo comercial y recepción de cotizaciones para anon y authenticated, conservando los permisos internos de 0061. |
| 0063 | `0063_bandeja_cotizaciones.sql` | Consulta interna paginada con búsqueda, conteos por estado y detalle del carrito. Administrador global y Coordinador limitado a su país asignado; sin acceso de anon o Invitado. |

## 6. Catálogos, semillas y entornos

supabase/seed.sql prepara desarrollo local: 3 países y 22 Organizaciones ficticias (4 Chile, 16 Argentina, 2 Uruguay), sin Planes ni Acciones. scripts/seed-auth-users.mjs prepara las cuentas de prueba para Auth. No se reproducen credenciales en esta guía. scripts/seed-volumen.sql añade el volumen de referencia de 50 Organizaciones, 300 Planes y 2.100 Acciones ficticias; si encuentra el prefijo Volumen existente, informa y retorna sin añadir otro lote.

Las migraciones 0024 y 0052/0053 contienen catálogos/ejemplos cuya presencia no acredita una carga institucional aceptada. Inventariar los datos demo y su tratamiento con FGE/TDT antes de preparar el destino operativo. No aplicar seeds ni reset de desarrollo sobre Cloud ni sobre una base que contenga información a conservar.

## 7. Reconstrucción local y comprobación

Procedimiento manual para un stack local descartable, con Docker, dependencias y configuración local preparados. Antes de cualquier reset, identificar el project_id de supabase/config.toml y confirmar que el destino y los datos sean descartables. Este documento no ejecuta estos comandos ni certifica el resultado.

```bash
npm run db:start
# Solo en el stack local descartable previamente identificado:
npm run db:reset
npm run seed:auth
npm run db:test
npm run check
```

El script db:reset del package.json ejecuta reset y reinicia el stack. Los tests SQL pueden preparar datos destructivamente dentro de sus transacciones; no ejecutarlos en producción. Para verificar solo esta documentación y los helpers de recuperación, usar:

```bash
node node_modules/vitest/vitest.mjs run scripts/respaldo-supabase.test.mjs src/modules/reportes/esquema-documentacion.test.ts
```

La prueba documental verifica fuentes en disco y no reemplaza una reconstrucción PostgreSQL, pgTAP, RLS ni pruebas funcionales. Registrar commit o versión, destino, versiones de herramientas, fecha y resultados de cada ensayo real; no atribuirle conteos históricos de otra revisión.

## 8. Respaldo y recuperación: alcance comprobable

La guía operativa es [respaldos-recuperacion.md](../operacion/respaldos-recuperacion.md). scripts/respaldo-supabase.mjs extrae SQL y binarios y genera un manifiesto; scripts/verificar-respaldo.mjs contrasta hashes e inventario de Storage. Los hashes no son una firma de autenticidad ni un control de simultaneidad entre volcados.

scripts/restaurar-supabase.mjs es un ensayo aislado de PostgreSQL y bytes. Admite SUPABASE_RESTORE_IMAGE explícita para un equipo sin contenedor de origen; exige una imagen oficial Supabase con versión fija o digest, previamente disponible localmente. Contrasta cabeceras de origen con SHOW server_version_num antes de importar; coincidir en versión mayor no garantiza compatibilidad de extensiones, roles ni servicios.

Las importaciones SQL se ejecutan en procesos separados con ON_ERROR_STOP; no constituyen una única transacción global. Los objetos se copian a un directorio temporal y se eliminan al terminar el ensayo; no se cargan a una API Storage. Por defecto se elimina únicamente el contenedor temporal creado por el ensayo. Los respaldos de entrada se conservan.

La copia de los esquemas y binarios no comparte un snapshot global. Se requiere una ventana sin escrituras controlada durante toda la extracción o un mecanismo posterior de snapshots/versionado coordinado. La publicación final del directorio no equivale a consistencia transaccional de todas las fuentes.

El esquema de esta candidata está verificado hasta `0063_bandeja_cotizaciones.sql` en el stack local. Las pruebas de permisos comprueban el catálogo comercial y la recepción externa, junto con las restricciones de funciones internas. Las evidencias de recuperación conservan su fecha y alcance: [evidencia local](../evidencias/s5-t08-restauracion-local.md), [evidencia Cloud](../evidencias/s5-t08-restauracion-cloud.md) y [guía operativa](../operacion/respaldos-recuperacion.md).
