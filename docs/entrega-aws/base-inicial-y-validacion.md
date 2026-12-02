# Paquete de estructura y datos iniciales para TDT

La Fundación solicitó recibir el esquema sin registros de negocio ficticios y con los datos iniciales imprescindibles. El [paquete de referencia](../../entrega/base-inicial/README.md) está preparado y ensayado sobre PostgreSQL/Supabase. Incluye estructura, políticas, 3 países, 6 programas, 17 líneas y 5 indicadores. Fundación/TDT adapta las dependencias y ejecuta su instalación en AWS. La demo académica continúa en Vercel y Supabase.

La [validación del paquete](../../entrega/base-inicial/validacion.md) registra instalación desde cero, repetición de datos, rechazos de estados incompatibles, comparación de privilegios/políticas y 570 comprobaciones pgTAP con fixtures exclusivos de laboratorio. El [administrador institucional](../../entrega/base-inicial/administrador-inicial.md) queda sujeto a la identidad y titular que confirme TDT.

## Fuentes existentes y excepciones

| Fuente | Contenido y tratamiento |
| --- | --- |
| `supabase/migrations/` | Esquema y evolución histórica de 0001 a 0060. También hay DML de catálogos, transformaciones y fixtures. Revisar cada caso antes de construir el paquete inicial. |
| `0060_retirar_publicaciones_anonimas.sql` | Revoca consultas anónimas de cifras/multimedia y reafirma la denegación de firma pública por RPC. Incluir sus privilegios finales en la base institucional; no altera datos ni el catálogo de gestión. |
| `0008_indicadores.sql` | Catálogo inicial de indicadores. Contrastar vigencia con Fundación. |
| `0024_programas_institucionales.sql` | Programas, líneas, bucket y transformaciones sobre el modelo histórico. Conservar el contenido institucional aprobado al generar el estado final. |
| `0052_catalogo_cotizacion.sql` y `0053_catalogo_demo_existente.sql` | Esquema del catálogo comercial, detalle de carrito y cargas de demostración. En Cloud, 0052 se aplicó sin su bloque demo y 0053 se registró como carga omitida, según la evidencia de Gate 5. Revisar su SQL al generar el paquete inicial. |
| `supabase/seed.sql` | Desarrollo local con países, cuentas con contraseña compartida y organizaciones/productos de prueba. El paquete institucional usará un inicializador propio revisado. |
| `scripts/seed-auth-users.mjs`, `scripts/seed-demo.sql`, `scripts/seed-volumen.sql` | Preparación y medición de desarrollo. Mantener identificados como fixtures al entregar las fuentes. |
| Copia de seguridad de la demo | Contiene datos, identidades y objetos del origen. Se conserva por su procedimiento de respaldo y evidencia. |

El historial aplicado y sus fuentes publicadas se conservan. Cualquier baseline o inicializador institucional deberá ser un artefacto nuevo, revisado y vinculado a la versión de código. TDT decidirá cómo materializarlo en PostgreSQL con los reemplazos de Auth y Storage.

Los catálogos iniciales de países, Programas, Líneas e Indicadores institucionales permiten arrancar la gestión. El catálogo comercial, el carrito y las solicitudes de cotización utilizan sus tablas y RPC del esquema final. Los productos requieren Organizaciones operativas y se cargan con información aprobada por la Fundación; la base inicial mantiene vacíos los productos y las solicitudes de demostración.

## Contenido inicial por aprobar

- Países operativos, códigos telefónicos y zonas horarias.
- Programas, líneas e indicadores institucionales y su estado inicial.
- Enums, roles, permisos y políticas de acceso.
- Parámetros de aplicación, correo, archivos y dominio definidos para el destino.
- Un administrador institucional creado por el titular designado. Su identidad debe vincularse con el perfil y conservar las reglas de administración y auditoría.

Organizaciones, Planes, Acciones, Actas, Donaciones, Evidencias, expedientes, solicitudes de Invitado y privacidad, sesiones, eventos y archivos demo deben estar ausentes del estado inicial. Los eventos generados por la creación del administrador o el ensayo se identificarán por su origen. Los datos personales reales los cargará la Fundación una vez validado el servicio.

## Preparación realizada y pasos de recepción

1. Paquete generado desde las migraciones versionadas, con exportación de estructura sin filas y carga mínima de gestión separada de los fixtures.
2. Instalación, reintentos y fallo seguro ensayados en un segundo destino temporal. Procedencia, manifiesto y hashes incluidos.
3. Confirmar con el referente técnico de Fundación/TDT la vigencia de los países, programas, líneas e indicadores del JSON y los parámetros institucionales.
4. Fundación/TDT revisa propietarios, identidad, API, archivos y las dependencias de plataforma y adapta el esquema y los consumidores para AWS.
5. El titular configura su credencial y TDT crea/vincula el administrador con el modelo de identidad adoptado. Registrar aceptación del acceso y custodia.
6. Revisar los resultados y completar el acta con el receptor designado. TDT valida la instalación definitiva y su operación AWS.

## Recorrido técnico de recepción del código y documentación

| Control | Evidencia que se registrará |
| --- | --- |
| Acceso a fuentes | Receptor puede clonar el repositorio y consultar el SHA final. |
| Entorno reproducible | `npm ci`, `npm run check`, `npm test` y `npm run build` en el entorno de referencia, con resultados y versiones. Docker/Supabase local para pruebas de base. |
| Base inicial limpia | Procedimiento revisado y recuentos de catálogos y tablas de negocio en el destino de ensayo. |
| Administración | Alta del administrador, login, recuperación, logout y alta de coordinador explicados y probados con datos de prueba. |
| Permisos | Administrador, coordinador con/sin cobertura, cuenta desactivada, Invitado y acceso anónimo. Comprobar rechazo y conservación de datos. |
| Retirada pública | Sin secciones de cifras/multimedia en el portal; sus tres endpoints y `publicar-multimedia` devuelven 410. RPC anónimas de cifras/multimedia denegadas, catálogo institucional accesible y firma privada auditada conservada para usuarios autorizados. |
| Documentación | Receptor localiza arquitectura, configuración, Edge/RLS, manual y procedimientos de copia/recuperación. |
| Respaldo | Custodio puede obtener y abrir la copia de ensayo autorizada y ejecutar su recuperación aislada con registros de tiempo e integridad. |

## Validación posterior en AWS a cargo de Fundación/TDT

TDT registrará la versión adaptada, dominio y servicios usados y comprobará login/refresh/recuperación, roles e identidad RLS por petición, sesiones de Invitado, filtros de país, fechas, concurrencia, creación/edición de gestión, PDF, cargas interrumpidas, firma y auditoría de archivos, consentimiento y retirada pública. Las pruebas positivas y negativas se repetirán sobre el destino adaptado.

Antes de cargar datos reales se verificará instalación limpia, administrador, configuración HTTPS/cookies/CORS, correo, respaldos y restauración del entorno AWS. El cambio de producción tendrá responsables, ventana y procedimiento de reversión acordados. Fundación/TDT registra aceptación del destino y autoriza la carga de información.

La evidencia previa de recuperación Cloud del 3 de noviembre registró 49 min 20 s y once archivos íntegros. Sirve como referencia de ensayo del stack Supabase. Los tiempos y procedimientos de AWS deben medirse en su propio entorno.
