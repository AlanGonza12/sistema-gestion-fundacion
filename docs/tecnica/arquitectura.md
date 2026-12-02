# Arquitectura

**Referencia de entrega del 6 de noviembre de 2026.** El [diagrama y mapa de servicios para Fundación/TDT](../entrega-aws/servicios-y-migracion.md) describen el stack implementado sobre main `d3e9171`. La Fundación/TDT asume adaptación, migración y operación AWS tras recibir el código y documentos. El [índice de entrega](../entrega-aws/README.md) identifica los pendientes y la recepción formal.

Documento de referencia: [REQUERIMIENTOS FINAL.md](<../requerimientos/REQUERIMIENTOS FINAL.md>), revisado y aprobado por Diego el 7 de octubre de 2026: catálogo de origen de 25 historias, 102 requerimientos funcionales y 44 no funcionales. La numeración llega a RF103; RF78 está sustituido. Los identificadores históricos no equivalen al alcance vigente de entrega.

**Alcance funcional.** El sistema comprende gestión territorial, Reportes, Auditoría, Invitados y un catálogo público de productos y servicios con carrito, formulario y bandeja de cotizaciones. HU24 y RF86–RF89/RF100–RF102 definen la solicitud pública y su atención interna; HU25/RF92 distinguen estos accesos del login y la solicitud de Invitado.

**Modelo implementado.** Organización y Programa se vinculan mediante Planes y RF103 incorpora una línea opcional en la Acción. La evolución y retirada de tablas puente se documentan en las migraciones hasta 0044 y el esquema de esta candidata llega a 0060. Las descripciones de adaptación fechadas que siguen se conservan como antecedentes del diseño.

**Interfaz y publicaciones públicas.** El diseño compartido usa Lato, superficies blancas sobre `#fafafa`, morado institucional `#4c4688`, cabeceras de tabla del color de sidebar `#2f2753`, botones primarios verdes, controles de 48 px y adaptación móvil. El portal conserva contenido y catálogo institucional, acceso interno/Invitados y privacidad; se retiran las secciones públicas de cifras y multimedia. Sus tres endpoints Astro y la Edge `publicar-multimedia` responden HTTP 410 sin consultar ni firmar. `0060_retirar_publicaciones_anonimas.sql` revoca las consultas anónimas, sin borrar datos ni cambiar la firma privada auditada. Véanse [contratos vigentes](contratos-visibilidad.md) y [servicios](entrega-aws/servicios-y-migracion.md). La presencia de esta migración en fuentes no acredita su aplicación en Cloud.

## Estilo

Monolito modular por capas, con renderizado en servidor y almacenamiento de objetos separado.

El equipo universitario desarrolló un monolito modular con servicios externos para identidad, archivos y correo. Fundación/TDT queda a cargo de la adaptación y operación institucional en AWS.

## Capas

```
Sitio público institucional          RF92-RF95 · prerenderizado, sin datos personales
        │
Plataforma de gestión                Astro SSR + islas React
        │
Astro Actions / endpoints            capa HTTP delgada, sin lógica de negocio
        │
src/modules/                         lógica de negocio, un módulo por dominio
        │
PostgreSQL + RLS      ·      Object Storage
        │
Edge Functions HTTP  ·  Resend (correo transaccional)
```

La dependencia va siempre hacia abajo. Un componente no consulta la base de datos; una página no valida reglas de negocio; un módulo no conoce la petición HTTP.

## Módulos por dominio

Cada módulo contiene `schemas.ts` (Zod), `queries.ts` (lectura) y `mutations.ts` (escritura). El esquema es la única fuente de validación: lo usan el formulario, la Action y los tipos.

| Módulo | Cubre | Requerimientos |
|---|---|---|
| `auth` | Inicio y cierre de sesión, restablecimiento de contraseña, bloqueo por intentos fallidos | RF01, RF02 · RNF4 |
| `usuarios` | Cuentas de Coordinador, roles, cuenta única de Administrador | RF03, RF05, RF68 |
| `paises` | Nodos territoriales, código telefónico, zona horaria | RF04 |
| `coberturas-temporales` | Otorgamiento, extensión, revocación y caducidad automática | RF06-RF08, RF66, RF67 |
| `invitados` | Solicitud, aprobación, enlace de un solo uso, revocación | RF09-RF12, RF69 |
| `visibilidad` | Matriz de visibilidad por rol, aplicada en servidor | RF70, RF91, RF93 |
| `programas` | Catálogo global de FGE, estado activo/cerrado e imagen; independiente de países y Organizaciones | RF13-RF15, RF71, RF73 |
| `lineas-accion` | Catálogo de líneas de cada Programa y su resultado esperado; archivo con conservación de referencias y lectura para el selector opcional de Acciones | RF72, RF103 |
| `organizaciones` | Ficha, contactos con titular, objetivos acordados y archivo histórico; consulta y filtro de Programas mediante los Planes de la Organización | RF20-RF26, RF33, RF75 |
| `diagnosticos` | Diagnóstico como registro independiente, raciones con periodicidad, versiones | RF27, RF28, RF76 |
| `legal` | Personalidad jurídica, documentos PDF, estados del expediente | RF29-RF32, RF77 |
| `planes` | Vínculo obligatorio Organización–Programa, múltiples intervenciones para la misma combinación y porcentaje de avance; sin asociación directa previa ni selección de líneas | RF34-RF36, RF74, RF79 |
| `acciones` | Acciones del Plan, estados asignables, condición Vencida y urgencia; referencia opcional a una línea del Programa del Plan | RF37-RF40, RF80, RF90, RF103 |
| `actas` | Actas de reunión, asistentes internos y externos, historial | RF41, RF42, RF81 |
| `compromisos` | Acuerdos, responsable, fecha límite, destacado de vencidos | RF43-RF45, RF82 |
| `evidencias` | Adjuntos, consentimiento, marca de publicable | RF46-RF48, RF83, RF84 |
| `indicadores` | Catálogo cerrado, meta y resultado | RF49-RF51, RF85 |
| `donaciones` | Donante, clasificación, valorización, estados, respaldos | RF52-RF56 |
| `cotizaciones` | Catálogo público, carrito, solicitud, aviso por correo y bandeja interna con estados y permisos territoriales | RF86-RF89, RF100-RF102 |
| `seguimiento` | Dashboard, listados de próximas a vencer y vencidas | RF16, RF17, RF57-RF60 |
| `reportes` | Filtros, consolidación, exportación PDF, versión agregada | RF61-RF63, RF91 |
| `auditoria` | Consulta filtrable del historial; los triggers registran también los cambios de la línea opcional de una Acción | RF64, RF65, RF96, RF97, RF103 |
| `consentimientos` | Declaración de consentimiento y solicitudes sobre datos personales | RF98, RF99 |

## Modelo de dominio

El modelo objetivo mantiene **Organización ← Plan de Intervención → Programa Institucional**. Los Programas y sus líneas son globales. Los Planes materializan cada intervención sobre una Organización y contienen las Acciones concretas.

```mermaid
flowchart LR
    Organizacion["Organización"] -->|"Tiene Planes"| Plan["Plan de Intervención"]
    Plan -->|"Un Programa obligatorio"| Programa["Programa global de FGE"]
    Programa -->|"Define sus líneas"| Linea["Línea de acción"]
    Plan -->|"Contiene Acciones"| Accion["Acción"]
    Accion -.->|"Una línea opcional · RF103"| Linea
```

| Relación | Cardinalidad y regla |
|---|---|
| Organización–Plan | Una Organización puede tener cero o muchos Planes. Cada Plan tiene exactamente una Organización. |
| Programa–Plan | Un Programa puede participar en cero o muchos Planes de distintas Organizaciones. Cada Plan tiene exactamente un Programa. |
| Programa–Línea de acción | El Programa agrupa sus líneas. Cada línea pertenece a exactamente un Programa. |
| Plan–Acción | Un Plan puede tener cero o muchas Acciones; cada Acción pertenece a exactamente un Plan. |
| Línea de acción–Acción | Cada Acción puede referenciar cero o una línea; una línea puede estar referenciada por muchas Acciones. La línea debe pertenecer al Programa del Plan. |

La combinación Organización–Programa no es única en `planes`: admite Planes distintos para intervenciones distintas. El catálogo de Programas puede consultarse sin elegir un país ni una Organización. La ruta País → Organización → Programa → Plan → Acción expresa contexto de navegación, no una asociación directa entre Organización y Programa.

HU13/RF33 consultan Programas mediante los Planes existentes. HU14/RF34 crean el Plan seleccionando Organización y Programa, sin una vinculación previa. RF103 añade una referencia opcional desde la Acción; no introduce una selección de líneas por Organización o por Plan ni genera Acciones automáticamente.

## Siete decisiones estructurales

### 1. El aislamiento por país vive en la base de datos

Las entidades de gestión territorial llevan `pais_id`; el Plan lo obtiene de la Organización y la Acción de su Plan. Los catálogos globales `programas` y `lineas_accion` no pertenecen a un país. Sus escrituras siguen reservadas al Administrador. Las políticas RLS de PostgreSQL deciden qué filas puede escribir cada usuario. El aislamiento es sobre la **escritura**: un Coordinador lee todos los países (RF05c, HU08) pero solo modifica el suyo o uno con cobertura vigente, y eso se cumple aunque la aplicación tenga un error (RNF38). El Invitado lee también, acotado por la matriz de visibilidad, y no escribe nunca.

La cobertura temporal (HU04) se resuelve con una tabla, no con condicionales en el código:

```sql
cobertura_temporal(
  id, coordinador_id, pais_id, motivo,
  desde date, hasta date,
  hasta_anterior date,        -- conserva la fecha previa al extender (RF66)
  revocada_en timestamptz,    -- revocación anticipada (RF66)
  otorgada_por
)
```

Tres funciones `SECURITY DEFINER` resuelven el acceso y todas las políticas las invocan: `es_administrador()`, `puede_leer_pais(pais_id)` y `puede_escribir_pais(pais_id)`. La de escritura pregunta: ¿el país es el suyo, **o** tiene una cobertura vigente hoy en la fecha local de ese país? El permiso caduca solo al vencer, sin tarea programada ni intervención manual (RF07). Extender es registrar una fecha nueva conservando la anterior; revocar es marcar `revocada_en`. Nunca se comparten credenciales (RF67).

### 2. Estado y urgencia son ejes independientes

| Campo | Origen |
|---|---|
| `estado` | lo asigna la persona. Cuatro valores: No iniciada, En desarrollo, Cancelada, Cumplida (RF38) |
| `fecha_termino` | lo asigna la persona |
| **urgencia** | **calculada** en cada consulta, nunca almacenada (RF59) |
| **Vencida** | **derivada** de la fecha, no asignable (RF80) |

Verde sobre 15 días, amarillo entre 15 y 6, rojo con 5 o menos y después de vencer (RF58, RF59).

El documento eliminó el estado «Atrasada» porque mezclaba ambos ejes: permitía marcar como atrasada una acción que vencía dentro de un mes. Implementado y probado en `src/modules/acciones/urgencia.ts`.

### 3. La auditoría se escribe con triggers, no desde la aplicación

RF64 enumera las operaciones que deben quedar registradas. Se implementan con triggers en PostgreSQL sobre las tablas de gestión, de modo que ninguna ruta pueda saltárselos por omisión.

RF96 exige que los registros sean inmutables: la tabla de auditoría no concede `UPDATE` ni `DELETE` a ningún rol, incluido el Administrador. RF97 delimita el alcance: no se registran las consultas de listados, sí el acceso a documentos con datos personales.

Para RF103 se reutilizará el trigger de auditoría ya instalado sobre `acciones` (`0017_triggers_auditoria.sql`). La función de `0013_auditoria.sql` guarda la fila anterior y la nueva como JSON, por lo que podrá capturar los cambios de `linea_accion_id` al añadirlo al esquema. Añadir, cambiar o quitar esa referencia deberá dejar evidencia; las pruebas de la adaptación comprobarán ese comportamiento. No se duplicará el registro desde la Action ni se alterará la inmutabilidad de RF96.

### 4. Las fechas límite son DATE, nunca TIMESTAMP

Con tres países en husos distintos, guardar un vencimiento como instante desplaza el cálculo un día según quién consulte. `fecha_termino` y `fecha_limite` se declaran `date`; los registros de auditoría sí conservan fecha, hora y zona (RNF30).

Una prueba unitaria cubre este caso concreto en `urgencia.test.ts`.

### 5. La visibilidad se decide en el servidor

La tabla de visibilidad por rol del documento está traducida a `src/modules/visibilidad/matriz.ts`. RF70 exige que la restricción se mantenga aunque la petición llegue fuera de la interfaz, por eso la matriz se consulta al serializar, no al pintar.

La matriz no reemplaza a RLS: decide qué campos se envían al cliente. Una fila que el rol no deba ver no debería llegar siquiera desde la base de datos.

### 6. Catálogo público, carrito y cotización

El visitante consulta productos y servicios en `/cotizacion`, prepara una selección en `/cotizacion/carrito` y envía sus datos desde `/cotizacion/solicitud`. El carrito se conserva en el navegador y cada solicitud reúne productos de un mismo país. La validación y el registro se ejecutan mediante RPC.

El recorrido público de cotización está separado del acceso a la plataforma interna (RF86, RF92). No requiere cuenta ni credenciales. La portada ofrece **Ver catálogo y cotizar** junto a gestión e Invitados; la navegación y el pie público incluyen **Catálogo y cotizaciones**.

```
Recorridos públicos
   ├── Plataforma interna   →  /login
   ├── Acceso como Invitado →  /solicitar-acceso
   └── Cotización          →  /cotizacion → /cotizacion/carrito → /cotizacion/solicitud
```

El catálogo consulta productos de Organizaciones activas (RF88). El envío registra la solicitud y su detalle antes de intentar, de forma independiente, el aviso al destinatario configurado del país y el acuse al solicitante (RF89, RF100). La confirmación muestra la referencia y el resultado del acuse; un fallo de correo no revierte el registro. Administrador y Coordinador disponen del enlace **Cotizaciones** en su menú interno. El solicitante no obtiene una sesión ni permisos de gestión (RF102). La configuración y validación de correo se detallan en [servicios y migración](../entrega-aws/servicios-y-migracion.md#catálogo-carrito-y-solicitudes-de-cotización).

El alcance está deliberadamente acotado: sin pasarela de pago, sin cálculo de despacho y sin seguimiento de pedidos (RF101).

### 7. La línea opcional debe conservar la integridad del Plan y del historial

**Antecedente del diseño de adaptación, ya implementado en 0035/0044.** El texto siguiente conserva las reglas que guiaron RF103; no representa trabajo pendiente. RF103 se representará mediante `acciones.linea_accion_id`, de tipo UUID y nullable. `NULL` significa que la Acción no tiene una línea asignada. Las Acciones existentes conservarán `NULL`: no se deduce una línea desde las antiguas asociaciones de la Organización.

La referencia usará una clave foránea a `lineas_accion.id` con `ON DELETE RESTRICT`, más un índice sobre `acciones.linea_accion_id`. La clave impide referenciar una línea inexistente y borrar físicamente una línea utilizada. El archivado conserva la fila mediante `eliminado_en` y las referencias anteriores. [Referencia de PostgreSQL sobre claves foráneas](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK).

La clave foránea por sí sola no comprueba el Programa. El módulo de Acciones y PostgreSQL deberán validar la regla `lineas_accion.programa_id = planes.programa_id`, recorriendo el Plan de la Acción. Un trigger de integridad protegerá esta regla en la base, también frente a escrituras directas. La comprobación debe mantener la coherencia ante escrituras concurrentes; las pruebas de la adaptación verificarán esa situación. No se añadirá un Programa independiente a la Acción: se obtiene de su Plan.

Reglas de creación y edición:

- Una Acción puede crearse sin línea, conservando los demás campos obligatorios de RF37.
- Al añadir o cambiar una línea, debe pertenecer al Programa del Plan y no estar archivada. El selector ofrece las líneas disponibles de ese Programa; la validación del servidor y de la base sigue siendo obligatoria.
- Si una Acción ya referencia una línea archivada, consultar o editar otros campos mantiene esa referencia. Conservarla no es una nueva asignación.
- Añadir, cambiar o quitar la referencia requiere los permisos de edición existentes y genera auditoría. El control de concurrencia optimista de la Acción continúa vigente.
- La consulta del detalle recupera la línea histórica referenciada aunque esté archivada; el selector para nuevas asignaciones la excluye. La selección no modifica los estados, las fechas ni el cálculo de avance de RF36.

**Cambio de Programa del Plan:** si el nuevo Programa deja Acciones con líneas incompatibles, se debe rechazar el cambio tanto en el módulo como en la base. Antes de cambiarlo se deben quitar explícitamente las referencias incompatibles; después podrán asignarse líneas del nuevo Programa. Cada edición conserva su auditoría. No se limpian ni reasignan referencias automáticamente. Esta protección no implica que ya exista un formulario de cambio de Programa: rige cualquier operación que intente realizarlo.

## Archivos

La base de datos guarda solo metadatos; el binario vive en Storage.

- Subida **directa desde el navegador** con URL firmada. Vercel limita el cuerpo de petición serverless a ~4,5 MB: una imagen de 10 MB (RNF18) o un video de 50 MB (RNF36) no pueden pasar por el servidor.
- Compresión en el dispositivo antes de enviar, no en el servidor: WebP para imágenes (RNF19), MP4 H.264 para video (RNF37).
- Documentos con datos personales cifrados en reposo y entregados mediante URL firmada de hasta 5 minutos (RNF39). Sesión, origen y permiso se verifican antes de emitirla; una URL ya emitida puede usarse hasta expirar aunque luego se cierre sesión. Se deniegan nuevas firmas sin autorización.
- Borrado lógico en toda entidad con dependencias (RNF26). Las Organizaciones pasan a estado Histórico conservando su historial completo (RF26).
- Cada Evidencia con personas identificables conserva consentimiento (RF83, RF98) y el campo histórico publicable (RF84). Estos campos no habilitan difusión en el portal: las rutas públicas de cifras/multimedia y su firma están retiradas con HTTP 410, y 0060 deniega las RPC anónimas. La consulta interna y la firma privada auditada conservan sus permisos. Las firmas emitidas por una versión pública anterior pueden servir hasta expirar.
- Una carga interrumpida, cancelada o fallida no confirma metadatos ni conserva objetos truncados; las pruebas inspeccionan Storage y verifican limpieza del intento incompleto y reintento sin duplicados.
- El bucket privado `evidencias` utiliza `<pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>`, con país/Organización derivados del origen autorizado. La RLS de metadatos no sustituye las políticas de `storage.objects`.

## Antecedente: esquema previo a la adaptación RF103

Este bloque describe la inspección y el plan anteriores a 0035/0044. Las tablas puente ya se retiraron y `acciones.linea_accion_id` está implementada; el estado vigente se consulta en [el esquema](esquema-base-datos.md). Se conserva el análisis histórico para explicar la migración, sin prescribir su repetición.

### Estado inspeccionado al planificar la adaptación

El esquema ya contiene `planes.organizacion_id` y `planes.programa_id` (`0005_planes_acciones.sql`). `0003_organizaciones.sql` también creó `organizacion_programa` y `organizacion_linea_accion`; siguen presentes en las migraciones y en el código actual. `acciones` todavía no tiene `linea_accion_id`.

La creación y las opciones de Plan en `src/modules/planes/` exigen actualmente la vinculación directa Organización–Programa. El filtro por Programa de `src/modules/organizaciones/queries.ts` consulta `organizacion_programa`. Las Actions y funciones de vinculación (`src/actions/asociaciones-programas.ts` y `0024_programas_institucionales.sql`) implementan el comportamiento anterior de RF33/RF78. Estas piezas deben adaptarse; no se consideran conformes al nuevo modelo solo por existir en el repositorio.

### Esquema objetivo de las relaciones

| Tabla | Relación relevante | Adaptación |
|---|---|---|
| `organizaciones` | País propio y Planes de intervención | Se mantiene la entidad; sus Programas relacionados se obtienen desde Planes. |
| `programas` | Catálogo global, estado activo/cerrado y líneas propias | Se mantiene el cierre de RF14/RF15. No se vincula directamente a una Organización. |
| `lineas_accion` | `programa_id` obligatorio; archivado mediante `eliminado_en` | Conserva resultado esperado y referencias históricas de Acciones. |
| `planes` | `organizacion_id` y `programa_id` obligatorios; `pais_id` derivado de la Organización | Retirar la exigencia de asociación previa. Admitir varios Planes de la misma Organización y Programa. |
| `acciones` | `plan_id` obligatorio y `pais_id` derivado del Plan | Añadir `linea_accion_id UUID NULL`, clave foránea con `ON DELETE RESTRICT`, índice y validaciones de RF103. |
| `organizacion_programa` / `organizacion_linea_accion` | Asociaciones del modelo anterior | Retirar del esquema objetivo mediante una migración adicional, después de revisar sus datos y dependencias. |

Los demás dominios conservan sus esquemas: acceso y coberturas, diagnóstico, expediente legal, actas, compromisos, evidencias, indicadores, donaciones, cotizaciones, invitados y auditoría. Esta revisión no redefine sus relaciones.

### Consultas y formularios que deben adaptarse

- **Programas de una Organización y filtro por Programa:** consultar `planes` y sus Programas, respetando los permisos y los antecedentes históricos consultables. No usar las tablas de asociación directa ni exigir un Plan previo para mostrar el catálogo global.
- **Nuevo Plan:** seleccionar una Organización activa sobre la que se tenga permiso y un Programa activo del catálogo global. Eliminar la comprobación de vinculación previa. No añadir una selección de líneas al Plan.
- **Nueva Acción o edición:** ofrecer la línea opcional del Programa de su Plan, conservar las referencias archivadas en el detalle y validar las nuevas asignaciones conforme a la decisión 7. El esquema Zod sigue siendo compartido entre formulario y servidor; las Actions delegan en los módulos.

### Migración adicional pendiente

El bloque RF103 se entrega en Sprint 3 mediante migraciones incrementales. La 0034 del PR #11 aporta seguridad de otros dominios; el PR sigue pendiente de integración y ejecución comprobada. Diego reserva la 0035 aditiva para columna/FK/índice/integridad; Salas adapta RLS en archivos separados. Diego retira asociaciones mediante SQL posterior con número libre solo tras adaptar consumidores y tratar sus datos. Se conservan las migraciones anteriores; este documento no crea ni ejecuta SQL ni acredita que el remoto esté vacío.

Antes de retirar las tablas anteriores, se deberán inventariar sus datos y las funciones, políticas, triggers, consultas y pruebas que dependen de ellas. El repo define Organizaciones y asociaciones ficticias en `supabase/seed.sql` y en `scripts/seed-volumen.sql`; los datos ingresados manualmente en cada entorno requieren revisión. No se crean Planes ni se asignan líneas automáticamente para justificar o transformar asociaciones antiguas. Si aparecen datos cuyo tratamiento no esté definido, se conserva el antecedente y se acuerda su tratamiento antes de retirarlo.

La adaptación deberá incluir la columna opcional, las restricciones e índices, las validaciones de integridad y el bloqueo de cambios incompatibles de Programa. También deberá ajustar las funciones de vinculación retiradas, los datos semilla, la carga de volumen y las pruebas. Las Acciones existentes quedan sin línea asignada.

La verificación local deberá cubrir: creación sin asociación previa, múltiples Planes de la misma combinación, consultas mediante Planes, Acción sin línea, línea del Programa correcto, rechazo de líneas de otro Programa o archivadas en nuevas asignaciones, conservación histórica, auditoría y bloqueo del cambio incompatible de Programa. Se deberá comprobar también la integridad ante escrituras concurrentes y el aislamiento territorial. Al cambiar el esquema se regenerarán los tipos TypeScript. El despliegue remoto se tratará después con su historial real comprobado.

Las pruebas pgTAP de cada política se mantienen junto al cambio correspondiente (RNF44). Revalidación y titularidad están asignadas en Fase/Sprint 3 de fases.md y planificacion-jira.md, y se repiten en Sprint 6.

## Fases

| Fase | Contenido | Requerimientos principales |
|---|---|---|
| 0. Base | Esquema, RLS, pruebas pgTAP, autenticación, roles, cuenta única de Administrador, trigger de auditoría | RF01-RF08, RF64, RF66-RF68, RF96 |
| 1. Jerarquía | Catálogo global de Programas, Organizaciones y Planes; navegación y búsqueda. La consulta de RF33 se adapta al vínculo mediante Planes | RF13-RF15, RF18-RF26, RF33-RF36, RF71-RF75, RF79 |
| 2. Terreno | Diagnóstico, expediente legal, acciones, actas, compromisos, autoguardado | RF27-RF32, RF37-RF45, RF76, RF77, RF80-RF82 |
| 3. Adaptación y Evidencias | Modelo mediante Planes/RF103, subida directa, acceso auditado, consentimiento, publicación, indicadores y donaciones | RF103; revalidación RF19-RF21, RF33-RF34; RF46-RF56, RF83-RF85, RF97-RF99 · RNF39 |
| 4. Visualización y PDF técnico | Dashboard, urgencia en memoria, seguimiento, compilador y generador PDF real para medir RNF17 | RF16, RF17, RF57-RF60, RF90 · RNF14-RNF17 |
| 5. Cierre | Reportes, sitio institucional, acceso de Invitado, auditoría consultable y entrega; el trabajo comercial original se conserva como historial en `fases.md` | RF09-RF12, RF61-RF63, RF65, RF69, RF70, RF91-RF95 con RF92 ajustado |

La Fase 6 (Sprint 6, 26–30 de octubre) revalida el alcance vigente de Fases 0–5 sin nuevas funcionalidades: candidata Cloud y recuperación de acceso, consistencia de gestión, integridad/RLS, rendimiento p95, navegadores, privacidad/revocación, respaldo/restauración y documentación. Su decisión final es H6-CIERRE; el 2–6 de noviembre queda como margen de estabilización.

La Fase 0 se construye completa antes de la primera pantalla. Si el aislamiento por país no está probado, nada de lo demás vale.

El detalle de requerimientos, gates y titularidad por archivo está en [fases.md](../proyecto/fases.md); las tareas del equipo se consultan en [Jira](https://proyecto-fge.atlassian.net). La asignación distingue estructura RF103 de Diego, seguridad de Salas, compilación de Alan, generación PDF de Pablo y contrato visual de José.

**Implementación pendiente, asignación acordada:** RF78 está sustituido. RF103 y las adaptaciones de RF19-RF21/RF33-RF34 se implementan y validan en Sprint 3, con regresión final en Sprint 6. No se consideran implementadas por este cambio documental ni aceptadas retroactivamente por Gates 0–2.

## Fuera de alcance

- Aplicaciones nativas Android e iOS. La solución es una web responsive instalable como PWA (RNF40).
- Avisos por correo ante vencimientos próximos. Se conversaron con FGE en la primera reunión y no forman parte del documento entregado; requieren confirmación antes de incorporarse.
- Gestión contable, remuneraciones y facturación.
- Firma electrónica avanzada de documentos legales.
- Pagos en línea, cálculo de despacho y seguimiento de pedidos. El módulo comercial se limita al catálogo, carrito, solicitud de cotización y atención por el personal autorizado (RF101).
