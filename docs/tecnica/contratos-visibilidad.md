# Contrato de visibilidad de Fase 5

Responsable: Salas, S5-T09. Entrega inicial del 20 de octubre de 2026; integración revisada el 22 de octubre.

**Alcance de visibilidad.** El catálogo comercial y el carrito permiten solicitar cotizaciones sin sesión, mediante proyecciones públicas limitadas. La bandeja y sus datos de contacto requieren personal autorizado. Reportes, Invitados, consentimiento, Auditoría y catálogo institucional aplican sus permisos propios. Cifras y evidencias multimedia se retiran del portal público. Sus contratos históricos y DTO conservados no autorizan exposición anónima: las rutas HTTP están cerradas y 0060 retira los privilegios correspondientes.

## Contrato público vigente en la candidata

| Ruta o servicio | Resultado |
| --- | --- |
| `GET /api/publico/institucional` | Consulta pública permitida de Programas y Líneas institucionales activos mediante DTO y `catalogo_institucional_publico`, sin caché. |
| `/cotizacion` y `/cotizacion/carrito` | Catálogo comercial público mediante `listar_productos_cotizacion`, con datos limitados de productos y Organizaciones activas. El carrito contiene identificadores, cantidades y país, sin conceder permisos internos. |
| `/cotizacion/solicitud` | Formulario público de registro mediante `solicitar_cotizacion_carrito`. Valida productos, cantidades, país y contacto del solicitante en servidor. La confirmación no crea sesión. |
| `/app/cotizaciones` | Bandeja de solicitudes y contactos para Administrador o Coordinador activo. Los RPC aplican sus restricciones de consulta y escritura territorial. |
| `/api/publico/cifras` | HTTP 410 para todos los métodos, sin consultas. |
| `/api/publico/multimedia` | HTTP 410 para todos los métodos, sin consultas. |
| `/api/publico/multimedia/[id]/firma` | HTTP 410 para todos los métodos, sin firmas. |
| Edge `publicar-multimedia` | HTTP 410 directo, sin RPC, Storage, claves ni emisión de URL. |

Las respuestas retiradas usan JSON `{"error":"Recurso no disponible en el sitio público"}`, `no-store` y `nosniff`, incluso con una sesión de Administrador. `0060_retirar_publicaciones_anonimas.sql` revoca ejecución de cifras/listado multimedia a `PUBLIC` y `anon`, y la de firma pública a `PUBLIC`, `anon` y `authenticated`. El catálogo institucional, los permisos de personal/Invitados y la firma privada auditada mantienen sus contratos propios. Los consentimientos y archivos se conservan; una marca publicable no reactiva el portal. La retirada completa requiere aplicación, Edge y migración coordinadas; no se declara aplicada en Cloud por existir en esta rama.

## Responsabilidad de cada capa

1. Para personal, el middleware verifica la sesión y consulta el perfil activo; el rol proviene de `Astro.locals.rol`. Invitados usa su sesión opaca, verificada mediante RPC en cada consulta, sin crear un usuario de Auth ni un perfil de personal.
2. `exigirCategoria(rol, categoria)` rechaza categorías desconocidas o superiores al rol antes de consultar.
3. Para personal, el cliente `Astro.locals.supabase` aplica RLS y el país consultado proviene de `Astro.locals.paisActivoId`; consultarlo no altera el permiso de escritura. Invitado usa RPC que validan la sesión opaca y los filtros antes de proyectar filas, sin conceder lectura libre sobre las tablas internas.
4. Los DTO recortan las columnas y relaciones anidadas antes de emitir JSON. RLS no oculta columnas y no sustituye esta proyección.

No se aceptan roles de parámetros URL, cuerpo, localStorage ni metadatos editables del usuario. Una sesión sin perfil válido no debe convertirse en Invitado por defecto. `null` en este contrato representa únicamente al Visitante y permite las categorías públicas.

## API compartida

| Función | Uso |
| --- | --- |
| `exigirCategoria(rol, categoria)` en `matriz.ts` | Guarda para cualquier categoría. Ante rechazo lanza `VisibilidadDenegadaError`, con estado 403 y mensaje genérico. |
| `serializarRegistro(rol, categoria, datos)` en `contratos.ts` | Valida/proyecta un registro. Devuelve una copia con campos permitidos. |
| `serializarListado(rol, categoria, datos)` | Valida una página de hasta 500 registros. Una fila inválida rechaza la página completa. |
| `responderListadoVisible({ rol, categoria, consultar })` en `src/lib/visibilidad-http.ts` | Guarda antes de consultar, proyecta la página y devuelve `Response` JSON `{ datos: [...] }` sin caché. |

El adaptador responde 403 si se deniega la categoría, 503 si falla la consulta y 500 si el resultado no satisface su contrato. No devuelve detalles SQL, filas inválidas ni errores internos al cliente. Las categorías internas sin DTO compartido no tienen passthrough: cada módulo mantiene un esquema específico y aplica su guarda.

## Campos de los DTO compartidos

Los nombres son camelCase de salida, no nombres de columnas SQL. Cada dueño adapta su consulta y los valores calculados.

| Categoría | Campos permitidos | Roles |
| --- | --- | --- |
| `institucional` | `id` opcional, `nombre`, `descripcion`, `lineas` opcionales con `id`, `nombre`, `resultadoEsperado` | Todos |
| `cifras_agregadas` — DTO histórico | `pais: { id, codigo, nombre }`, `organizaciones`, `beneficiarios`, `accionesEjecutadas` | Esquema conservado; no existe una ruta pública habilitada. |
| `multimedia_publicable` — DTO histórico | `id`, `tipoArchivo` (`imagen` o `video`) | Esquema conservado; no existe una ruta pública habilitada. |
| `organizacion_identificacion` | `id`, `nombre`, `tipo`, `pais: { id, codigo, nombre }`, `region`, `comuna` | Invitado y personal |
| `organizacion_descripcion` | `id`, `descripcion`, `publicoObjetivo`, `beneficiariosAtendidos` | Invitado y personal |
| `planes` | `id`, `nombre`, `objetivoGeneral`, `estado` de consulta, `porcentajeAvance` entre 0 y 100 | Invitado y personal |
| `acciones` | `id`, `nombre`, `fechaInicio`, `fechaTermino`, `estado` | Solo personal |

La revisión de Invitados integrada mediante PR #21 restringe la consulta a información de Organizaciones y objetivos/avance agregado de Planes. No habilita el detalle de Acciones. Tanto la matriz compartida como el RPC y la interfaz aplican esa restricción; conocer un identificador no la modifica. El ensayo Cloud del 22 de octubre verifica el rechazo directo de la categoría `acciones`.

Los agregados son enteros no negativos. Las fechas son días de calendario reales en formato `YYYY-MM-DD`, sin convertirlas mediante `new Date('YYYY-MM-DD')`; se valida también su orden. El esquema no crea una columna de estado en `planes`: el dueño del módulo define su estado de consulta de forma consistente.

En un DTO externo no se permiten automáticamente más campos por invocarlo como Administrador. Si se necesita un contrato interno distinto, se declara explícitamente. El contrato compartido no contiene contactos, representantes, responsables, donantes, expedientes ni archivos de consentimiento.

La proyección de campos no anonimiza el texto permitido ni verifica el contenido visual de un archivo. El contenido institucional requiere revisión editorial. Las cadenas JSON se presentan como texto escapado; no se insertan mediante HTML no confiable. No se interpreta que un `publicable: true` recibido del cliente sea autorización suficiente.

## Ejemplo de integración en servidor

```ts
import { responderListadoVisible } from '@/lib/visibilidad-http';

// Dentro del handler del dueño del módulo, tras resolver la sesión:
return responderListadoVisible({
  rol: locals.rol,
  categoria: 'acciones',
  consultar: async () => {
    const { data, error } = await locals.supabase.from('acciones')
      .select('id,nombre,fecha_inicio,fecha_termino,estado')
      .eq('pais_id', locals.paisActivoId!)
      .is('eliminado_en', null)
      .order('id')
      .range(0, 49);
    if (error) throw error;
    return data.map((fila) => ({
      id: fila.id, nombre: fila.nombre,
      fechaInicio: fila.fecha_inicio, fechaTermino: fila.fecha_termino,
      estado: fila.estado,
    }));
  },
});
```

El ejemplo de Acciones requiere personal y presupone que el handler ya validó un país activo no nulo. La sesión de Invitado y su selección de contexto corresponden al módulo de Diego; este ejemplo no implementa ese flujo ni autoriza Acciones para Invitado. Se deben consultar columnas explícitas y paginar, incluso aunque el DTO descarte columnas sobrantes.

## Antecedente histórico: endpoints públicos del 21 de octubre

**Sustituido por 0060 y HTTP 410.** El siguiente bloque explica la versión ensayada en octubre; no es una instrucción para reactivarla. El contrato vigente está al inicio de este documento.

Las rutas se implementaron y probaron localmente. El 21 de octubre se aplicaron 0046/0047 y se desplegó `publicar-multimedia` en Cloud, tras autorización del Product Owner. El 22 de octubre se ensayaron los handlers Astro en un preview Vercel del commit integrado `61489e3`, contra Supabase Cloud. La URL estable de producción conserva su versión de `main`; este ensayo no publica la integración en producción.

| Ruta | Respuesta |
| --- | --- |
| `GET /api/publico/cifras` | `{ datos: [...] }` con registros del contrato `cifras_agregadas`, exclusivamente por país. |
| `GET /api/publico/multimedia` | `{ datos: [{ id, tipoArchivo }] }`; por defecto 24, `limite` entre 1 y 100, cursor UUID opcional `despues`. Orden ascendente por ID; para continuar se usa el último ID recibido. |
| `GET /api/publico/multimedia/[id]/firma` | `{ datos: { url, venceEn: 300 } }`. URL firmada, resuelta desde el ID vigente. No acepta parámetros adicionales. |

Las consultas usan un cliente anónimo independiente de las cookies, incluso si quien visita tiene sesión de Administrador. Los RPC de salida no exponen columnas internas. Los métodos distintos de GET responden 405; parámetros desconocidos, repetidos o inválidos responden 400. Una evidencia inexistente o no autorizada responde 404; un servicio indisponible responde 503. Todos estos resultados excluyen caché.

Las cifras cuentan Organizaciones activas sin borrado lógico, suman sus beneficiarios declarados y cuentan Acciones cumplidas no eliminadas de Planes y Organizaciones vigentes. No se suman personas únicas ni donaciones. Solo se incluyen países activos. La multimedia permite PNG, JPEG, WebP y MP4; excluye PDF, consentimiento revocado/ausente, evidencia eliminada, país inactivo, Organización histórica/eliminada y origen o Plan eliminado.

La Edge Function `publicar-multimedia` llama al RPC restringido `preparar_acceso_evidencia_publica`, autoriza con la base actual y registra el acceso público sin inventar una identidad. Después firma el bucket fijo `evidencias` por 300 segundos. Ni el visitante ni Astro aportan un rol, bucket, ruta o duración. La clave privilegiada vive únicamente en Edge. El bucket sigue privado y anon no recibe SELECT en Storage: permitir firmar directamente dejaría elegir otra vigencia.

La marca o el consentimiento retirados bloquean nuevas respuestas y firmas sin rebuild. Una URL ya emitida puede servir hasta el vencimiento de su token; el cliente solicita otra firma al necesitarla. No se incorporan firmas al HTML prerenderizado ni se almacenan en la PWA.

### Revocación de consentimiento para integrar en el módulo correspondiente

`revocar_consentimiento_evidencia(p_evidencia_id)` requiere sesión de personal activo y escritura en el país real de la evidencia. Devuelve `true` si revoca, `false` si ya estaba revocado o no había consentimiento; los rechazos de autorización devuelven 42501. Fecha la retirada en `consentimientos.revocado_en`, conserva la declaración, retira `publicable` y deja auditoría en la misma transacción. El trigger impide republicar usando ese consentimiento revocado. No habilita UPDATE/DELETE directo sobre Consentimientos.

La interfaz de gestión de solicitudes sigue a cargo de su titular. La existencia de este RPC no cierra el recorrido completo de RF99. Diego puede regenerar los tipos comunes tras integrar 0046/0047; entretanto `queries-publicas.ts` mantiene la extensión de tipos exclusivamente para los dos RPC públicos, sin modificar su archivo.

## Antecedente histórico: integración por pareja en Fase 5

- José: el sitio prerenderiza el contenido estable y consulta las rutas públicas dinámicas al ejecutarse; no guarda esas respuestas ni las firmas en la PWA. Debe manejar la indisponibilidad y listas vacías. Las cabeceras del adaptador incluyen `Cache-Control`, `CDN-Cache-Control` y `Vercel-CDN-Cache-Control` con `no-store` y JSON con `nosniff`.
- Alan/Pablo: Reportes conserva su compilador y su contrato agregado externo. La guarda compartida no autoriza copiar filas internas al PDF ni reemplaza las pruebas del reporte externo.
- Diego: Invitado valida la sesión opaca vigente en RPC y aplica los DTO a las respuestas de Organizaciones y Planes. No usa un perfil Auth para el visitante externo ni permite detalle de Acciones. La sesión expirada/revocada se rechaza antes de consultar los datos.
- Zamora: las solicitudes de cotización son categoría interna; la selección pública de Organizaciones requiere su contrato mínimo propio. Enviar una cotización no genera una sesión de gestión.

Salas mantiene también los nuevos auxiliares `src/lib/publicaciones-http.ts`, `src/lib/supabase/publico.ts`, su prueba y la Edge Function de firma. Las pruebas HTTP públicas se documentan en [s5-t09-publicaciones.md](../evidencias/s5-t09-publicaciones.md); no sustituyen las integraciones de Reportes, Invitados o cotizaciones ni su prueba Cloud.
