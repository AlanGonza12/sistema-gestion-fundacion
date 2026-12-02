# Seguridad, accesos y protección de archivos

S5-T10 / SCRUM-76. Responsable: Diego, Pareja 3. Revisión: 22 de octubre de 2026, America/Santiago. Base: integración de PR #20, `4275263`, más el trabajo local de T02 pendiente de integrar. Destinatarios: Fundación Gestionar Esperanzas y TDT Media Tech.

Esta guía describe controles y puntos de verificación del repositorio. Distingue código existente, resultados registrados y pendientes. La implementación de un control no acredita por sí sola su configuración efectiva en Cloud ni el cierre del Gate 5.

**Publicaciones públicas.** Los tres endpoints Astro de cifras/multimedia y la Edge `publicar-multimedia` responden HTTP 410 sin consultas ni firmas; 0060 revoca las RPC anónimas correspondientes. Se conservan el catálogo institucional, el acceso privado auditado y los permisos de Invitados. Véase [contrato vigente](contratos-visibilidad.md).

**Catálogo y cotizaciones.** El visitante consulta productos de Organizaciones activas y prepara solicitudes sin sesión. Las RPC públicas proyectan únicamente los campos del catálogo y validan el contenido del carrito. La bandeja de solicitudes, los contactos del remitente y los cambios de estado requieren personal activo y los permisos territoriales correspondientes. El acceso de Invitado no permite consultar las solicitudes recibidas.

## Roles, países y visibilidad

| Rol | Lectura | Escritura y administración |
| --- | --- | --- |
| Administrador | Gestión de todos los países y auditoría | Administra cuentas, países, programas, coberturas y solicitudes de Invitado. |
| Coordinador | Consulta multipaís; categorías de personal interno | Escribe en su país principal o en una cobertura vigente. |
| Invitado | Identificación/descripción de Organizaciones, objetivos y avance de Planes mediante sesión opaca; contenido institucional | Solo consulta. Excluye contactos, expedientes, actas, compromisos, donantes, cotizaciones recibidas y auditoría. La retirada pública no amplía este acceso. |
| Visitante | Contenido institucional, Programas/Líneas institucionales y catálogo de productos y servicios; sin cifras de gestión ni multimedia | Prepara un carrito y envía solicitudes de cotización sin sesión. Solicita acceso como Invitado por otro recorrido, sujeto a aprobación. Ningún envío concede por sí solo acceso a gestión. |

La matriz normativa está en `docs/requerimientos/REQUERIMIENTOS FINAL.md`, apartados 3 y 8; su traducción de servidor está en `src/modules/visibilidad/matriz.ts`. Los DTO de `contratos.ts` recortan campos y relaciones anidadas. El servidor rechaza categorías no reconocidas o superiores al rol antes de consultar.

`src/modules/paises/contexto.ts` mantiene el país consultado; seleccionar país no concede escritura. `puede_escribir_pais()` consulta el perfil y la cobertura actuales. La cobertura se evalúa con la fecha local del país, incluyendo sus extremos; la base no depende de una tarea programada para hacerla vencer.

RLS limita filas; los DTO limitan columnas de salida. Las consultas directas a PostgREST y RPC requieren su propio control de privilegios/proyección. Ocultar botones o campos en React no reemplaza ninguna de esas capas.

**Evidencia:** pgTAP 01–03, 10–16, 18, 25, 33; unitarias `auth/permisos*`, `auth/rutas`, `paises/contexto`, `visibilidad/matriz`, `visibilidad/contratos`, `lib/visibilidad-http`; E2E `permisos`, `aislamiento-pais`, `auth-admin` y `publicaciones`. Revisar los archivos de pruebas en la versión candidata antes de declarar su resultado.

## Auth del personal y sesiones

| Control | Implementación y límite |
| --- | --- |
| Login | `src/modules/auth/session.ts` llama a Edge `supabase/functions/auth-login/index.ts`. Edge verifica bloqueo, credenciales en Auth y perfil activo; registra el evento y devuelve tokens al servidor Astro. |
| Identidad actual | Middleware consulta `getUser()` y RPC `perfil_actual()`. El rol procede del perfil activo; no recupera permisos de metadatos de un JWT cuando la cuenta fue desactivada. `getSession()` solo evita trabajo cuando no existe sesión. |
| Cookies | `src/lib/supabase/server.ts` escribe cookies con ruta `/`, httpOnly, SameSite Lax y Secure en producción. El cliente está ligado a la petición; no comparte una sesión global entre usuarios. |
| Bloqueo | Tres intentos fallidos y quince minutos de bloqueo según `src/lib/constants.ts`. Persistencia/RPC en 0016/0020 y llamada desde Edge. La aplicación responde credenciales inválidas sin enumerar correos. |
| Logout | `src/pages/logout.ts` registra el evento y llama `signOut({ scope: 'local' })`; cierra el navegador actual. Un JWT ya emitido puede seguir válido hasta expirar, por lo que la autorización de base mantiene sus comprobaciones vigentes. |
| Inactividad | `InactivityLogout.tsx` redirige tras treinta minutos sin actividad en UI. Es un temporizador del navegador; no se presenta como revocación de tokens aplicada por servidor. |
| Recuperación | `solicitarRestablecimientoPassword()` pide enlace con retorno a `/restablecer-password/nueva`. El servidor intercambia el código PKCE mediante `confirmarRecuperacionPassword()` y la Action actualiza la contraseña con `actualizarPasswordRecuperada()`, sin entregar tokens al navegador. Verificador y sesión en cookies httpOnly; OTP de recuperación local de 1800 segundos. El ensayo Cloud histórico se identifica por su fecha y no certifica otro destino. |

**Evidencia:** `src/modules/auth/{session,bloqueo,contexto-peticion,rutas}.test.ts`, pruebas de permisos/seguridad, pgTAP 09 y E2E `auth`, `auth-admin`. Las limitaciones de recuperación y revisión de Cloud están registradas en `docs/operacion/instalacion-traspaso.md`; no se afirma que el recorrido de recuperación use exclusivamente cookies httpOnly porque hay un cliente de navegador.

Las claves privilegiadas se limitan a scripts/Edge. `src/pages/`, `src/actions/`, `src/modules/` y componentes operan con clave pública y la identidad correspondiente. Resend usa su propia clave de servidor; no concede acceso a la base.

## Invitados — estado de T02

El módulo local implementa validación, decisiones, adaptador de correo, formularios y consultas con DTO. Su contrato está en [contratos-invitados.md](../tecnica/contratos-invitados.md) y sus RPC en `0048_acceso_invitados.sql` y `0049_consulta_avances_invitados.sql`. El esquema se reconstruye en un stack aislado; esta sesión no aplica cambios de base en Cloud.

La sesión es opaca y separada de Auth del personal: no crea cuentas ni JWT externos. El acceso se asocia a la solicitud/correo aprobado. La cookie `fge_invitado` queda restringida a `/invitado`; la base conserva solo el hash. Los RPC comprueban el secreto original, no aceptan el hash almacenado como credencial. El cliente de consultas no hereda cookies ni privilegios de un Administrador que también esté conectado.

El enlace y la sesión usan secretos diferentes. La base debe consumir el enlace una sola vez, incluso con peticiones concurrentes, y fijar el corte de veinticuatro horas desde el primer uso. Cada consulta debe revalidar vigencia y revocación. La nueva sesión no abre las rutas internas, PostgREST ni Storage; sus RPC únicamente proyectan las categorías permitidas.

La aprobación y el estado del correo son independientes. El enlace solo se habilita tras confirmar el envío de su emisión vigente. Un fallo deja visible el reintento, sin crear una sesión. Revocar debe bloquear la siguiente consulta protegida aunque el navegador conserve el secreto.

**Verificación:** consultar la evidencia de T02 para resultados de pgTAP, concurrencia, correo controlado y E2E. La cuenta técnica `invitado@fge.org` del seed pertenece a las pruebas históricas de Auth/RLS y no acredita este flujo de solicitudes. Configuración/envío y aceptación Cloud mantienen su comprobación separada.

## Inventario de funciones y fronteras de base

| Migraciones | Funciones/controles y finalidad |
| --- | --- |
| 0001, 0011, 0012 | Perfiles/coberturas; `perfil_actual`, `es_administrador`, `fecha_local_pais`, `tiene_cobertura_vigente`, `puede_leer_pais` y `puede_escribir_pais`; políticas de acceso. |
| 0014, 0021, 0022 | RLS de gestión; corrección del aislamiento de escritura y activación de RLS en tablas restantes. Las tablas sin política quedan cerradas. |
| 0016, 0020 | Eventos y bloqueo de autenticación. Operaciones sensibles invocadas desde Edge con permisos restringidos. |
| 0018, 0019, 0023 | Protección del último administrador; alta de Coordinador autorizada; integridad de coberturas y contexto territorial. |
| 0027–0034 | Diagnósticos, expediente legal, actas/compromisos y políticas de evidencias/indicadores/donaciones. Revisar cada función junto a sus GRANT/REVOKE y pruebas. |
| 0035, 0044 | Integridad RF103 y retirada de tablas puente después de adaptar consumidores. |
| 0036, 0039 | Storage de evidencias y ruta ligada a país/Organización de origen, con unicidad del archivo por Evidencia. |
| 0040–0043 | Alta de evidencia con consentimiento; solicitudes de privacidad/versionado; publicación consentida y acceso documental auditado. |
| 0046, 0047 | RPC públicos con salida mínima, autorización para firma en Edge y revocación de consentimiento. |
| 0059, 0060 | Firma privada auditada obligatoria y retirada de ejecución anónima de cifras/multimedia. Las funciones de publicación históricas no constituyen una ruta pública vigente. |

Las funciones SECURITY DEFINER deben leerse junto a su esquema de búsqueda y privilegios. `multimedia_publica_vigente()` devuelve una fila interna completa pero su ejecución directa se revoca a anon/authenticated; solo las funciones de salida restringida o el servicio de firma la consumen. `preparar_acceso_evidencia_publica()` solo concede EXECUTE al servicio de Edge. `revocar_consentimiento_evidencia()` exige personal activo y escritura en el país real del registro.

La autorización de Invitados se añade mediante 0048, con numeración revisada en todas las ramas remotas. El archivo central de tipos se regeneró desde las 49 migraciones aplicadas localmente; no se simulan RPC con tipos inventados. La revisión cruzada de seguridad se mantiene antes de integrar.

## Auditoría

`0013_auditoria.sql` revoca UPDATE/DELETE y añade el trigger que bloquea su modificación. `0017_triggers_auditoria.sql` instala registro de operaciones sobre tablas de gestión, perfiles, coberturas, solicitudes y accesos. Los eventos de seguridad se implementan en 0016/0020. Las lecturas de listados no se registran como apertura de un documento.

La descarga de una Evidencia invoca `preparar_acceso_evidencia()` (0043), que autoriza y registra acceso antes de devolver la ruta. El expediente legal usa su RPC de preparación. `firmar-documento` realiza la firma privada después de ejecutar la preparación con el JWT del solicitante; 0059 impide omitir ese acceso auditado. La firma pública de 0046 es histórica: su handler responde 410 y 0060 reafirma la denegación de su RPC a `PUBLIC`, `anon` y `authenticated`.

El registro previo a la firma acredita autorización/intento de acceso; un fallo posterior de Storage no demuestra descarga completada. Se distingue de los eventos de cambio de datos y de la recepción efectiva de un correo.

La auditoría puede contener identidad y contexto necesarios para trazabilidad y su consulta corresponde al Administrador. El primer ingreso de Invitado debe registrar identidad declarada, solicitud y hora sin copiar tokens o hashes. El trigger genérico existente copia snapshots completos: la migración de Invitados debe excluir esos secretos antes de habilitar el módulo.

**Evidencia:** pgTAP 04, 06, 09, 22, 31, 32 y 36; pruebas de auth, descargas y E2E de publicaciones. La interfaz general filtrable corresponde a S5-T04 de Zamora.

## Archivos, consentimiento y publicación

| Recurso | Control |
| --- | --- |
| Bucket `legal` | Privado. Autoriza personal según políticas de expediente y registra preparación de descarga. Invitado/Visitante quedan excluidos. |
| Bucket `evidencias` | Privado. La ruta se liga al origen y cada objeto pertenece a una sola Evidencia. La lectura/subida aplica sus políticas vigentes. |
| Bucket `programas` | Público para recursos institucionales, separado de los archivos personales. |
| Subida | El servidor autoriza y emite URL; el archivo viaja directamente a Storage. Se verifica integridad y se confirma Evidencia después; un error no equivale a una carga completada. |
| Descarga | Las URLs firmadas de consulta se emiten por 300 segundos. La duración de una URL de subida es otro contrato del servicio y no se confunde con este límite de descarga. |
| Consentimiento | La declaración se registra junto a evidencia cuando corresponde; 0047 añade revocación fechada conservando la declaración. El RPC revoca y retira `publicable` en una transacción. |
| Publicación | Retirada del portal: endpoints Astro y Edge 410 sin consultas ni firmas, y RPC anónimas denegadas mediante 0060. La marca publicable/consentimiento no reactiva la difusión. |
| Caché | Endpoints dinámicos con `Cache-Control`, `CDN-Cache-Control` y `Vercel-CDN-Cache-Control` en `no-store`. José integra su consumo y la exclusión en PWA. |

La retirada funcional impide nuevas respuestas de datos y firmas públicas; la revocación de consentimiento conserva su control territorial y la declaración. Una URL pública emitida por una versión anterior puede seguir funcionando hasta agotar su máximo de cinco minutos. Tampoco se promete retirar archivos que alguien haya descargado previamente.

**Ubicación:** `src/modules/evidencias/{storage,upload,mutations}.ts`, `src/pages/api/storage/sign.ts`, módulo legal y `supabase/functions/publicar-multimedia/`. Contrato público en `docs/tecnica/contratos-visibilidad.md`.

**Evidencia:** pgTAP 24–26, 30–32 y 36; Vitest de evidencias/storage/HTTP; E2E `evidencia`, `evidencia-carga`, `publicaciones`; resultados y límites en `docs/evidencias/s3-t09-t10-seguridad-evidencias.md` y `s5-t09-publicaciones.md`.

## RF103 e integridad concurrente

La relación es Organización ← Plan → Programa. La Acción puede no tener línea; cuando la tiene, la línea debe pertenecer al Programa del Plan. El cierre de un Programa/archivado de una línea conserva antecedentes y limita nuevas selecciones según la regla vigente.

La 0035 incorpora referencia, triggers y bloqueo de las relaciones para evitar carreras entre edición de Acción, cambio de Programa del Plan y cambio de Programa de la línea. La 0044 retira puentes después de adaptar consumidores. La aplicación comparte esquemas Zod; la base conserva las invariantes ante peticiones directas.

**Evidencia:** `supabase/tests/28_integridad_rf103.sql`, `33_acceso_territorial_planes_acciones.sql`, `scripts/test-migracion-rf103.mjs` y `scripts/test-concurrencia-rf103.mjs`, además de pruebas de planes/acciones. La edición optimista utiliza `src/lib/concurrencia.ts`; un conflicto se presenta al segundo editor, sin sobrescribir silenciosamente.

## Datos personales y conservación

El módulo `src/modules/privacidad/` permite registrar y resolver solicitudes de acceso, rectificación o eliminación con responsable, resolución y control de versión (0041). Registrar una solicitud o marcarla resuelta no acredita por sí solo la eliminación efectiva de sus datos/archivos ni el cumplimiento de una obligación de conservación.

La entrega debe identificar procedimiento, responsable, datos/archivos afectados y evidencia de ejecución. Se distinguen borrado lógico, conservación de antecedentes auditados, revocación de publicación y eliminación efectiva. Los plazos concretos y el tratamiento de obligaciones de conservación requieren la definición institucional correspondiente; esta guía no inventa una retención automática.

La matriz restrictiva actual se aplica mientras FGE valida el alcance definitivo del Invitado. Los requisitos RNF42/RNF43 se conservan como obligaciones del proyecto, sin declarar una certificación de cumplimiento legal por este documento.

Los ejemplos y ensayos utilizan datos ficticios identificables y una retirada reproducible. Las cuentas de demostración se separan del Administrador institucional de entrega; los datos necesarios de país/catálogos se conservan.

## Configuración y traspaso verificables

| Variable/servicio | Ubicación y alcance |
| --- | --- |
| `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` | Cliente público; su exposición no sustituye RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Scripts/Edge; nunca frontend, módulos o servidor de aplicación para saltar RLS. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Servidor de correo de Invitados; valores fuera del repositorio. Configuración/envío Cloud pendientes de ensayo. |
| `PUBLIC_SITE_URL` | Origen institucional de enlaces y retorno; verificar configuración efectiva de cada entorno. |
| Vercel/Supabase Auth | HTTPS, redirecciones, cookies, límites, titularidad y recuperación se contrastan con S5-T01. |
| Cifrado del servicio | Registrar evidencia de configuración/transporte y del cifrado ofrecido en el plan contratado. La privacidad del bucket es control de acceso, no una prueba de cifrado. |
| Respaldos/restauración | S5-T08 de Pablo aporta datos y archivos, frecuencia diaria y ensayo aislado de recuperación; su evidencia se referencia en el dossier. |

Los documentos de Salas `instalacion-traspaso.md`, `dossier-tecnico.md` y `evidencias/despliegue-cloud-inicial.md` distinguen servicios desplegados de pruebas pendientes. Según `s5-t09-publicaciones.md`, 0046/0047 y Edge pública fueron comprobados en Cloud; eso no acredita el sitio consumidor ni la retirada/revocación Cloud completa. Esta sesión no volvió a ejecutar esos ensayos.

El receptor designado por FGE/TDT, las cuentas propietarias, segundo factor y recuperación se registran en el acta de entrega sin contraseñas ni tokens. La migración futura a AWS conserva su planificación separada; esta guía registra las dependencias para facilitarla, sin afirmar un despliegue AWS.

## Estado de verificación de esta entrega

La evidencia específica de T10 se registra en [evidencias/s5-t10-seguridad.md](../evidencias/s5-t10-seguridad.md). Debe actualizarse con el commit candidato y los resultados finales de T02 antes de cerrar ambas tareas. Los controles pendientes de otro frente mantienen su responsable y su estado real.
