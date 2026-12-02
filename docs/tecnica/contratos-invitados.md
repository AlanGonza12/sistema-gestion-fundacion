# Contrato de Invitados — S5-T02

Diego, 21 de octubre de 2026. HU23: RF09–RF12, RF69 y RNF6. Base integrada: PR #20, `4275263`. Implementación aditiva en `0048_acceso_invitados.sql`; la integración mínima de SQL y Actions fue autorizada para completar T02. Las evidencias distinguen prueba local y despliegue Cloud.

## Sesión de consulta separada

El acceso externo usa una sesión opaca limitada a `/invitado`, asociada en base a la solicitud y al correo aprobados. No crea un usuario en `auth.users`, no cambia perfiles existentes y no emite JWT ni refresh token de Supabase. Auth sigue identificando al personal que administra solicitudes.

La cookie `fge_invitado` contiene 32 bytes aleatorios en hexadecimal, con `HttpOnly`, `SameSite=Lax`, `Secure` sobre HTTPS, ruta `/invitado` y vencimiento fijado por base. En persistencia se guarda únicamente su SHA-256. El navegador de Invitado actúa como `anon` frente a PostgREST y Storage; no recibe permiso para consultar tablas de gestión. Cada RPC de lectura verifica el hash de sesión y proyecta campos permitidos. Esta separación evita adaptar las políticas de cuentas internas o abrir sus fichas completas a la nueva sesión.

El enlace y la sesión tienen secretos distintos. El enlace usa `/invitado/entrar#token=...`; el fragmento se retira de la barra de dirección y solo se envía mediante POST al confirmar el ingreso. Un GET no consume el enlace. La sesión no se guarda en localStorage ni se convierte en un rol enviado por el cliente.

Esta decisión reemplaza la propuesta inicial de vincular una sesión Auth: el requisito exige identidad declarada/aprobada y consulta revocable, pero no una cuenta Auth para el externo. La autorización de los RPC continúa en PostgreSQL. La revisión cruzada de seguridad y el despliegue conservan su flujo habitual.

## Contrato de persistencia

Todos los RPC siguientes devuelven JSON, salvo los que devuelven el booleano `true`. El adaptador valida cada respuesta; una función ausente o una respuesta inválida produce indisponibilidad y mantiene el acceso cerrado.

| Función | Argumentos | Autorización y salida |
| --- | --- | --- |
| `solicitar_acceso_invitado` | `p_nombre`, `p_correo`, `p_institucion`, `p_motivo` | Público. Inserta pendiente, sin aceptar rol/estado/revisor del cliente. Devuelve `true`; no revela ID ni solicitudes previas. |
| `decidir_solicitud_invitado` | `p_solicitud_id`, `p_decision` (`aprobar`/`rechazar`), `p_token_hash`, `p_emision_id` | Administrador activo. Bloquea solicitud y solo decide pendiente. Rechazar devuelve `null`; aprobar crea acceso y devuelve la emisión descrita abajo. |
| `reemitir_acceso_invitado` | `p_solicitud_id`, `p_token_hash`, `p_emision_id` | Administrador activo; solo solicitud aprobada con acceso sin usar y sin revocar. Reemplaza el hash anterior, reinicia estado de envío y devuelve emisión. |
| `confirmar_envio_invitado` | `p_acceso_id`, `p_emision_id`, `p_enviado`, `p_proveedor_id` | Administrador activo. Solo afecta a la emisión vigente. Éxito deja fecha de envío; fallo deja el enlace inhabilitado. Devuelve `true`. |
| `listar_solicitudes_invitado` | `p_estado` opcional, `p_pagina` | Administrador activo. Devuelve `{ solicitudes, hayMas }`, 20 por página, orden estable por fecha e ID; sin hashes. |
| `revocar_acceso_invitado` | `p_solicitud_id` | Administrador activo. Bloquea solicitud/acceso, fecha revocación e invalida la sesión; actualización y auditoría en la misma transacción. Repetir una revocación es idempotente. Devuelve `true`. |
| `consumir_enlace_invitado` | `p_token`, `p_sesion` | Público con prueba de posesión del enlace. Consumo atómico, una sola vez. Devuelve contexto de sesión. |
| `consultar_sesion_invitado` | `p_sesion` | Público con prueba de posesión de sesión vigente. Valida estado, envío, primer uso, vencimiento y revocación en cada llamada. Devuelve contexto de sesión. |
| `cerrar_sesion_invitado` | `p_sesion` | Invalida esa sesión, sin modificar otras solicitudes. Para hash de formato válido ya ausente devuelve `true`, sin revelar existencia. |
| `consultar_registros_invitado` | `p_sesion`, `p_categoria`, `p_pais_id`, `p_organizacion_id` opcional, `p_plan_id` opcional, `p_pagina` | Sesión vigente. Categorías cerradas `organizaciones`/`planes`. Devuelve `{ datos, hayMas }`, máximo 20 filas. |

**Emisión:** `{ accesoId, emisionId, solicitudId, nombre, correo }`. El token se genera en el servidor Astro y al aprobar solo se transmite su hash a persistencia. Al consumir, los RPC reciben el secreto original por el canal HTTPS y calculan el hash en base; aceptar el hash almacenado como bearer permitiría reutilizar un hash robado. La respuesta de emisión se utiliza exclusivamente en servidor para enviar al correo almacenado; las respuestas de formularios/Actions contienen resultado y estado de envío, sin secreto ni enlace.

**Contexto de sesión:** `{ accesoId, nombre, primerUso, vencimiento }`, con fechas ISO de instante. El correo se conserva asociado en la solicitud, visible únicamente al administrador. La validación de sesión no permite consultar la identidad de otras solicitudes.

**Solicitud administrativa:** `{ id, nombre, correo, institucion, motivo, estado, creadoEn, revisadaEn, revisadaPor, acceso }`. El acceso es nulo o `{ id, primerUso, vencimiento, revocadoEn, enviadoEn, estadoEnvio }`. Los campos opcionales de fechas son `null`, no cadenas vacías. Los nombres JSON son camelCase; el esquema Zod del módulo valida el contrato.

## Invariantes para SQL/RLS

1. Conservar el enum de solicitud existente. Envío (`pendiente`/`enviado`/`fallido`) y vigencia se gestionan por separado, sin estados SQL ficticios de solicitud.
2. Añadir al acceso el hash de sesión, identificador de emisión, estado/fecha de envío y referencia no secreta del proveedor. Garantizar un acceso por solicitud para este recorrido, tratando explícitamente cualquier antecedente previo.
3. Validar textos, longitudes y hashes hexadecimales de 64 caracteres también en base. Correo normalizado y datos de revisión provienen de la solicitud/identidad verificada, no del cuerpo del formulario.
4. Solo `es_administrador()` puede gestionar. Las tablas mantienen RLS y se impide su modificación directa para evitar saltar las transiciones. La lectura administrativa proyecta el histórico sin hashes.
5. Las funciones públicas solo reciben EXECUTE para operaciones expresamente públicas. Helpers y funciones administrativas revocan EXECUTE de PUBLIC/anon. Cada SECURITY DEFINER usa `search_path` fijo y nombres cualificados.
6. El consumo bloquea la fila, comprueba solicitud aprobada, emisión enviada, `primer_uso IS NULL` y revocación ausente, y fija `primer_uso` y `vencimiento = primer_uso + interval '24 hours'` usando un único instante del reloj de base. Un único ganador incluso ante concurrencia. El enlace no se reutiliza para recuperar una sesión ya iniciada.
7. Cada consulta exige sesión vigente (`vencimiento > reloj actual`), solicitud aprobada y ausencia de revocación. El hash no permite cambiar identidad, categoría ni permiso. El vencimiento nunca se renueva con una consulta.
8. Revocar y cerrar sesión bloquean nuevas consultas con el secreto previamente válido. No se promete borrar contenido ya descargado en el navegador.
9. El token original y el hash de sesión quedan fuera de snapshots de auditoría. La auditoría existente copia filas completas: es necesario adaptar el trigger de `accesos_invitado` al añadir secretos nuevos. El primer ingreso añade un evento de acceso con identidad declarada, fecha y solicitud asociada, sin inventar `auth.uid()` para un externo.
10. La lectura directa de tablas internas y Storage continúa denegada a anon. El RPC de consulta valida país activo y relación Organización–Plan–Acción, respeta borrado lógico y devuelve exclusivamente los DTO permitidos. Las categorías ajenas se rechazan, sin passthrough ni SQL dinámico con nombres aportados por el cliente.

Los códigos `42501` representan denegación genérica; `40001`/`55000` conflicto de estado; `23514`/`22023` entrada inválida. Errores internos/RPC ausentes se presentan como servicio indisponible, sin mensaje SQL.

## Lecturas para integrar

- Organizaciones: identificación y descripción de `docs/tecnica/contratos-visibilidad.md`, combinadas por ID; sin contactos, dirección, representante, objetivos privados ni relaciones libres.
- Planes: `id`, `nombre`, `objetivoGeneral`, `estado` derivado de consulta y `porcentajeAvance`. El cálculo conserva `cumplidas / no canceladas`, con 0 cuando no hay acciones computables, igual que `src/modules/planes/avance.ts`. La derivación del estado debe fijarse junto a la consulta, sin añadir una columna persistida.
- Acciones: detalle denegado al Invitado tras el ajuste aprobado de T02. Las acciones solo se utilizan internamente para calcular el avance del Plan.
- Los dos listados usan orden estable y 20 filas por página; `hayMas` se calcula consultando una fila adicional.

El catálogo incluye Organizaciones activas no eliminadas y sus Planes no eliminados. País y padres recibidos son filtros, nunca permisos. El estado de Plan se deriva como `sin_acciones`, `no_iniciado`, `en_desarrollo` o `cumplido`, ignorando acciones canceladas/eliminadas para el avance.

## HTTP, Actions y correo

Las páginas propias usan formularios POST del servidor y los adaptadores de `src/modules/invitados/http.ts`. Las Actions de `src/actions/invitados.ts`, registradas bajo `invitados` en el índice central, consumen exactamente los mismos casos de uso.

El adaptador exige Origin del mismo sitio en las mutaciones, aplica respuestas `no-store`, evita indexación y limita Referer al mismo origen. Esto conserva el Origin de formularios nativos sin transmitir Referer a terceros. La UI escapa los textos; el correo se emite como texto plano. El único destinatario es el correo persistido de la solicitud aprobada. El secreto del enlace viaja al proveedor de correo porque es el canal requerido, pero no se incluye en respuestas administrativas ni logs de aplicación.

Resend se configura con `RESEND_API_KEY`, `EMAIL_FROM` y `PUBLIC_SITE_URL`. La idempotencia del proveedor usa el identificador de emisión. Un fallo del envío deja aprobación persistida y acceso no habilitado; reemitir invalida el enlace anterior. Si el proveedor acepta el correo y falla la confirmación en base, la UI devuelve error y se requiere reemisión explícita: nunca declara el acceso habilitado por defecto.

No hay duración previa al primer uso acordada en el requisito; las 24 horas empiezan al consumir. El Administrador puede revocar un acceso enviado sin utilizar. El tratamiento de enlaces nunca usados queda visible para la revisión de privacidad; no se cambia la configuración de recuperación de contraseña para resolverlo.

## Verificación e integración entre frentes

`supabase/tests/37_invitados.sql` comprueba 43 condiciones con roles reales: aprobación/rechazo, entradas manipuladas, llamadas directas, exclusión de hashes, confirmación de emisión antigua, rechazo de enlace no enviado/usado/revocado, corte exacto de tiempo y lectura denegada fuera del RPC. La migración nueva `0048_acceso_invitados.sql` pertenece a esta entrega de T02; no exige que Salas reimplemente estos RPC.

`scripts/test-concurrencia-invitados.mjs` verifica dos conexiones consumiendo el mismo enlace, una sola sesión ganadora, un evento de acceso y denegación después de revocar. Solo admite el contenedor descartable `supabase_db_FGE_S5_T02`. El recorrido de navegador con transporte controlado está en `e2e/invitados-flujo.spec.ts`; su ejecución requiere `E2E_INVITADOS=1`, el stack aislado y el buzón local `e2e/fixtures/correo-invitados.mjs`. Los resultados ejecutados se registran en `evidencias/s5-t02-invitados.md`.

Para continuar en paralelo:

- José puede enlazar `/solicitar-acceso` desde la navegación pública y `/admin/invitados` desde la navegación administrativa; las páginas ya funcionan mediante POST propio.
- Zamora conserva la organización del índice central. Esta entrega únicamente importa y registra `invitados`, sin reorganizar las Actions existentes.
- Salas puede revisar e integrar 0048/0049 y esta guía en el dossier; las migraciones anteriores permanecen intactas. Si otro frente incorpora una migración antes del merge, se debe revisar la numeración y regenerar tipos desde el esquema integrado.
- El despliegue requiere aplicar la migración y configurar correo/origen en el entorno acordado con T01. La comprobación local no sustituye el ensayo Cloud.


## Revisión de consulta del 22 de octubre de 2026

Diego aprobó alinear la vista con la home interna y con la conversación de Katherine/Santiago sobre mostrar avance sin desglosar pendientes. `0049_consulta_avances_invitados.sql` restringe el RPC existente a Organizaciones/Planes y añade `resumen_consulta_invitado(p_sesion,p_pais_id)`: exige sesión vigente y país activo y devuelve solo conteos de organizaciones, planes y suma de beneficiarios declarados. El resumen usa todas las filas autorizadas del país, no solo la página visible. Los beneficiarios no se presentan como personas únicas. La matriz y la especificación del repositorio se ajustan a este alcance. No se modifican 0048 ni migraciones publicadas.

`InvitadoLayout.astro` conserva el estilo visual de la home sin heredar sus consultas ni su sesión Auth: menú reducido, logo y colores FGE, selector de país, identidad declarada y vencimiento. El resumen presenta cuatro organizaciones y acceso al directorio. El buscador filtra explícitamente las tarjetas visibles; el directorio tiene páginas de hasta 20 organizaciones. No existe enlace a detalle de acciones; una llamada directa también se rechaza. El enlace de administración queda integrado en el menú y la portada administrativa.
