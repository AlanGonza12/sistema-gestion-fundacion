# Paquete de estructura y datos iniciales para TDT

Preparado el 6 de noviembre de 2026 a partir de las migraciones 0001–0059 de main `ff8db6d5202a5a9f2632049aa869049d0c15b45d`. El archivo `procedencia.json` identifica las fuentes y sus hashes.

El paquete proporciona una referencia ejecutable del esquema PostgreSQL de la aplicación y los datos base de gestión. Fundación/TDT adapta las dependencias de Supabase y ejecuta su instalación en AWS. La demo académica continúa en Vercel y Supabase.

La estructura exportada conserva su procedencia original hasta 0059. Las actualizaciones 0060 a 0063 se aplican en orden antes de habilitar la aplicación. El estado final restringe la publicación anónima de cifras y multimedia, protege las funciones internas y permite el catálogo comercial y la recepción de cotizaciones mediante sus RPC específicas. Los ensayos de `validacion.md` corresponden a la referencia original.

## Contenido

| Archivo | Contenido |
| --- | --- |
| `00-esquema-referencia.sql` | Tablas de aplicación, enums, funciones, índices, restricciones, triggers, RLS y privilegios de los esquemas public/private. Exportación de estructura con protección frente a un destino ya ocupado. |
| `01-politicas-storage-referencia.sql` | Once políticas de Storage que debe conservar o traducir TDT al proveedor de archivos. |
| `02-datos-iniciales.sql` | Tres países, seis programas institucionales, diecisiete líneas de acción y cinco indicadores. Transacción con validación de contenido y reintentos. |
| `03-buckets-referencia.sql` | Configuración de referencia de los buckets evidencias, legal y programas, incluidos privacidad, límites y formatos. |
| `04-verificar-instalacion.sql` | Verificación del estado inicial, RLS, buckets, trigger de indicadores y rechazo del acceso privado como anon. Se ejecuta antes de crear al administrador. |
| `05-retirar-publicaciones-anonimas.sql` | Actualización incremental 0060: revoca las consultas anónimas de cifras/multimedia y reafirma la denegación de firma pública. |
| `06-corregir-hallazgos-auditoria.sql` | Actualización incremental 0061 que retira el acceso público a funciones comerciales y refuerza funciones de trigger. |
| `07-permisos-catalogo-cotizaciones.sql` | Actualización incremental 0062: permisos de catálogo comercial y solicitudes externas, conservando las restricciones de funciones internas. |
| `08-bandeja-cotizaciones.sql` | Actualización incremental 0063: búsqueda, conteos y detalle del carrito en la bandeja interna con autorización territorial. |
| `datos-iniciales.json` | Datos base y configuración de buckets en un formato legible para la adaptación de TDT. |
| `administrador-inicial.md` | Procedimiento y decisiones para el administrador institucional. |
| `validacion.md` | Ensayos y alcance del paquete. |
| `procedencia.json`, `manifest.json`, `verificar.mjs` | Fuentes, hashes y verificador local de integridad. |

El estado inicial contiene 30 tablas de aplicación, con RLS habilitado. Los países son Chile, Argentina y Uruguay. Los programas y sus contenidos proceden de la migración institucional 0024 y los indicadores de 0008. El JSON permite revisar sus textos y valores antes de aprobarlos con la Fundación. El esquema incluye productos, solicitudes de cotización y detalle del carrito; sus tablas comienzan vacías para cargar después los productos vinculados a Organizaciones operativas.

El esquema incluye los objetos de catálogo y cotizaciones con sus permisos y validaciones. TDT conserva la consulta pública limitada y la bandeja autorizada al adaptar las rutas. La carga inicial incorpora los datos base de gestión; los productos y las solicitudes se generan con la operación del sistema.

## Dependencias que debe resolver TDT

El SQL está extraído de la arquitectura PostgreSQL/Supabase implementada. Las referencias a identidad, tablas de plataforma y políticas de archivos se deben adaptar junto con el código.

- Esquemas `auth`, `storage` y `extensions` con las funciones y tablas de plataforma utilizadas. Entre ellas, `auth.uid()`, `auth.users`, `auth.identities`, `storage.objects`, `storage.buckets` y los auxiliares de operación/ruta de Storage.
- Roles SQL `anon`, `authenticated` y `service_role`, con equivalencia de permisos y contexto de identidad definidos por TDT.
- Extensiones `unaccent` y `pgcrypto`. La creación del esquema intenta habilitarlas en `extensions`. TDT debe confirmar su disponibilidad y privilegios en el servicio elegido.
- Propietario técnico de los objetos y permisos para inicializar esquema, extensiones, privilegios y trigger. El ensayo usa `supabase_admin` en un contenedor aislado. En AWS, TDT define el propietario y revisa las funciones SECURITY DEFINER y su search_path.
- Buckets privados, firmas temporales y autorización auditada adaptados al proveedor elegido.
- Autenticación, creación del administrador y correspondencia entre identidad y `perfiles.id` según el procedimiento adjunto.

La exportación incluye el esquema de aplicación y las políticas de Storage. Los esquemas internos completos de Auth y Storage pertenecen a la plataforma de referencia. TDT proporciona o sustituye esa capa de compatibilidad.

## Orden de instalación de referencia

1. Verificar la integridad con Node.js 24 desde cualquier ubicación.

   ```bash
   node entrega/base-inicial/verificar.mjs
   ```

   En la copia ZIP extraída, ejecutar `node verificar.mjs` desde la carpeta del paquete.

2. Revisar las dependencias anteriores y disponer de un destino vacío y separado. El destinatario configura su conexión con un servicio PostgreSQL y archivo de credenciales protegido, por ejemplo PGSERVICE y PGPASSFILE.
3. Revisar el propietario con el que se ejecutará la instalación. El SQL completo de esquema va dentro de una transacción y aborta si encuentra objetos de aplicación existentes.
4. Ejecutar en orden, con el cliente psql y su conexión configurada.

   ```bash
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/00-esquema-referencia.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/01-politicas-storage-referencia.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/02-datos-iniciales.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/03-buckets-referencia.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/04-verificar-instalacion.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/05-retirar-publicaciones-anonimas.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/06-corregir-hallazgos-auditoria.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/07-permisos-catalogo-cotizaciones.sql
   psql -X -v ON_ERROR_STOP=1 -f entrega/base-inicial/08-bandeja-cotizaciones.sql
   ```

5. Confirmar el resultado y continuar con el administrador inicial y la validación del sistema adaptado.

Cada archivo es una transacción independiente. Si una etapa falla, esa etapa se revierte y el operador inspecciona el resultado antes de continuar. La carga de datos se puede repetir antes de crear usuarios o registros de negocio. El esquema y las políticas se aplican una sola vez en un destino vacío.

La carga de datos bloquea las tablas de aplicación durante su transacción, exige ausencia de registros de negocio y compara el contenido de los cuatro conjuntos de datos base. Un conflicto conserva lo que existía y provoca el rollback de esa carga. Para los indicadores, que usan claves de texto, el inicializador suspende únicamente su trigger de auditoría durante la inserción y lo habilita dentro de la misma transacción. El verificador comprueba que quede habilitado. Los demás triggers permanecen activos.

Las tres definiciones de buckets son la referencia de configuración de Supabase. TDT traduce privacidad, límites y formatos a su almacenamiento AWS y valida la configuración efectiva.

## Reproducción de la referencia

El esquema se obtuvo reconstruyendo las migraciones versionadas en un laboratorio con el seed de desarrollo deshabilitado. Se utilizó Supabase CLI 2.122.0 y la imagen PostgreSQL indicada en `procedencia.json`. El CI del proyecto sigue fijando su propia versión 2.121.0.

La exportación utilizó `pg_dump --schema-only --schema=public --schema=private --no-owner`. Se añadieron la comprobación de destino vacío, las extensiones, la transacción y la neutralización de defaults de privilegios adicionales antes de crear objetos. Las políticas de Storage se obtuvieron del catálogo PostgreSQL. Los datos base se extrajeron de esa reconstrucción y los países de las constantes versionadas.

Las fuentes publicadas se conservan en el repositorio. La adaptación de AWS y cualquier cambio posterior de esquema o catálogos requieren revisar y volver a verificar este paquete.
