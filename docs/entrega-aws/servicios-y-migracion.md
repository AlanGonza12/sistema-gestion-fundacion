# Arquitectura y servicios para la migración

Este inventario describe los contratos de aplicación y servicios, incluida la migración 0060, que Fundación/TDT debe conservar y adaptar. La presencia del SQL y los handlers en las fuentes no acredita su publicación en un destino.

## Arquitectura actual

```mermaid
flowchart TD
  U["Navegador y PWA"] --> W["Vercel · Astro SSR y React"]
  W --> A["Supabase Auth"]
  W --> P["API PostgREST y RPC"]
  W --> F["Edge Functions"]
  W --> S["Supabase Storage"]
  W --> M["Resend · invitaciones y cotizaciones"]
  P --> D["PostgreSQL · RLS, triggers y restricciones"]
  F --> A
  F --> P
  F --> S
  G["GitHub Actions"] --> W
  G --> B["Respaldo PostgreSQL y objetos cifrado"]
  D --> B
  S --> B
```

Astro usa `output: server` con adaptador Vercel. El sitio combina páginas prerenderizadas, consulta dinámica del catálogo institucional y catálogo comercial con carrito y formulario de cotización; no consume cifras de gestión ni multimedia pública. Las operaciones con identidad se ejecutan desde servidor con sesión en cookies HttpOnly. La PWA ofrece instalación y una pantalla offline sin datos privados. Las actualizaciones de base y Storage tienen autorización en PostgreSQL y sus APIs.

## Fronteras que requieren adaptación

| Dependencia actual | Fuentes principales | Trabajo de Fundación/TDT |
| --- | --- | --- |
| Astro SSR en Vercel | `astro.config.mjs`, `src/actions/`, `src/pages/api/`, `src/middleware.ts` | Elegir ejecución Node.js, adaptar el adaptador y el empaquetado, proxy HTTPS, variables y dominio. Conservar Actions, cookies, peticiones multipart, descargas PDF y rutas dinámicas. |
| Supabase Auth y sesión | `src/modules/auth/`, `src/lib/supabase/server.ts`, `src/middleware.ts`, `supabase/migrations/0019_crear_coordinador.sql` | Reemplazar proveedor y flujos de login, refresh, recuperación y alta de coordinador. Vincular identidad con perfiles y conservar desactivación, bloqueo, roles y auditoría. |
| PostgREST y supabase-js | `src/modules/**/queries.ts`, `mutations.ts`, `src/modules/invitados/persistencia.ts` | Definir API, contratos de consulta y llamadas RPC. Conservar sesión de base por petición y aislamiento entre usuarios al reutilizar conexiones. |
| PostgreSQL | `supabase/migrations/`, `src/types/database.types.ts`, `supabase/tests/` | Revisar versión, extensiones, roles SQL, permisos y esquemas dependientes de Supabase. Mantener restricciones, triggers, concurrencia optimista y funciones de negocio. |
| Storage y firmas | `src/modules/evidencias/`, `src/actions/legal.ts`, `src/lib/storage-privado.ts`, `src/modules/programas/mutations.ts` | Definir almacenamiento y firma, límites, MIME, CORS y rutas. Adaptar consumidores que esperan rutas de Supabase y sus validaciones de origen. |
| Invitados | `src/modules/invitados/`, migraciones desde 0048 | Mantener enlace de un uso, sesión opaca, proyección limitada, revocación y correo idempotente. El acceso usa RPC y contexto propio. |
| Resend | `src/modules/invitados/correo.ts`, `src/modules/cotizaciones/correo.ts` | Configurar cuenta, remitente y DNS institucional. Conservar los envíos idempotentes y verificar invitaciones, avisos de cotización al destinatario del país y acuses al solicitante. |
| GitHub Actions | `.github/workflows/` | Mantener plataforma. Cambiar publicación Vercel, conexiones y respaldos Supabase por los del destino cuando corresponda. Resolver el cron de actividad de la demo por separado. |

La elección de servicios AWS corresponde a TDT. Un cambio de proveedor de identidad requiere una decisión sobre la equivalencia entre el identificador de identidad y `public.perfiles.id`, que hoy referencia `auth.users`. Las funciones `auth.uid()`, el contexto JWT, los roles `anon/authenticated/service_role`, las tablas de `auth/storage` y las funciones auxiliares de Storage se deben revisar expresamente.

El mapa de portabilidad incluye la RPC `crear_coordinador`, que crea registros en `auth.users` y `auth.identities`. Un proveedor de identidad externo necesitará otra implementación de esa operación y pruebas de consistencia ante errores o reintentos.

## Contratos de las Edge Functions

Se conservan tres rutas en `supabase/config.toml`, con `verify_jwt=false`: dos funciones operativas con autorización en su handler y una ruta retirada. Fundación/TDT debe conservar tanto los controles privados como el rechazo de publicación anónima; no reactivar el contrato público histórico.

| Función | Entrada y resultado | Autorización, efectos y adaptación |
| --- | --- | --- |
| `auth-login` | POST con `email` y `password`. Devuelve access y refresh token tras validar. | Consulta `estado_bloqueo_login`, autentica en Auth, exige perfil activo y ejecuta `registrar_login_fallido` o `registrar_login_exitoso`. Mantener mensajes genéricos, bloqueo y registro de contexto. Fuentes en `supabase/functions/auth-login/index.ts` y `src/modules/auth/session.ts`. |
| `firmar-documento` | POST con `id`, `tipo=evidencia\|legal` y Bearer del usuario. Devuelve `rutaFirmada` y `venceEn`. | Valida el JWT contra Auth y ejecuta `preparar_acceso_evidencia` o `preparar_descarga_documento_legal` con la identidad del solicitante. Luego firma usando privilegios de servicio. Evidencias 300 s, legal 60 s. Conservar autorización y auditoría previas. |
| `publicar-multimedia` — retirada | Cualquier método devuelve HTTP **410**, JSON `{"error":"Recurso no disponible en el sitio público"}` y cabeceras `no-store`. | El handler no valida identidades, no lee variables, no consulta RPC/Storage y no emite firmas. No necesita claves privilegiadas. Se conserva la ruta para cerrar invocaciones directas al servicio; `verify_jwt=false` permite devolver el rechazo sin exigir una sesión. |

La firma **privada** valida método y formato y usa respuestas sin caché. `src/lib/storage-privado.ts` comprueba dominio y prefijos del endpoint Supabase. Una URL de otro proveedor requiere adaptar ese consumidor junto con `firmar-documento`. La retirada pública no cambia sus permisos, auditoría ni TTL. Una firma pública emitida por una versión anterior puede servir hasta expirar; HTTP 410 impide nuevas firmas, no invalida retroactivamente los tokens anteriores.

### Rutas HTTP públicas y migración 0060

| Ruta | Contrato vigente |
| --- | --- |
| `GET /api/publico/institucional` | Mantiene la proyección limitada de Programas y Líneas institucionales activos mediante `catalogo_institucional_publico`. Sin caché; no es catálogo comercial. |
| `/api/publico/cifras` | HTTP 410 para todos los métodos, sin consultas de datos. |
| `/api/publico/multimedia` | HTTP 410 para todos los métodos, sin consultas de datos. |
| `/api/publico/multimedia/[id]/firma` | HTTP 410 para todos los métodos, sin firma ni acceso a Storage. |

`0060_retirar_publicaciones_anonimas.sql` revoca `EXECUTE` de `cifras_publicas()` y `listar_multimedia_publica(uuid, integer)` a `PUBLIC` y `anon`; reafirma la denegación de `preparar_acceso_evidencia_publica(uuid)` a `PUBLIC`, `anon` y `authenticated`. Las funciones históricas permanecen en el esquema y las dos primeras conservan su acceso autenticado existente. No se borran registros, consentimientos ni objetos. El catálogo institucional, las consultas limitadas de Invitados y la firma privada auditada continúan bajo sus autorizaciones propias. En una adaptación o restauración se debe comprobar también el rechazo directo por RPC, no solo la ausencia de enlaces en la portada.

## Alcance de las políticas RLS y privilegios

| Área | Tablas y objetos afectados | Regla que debe conservarse |
| --- | --- | --- |
| Identidad y administración | `perfiles`, `paises`, `cobertura_temporal`, funciones de contexto | Roles de administrador/coordinador, cuentas activas y cobertura vigente. Consulta multipaís para personal activo y escritura en país autorizado. |
| Gestión territorial | Organizaciones, diagnóstico e historial, Planes, Acciones, Actas, asistentes, Compromisos, Donaciones, Evidencias, consentimientos e indicadores relacionados | Herencia de país y autorización efectiva en base, con consistencia de Organización–Plan–Programa y línea opcional de Acción. Revisar políticas y RPC conjuntamente. |
| Documentos y objetos | Expediente/documentos legales, `storage.objects`, buckets y RPC de acceso | Firma auditada por solicitante, ruta autorizada y privacidad de archivos. Listar metadatos y abrir un archivo tienen efectos de auditoría diferentes. |
| Invitados y sitio público | Solicitudes y accesos de Invitado, catálogo institucional y funciones históricas de publicación | Mantener contexto opaco y consulta limitada de Invitado, catálogo institucional público y denegación anónima de cifras/multimedia de 0060. Los flags de consentimiento/publicable no habilitan publicación en el portal. |
| Auditoría, privacidad y seguridad | `auditoria`, solicitudes de datos personales, intentos/eventos de acceso | Auditoría por triggers/RPC, permisos restringidos de lectura y gestión, bloqueo de login. |
| Catálogo y cotizaciones | `productos_cotizacion`, `solicitudes_cotizacion`, `solicitudes_cotizacion_detalle` y sus RPC | Catálogo limitado de productos activos de Organizaciones activas, carrito de un solo país y registro público sin crear sesión. Consulta interna para Administrador y Coordinador; listado del Coordinador limitado a su país y actualización sujeta al permiso de escritura territorial. |

El catálogo exacto de nombres y definiciones está en las migraciones y [el esquema](../tecnica/esquema-base-datos.md). En el ensayo del destino se deben contrastar políticas, privilegios de tablas y funciones, propietarios, SECURITY DEFINER y search_path. El contexto de RLS debe proceder de una identidad validada por el servidor.

## Catálogo, carrito y solicitudes de cotización

`/cotizacion` consulta `listar_productos_cotizacion` mediante el cliente público. El visitante filtra por país y añade productos al carrito, conservado en `localStorage` con la clave `fge-cotizacion-cart-v1`. `/cotizacion/carrito` permite cambiar cantidades, quitar productos y vaciar la selección. `/cotizacion/solicitud` registra el país, nombre, correo y mensaje obligatorios y el teléfono opcional. El servidor valida entre 1 y 50 líneas, cantidades enteras de 1 a 10.000 y pertenencia al mismo país mediante `solicitar_cotizacion_carrito`.

`/cotizacion/productos/[id]` muestra el detalle de un producto disponible mediante la misma proyección pública. Los identificadores inválidos o no disponibles responden 404; un fallo del servicio responde 503. Catálogo y detalle utilizan la imagen de muestra compartida `public/images/producto-placeholder.svg`. El seed local prepara cinco productos ficticios, **Producto 1** a **Producto 5**, repartidos entre Chile, Argentina y Uruguay; estos ejemplos no son el catálogo operativo de la Fundación.

El registro conserva la solicitud y su detalle antes de intentar dos envíos independientes por Resend: aviso al destinatario del país y acuse al correo del solicitante. `COTIZACIONES_DESTINATARIOS` asigna cada código de país a un correo. Las claves de idempotencia son `cotizaciones/<id>` para el aviso y `cotizaciones/<id>/acuse` para el acuse. Las dos entradas de registro, `solicitar` y `solicitarCarrito`, aplican este comportamiento. Cada envío informa `enviado`, `no_configurado` o `fallido`; los resultados se devuelven como `estadoCorreo` y `estadoAcuse`. Si falta el destinatario del país pero Resend y el remitente están configurados, el acuse se intenta igualmente. Un fallo de correo no elimina la solicitud ni impide intentar el otro envío. La pantalla muestra la referencia y solo anuncia el envío del acuse cuando el proveedor lo confirma.

`/app/cotizaciones` exige sesión de Administrador o Coordinador y consume `listar_cotizaciones` y `actualizar_cotizacion`. Los estados son `solicitada`, `en_gestion`, `cotizada`, `cerrada` y `rechazada`. Los datos personales de las solicitudes se excluyen del catálogo y del acceso de Invitados. La adaptación AWS debe conservar estas proyecciones, permisos, validaciones e idempotencia.

La portada, la navegación y el pie público permiten abrir el catálogo; el menú del Administrador y Coordinador conduce a la bandeja. La carga operativa de productos requiere un procedimiento técnico autorizado: el repositorio contiene el esquema, los permisos y fixtures de prueba, pero no una pantalla de administración de productos. La configuración del entorno de entrega requiere comprobar la recepción real de ambos correos; los dobles del proveedor en Vitest no acreditan esa recepción.

## Archivos y configuración adicional

Los buckets actuales son `evidencias` y `legal` privados y `programas` público. Mantener rutas, vínculo con registros, tipo y tamaño permitido, hashes cuando se trasladen objetos y tratamiento de cargas interrumpidas. El SQL contiene metadatos de objetos y los binarios requieren un traslado independiente.

Realtime carece de consumidores `channel()` o `postgres_changes` encontrados en `src/` durante esta revisión. Las dos Edge Functions operativas se invocan por HTTP; la tercera ruta HTTP se conserva exclusivamente para responder 410. Las tareas programadas identificadas están en GitHub Actions.

Las versiones se toman del lockfile. El CI actual fija Node.js 24.15.0, Supabase CLI 2.121.0 y Vercel CLI 64.7.0. El motor local configurado es PostgreSQL 17. TDT verificará la compatibilidad de extensiones y herramientas en su destino.
