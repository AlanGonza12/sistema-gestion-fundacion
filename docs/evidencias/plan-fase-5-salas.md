# Plan de trabajo de Salas — Fase 5

Plan actualizado el 24 de octubre de 2026, zona America/Santiago. Se conserva la distribución acordada entre el martes 20 y el viernes 23; la entrega pendiente del viernes se ejecuta el sábado 24. No modifica el calendario histórico de `docs/fases.md`.

Los resultados conservan su fecha y autoría. El cierre comprende gestión, catálogo, cotizaciones y documentación. Los pendientes se contrastan con la candidata y las evidencias de cada tarea.

## Alcance y estado de partida

- [SCRUM-67 / S5-T01](https://proyecto-fge.atlassian.net/browse/SCRUM-67): despliegue, instalación y traspaso. En curso.
- [SCRUM-75 / S5-T09](https://proyecto-fge.atlassian.net/browse/SCRUM-75): visibilidad, datos públicos y permisos. Pendiente en Jira al inicio de la jornada.
- Las tareas S6-T02 y S6-T09 pertenecen a la siguiente fase y no se consideran cerradas por este trabajo.
- El 19 de octubre se publicó la aplicación, se aplicaron 45 migraciones, se desplegó `auth-login` y se integró el CI mediante PR #19. El administrador de demostración se recreó con la contraseña configurada directamente por el titular; el identificador anterior ya no está vigente.

## Distribución

| Día | Entrega prevista | Dependencias y comprobación |
| --- | --- | --- |
| Martes 20 | Contrato de salida por categoría, rechazo previo a consulta, DTO con campos explícitos y respuesta JSON sin caché. Pruebas y guía para las tres parejas. Base del dossier y de instalación; actualización de evidencia Cloud. | Se entrega a José el formato que consumirá su sitio; Alan/Pablo y Diego/Zamora integran el contrato en sus módulos. No se modifican sus archivos. |
| Miércoles 21 | Endpoints dinámicos de cifras y multimedia, consultas/RLS necesarias y firma tras autorización vigente. Verificar retirada de publicación y consentimiento sin rebuild; URLs con vigencia máxima de cinco minutos. | Requiere revisar numeración en todas las ramas antes de cualquier migración. pgTAP sobre tablas reales con roles y prueba de regresión si se modifica seguridad. |
| Jueves 22 | Integración de contratos y batería de acceso: roles, países/coberturas, identificadores manipulados, peticiones directas, flujo de login/consulta/carga en Cloud y mediciones de rendimiento Cloud. | Cada dueño integra sus módulos. No se sustituye una prueba Cloud por el CI local. Los datos usados deben ser ficticios, identificados y limpiables. |
| Viernes 23 | Cierre documental de instalación/dossier, ensayo de retirada de demo y carga inicial por formularios, continuidad y revisión de límites; integrar evidencia de respaldo y traspaso. | Pablo aporta respaldos/restauración; Alan esquema; Diego seguridad; FGE/TDT designan receptor y comprueban accesos. Un destinatario no confirmado o un ensayo ausente quedan pendientes, no aprobados. |

## Entrega de martes

- Se implementaron `exigirCategoria`, contratos explícitos para las siete categorías compartidas y `responderListadoVisible`.
- Salas mantiene también los nuevos archivos auxiliares `src/lib/visibilidad-http.ts` y su prueba; el adaptador HTTP queda fuera del módulo de negocio.
- El contrato recorta propiedades desconocidas, incluidas las de relaciones anidadas, y no admite devolución libre de objetos internos.
- Las siete categorías compartidas no equivalen a siete módulos ya integrados. La aplicación efectiva en endpoints públicos corresponde al miércoles; Reportes, Invitados y cotizaciones conservan sus responsables.
- El DTO de multimedia contiene únicamente `id` y `tipoArchivo`. No permite publicar todavía una URL, un PDF, una descripción libre ni un nombre de archivo. La autorización y firma vigentes se completan el miércoles.
- Se registran las comprobaciones en [s5-t09-contratos.md](s5-t09-contratos.md).

## Entrega de miércoles

- Se implementaron los tres endpoints públicos dinámicos y el cliente anónimo independiente de cookies, con DTO y respuestas sin caché.
- Se agregaron 0046 (consultas públicas y acceso auditado para Edge) y 0047 (revocación de consentimiento conservando su declaración). La 0046 ya se había aplicado localmente cuando se detectó la necesidad de revocación: se creó otra migración en vez de editarla.
- La Edge Function `publicar-multimedia` firma exclusivamente Evidencias autorizadas por 300 segundos. No concede acceso directo anónimo al bucket.
- Se probaron retirada de publicación, consentimiento, padres, entradas manipuladas y rutas directas; la evidencia está en [s5-t09-publicaciones.md](s5-t09-publicaciones.md).
- José puede integrar los endpoints. Diego debe tener presentes los números 0046/0047 y regenerar los tipos compartidos al integrar. La interfaz RF99 sigue con su titular.
- Tras el push inicial, el Product Owner autorizó aplicar 0046/0047 y desplegar `publicar-multimedia` en Cloud. La firma real y los rechazos se comprobaron y documentaron; publicar los handlers Astro en Vercel sigue dependiendo de la integración. La comprobación completa de Cloud del jueves permanece pendiente.

## Entrega de jueves

- Se actualizó la rama de Pareja 2 a la integración de PR #20/#21, commit `61489e3`, y se corrigió el contrato documental al alcance vigente de Invitado: Organizaciones y avance de Planes, sin detalle de Acciones ni perfil Auth externo.
- Tras autorización explícita se aplicaron 0048/0049 en Cloud. Se preparó un preview Vercel del commit integrado con variables públicas limitadas a esa rama.
- El arnés `scripts/verificar-cloud.mjs` comprueba sesiones/RLS reales, coberturas, identificadores manipulados, publicación/firma/retirada, subida por interfaz e Invitado en HTTPS. Usa fixtures propios de 3 países, 50 Organizaciones, 300 Planes y 2.100 Acciones, con retirada lógica y desactivación de cuentas ficticias.
- La batería local integrada aprobó 499 aserciones pgTAP, 758 unitarias, 115 E2E y tipos/build. Las 9 omisiones E2E incluyen el correo condicionado a otro stack; no acreditan un envío Cloud.
- El resultado Cloud, las muestras y sus límites se registran en [s5-t09-integracion-cloud.md](s5-t09-integracion-cloud.md) y [rnf15-cloud.md](rnf15-cloud.md).
- Los 700 tiempos medidos dejan permisos en p95 de 91,3–102,0 ms y login en 990,7 ms. RNF15 Cloud permanece no aprobado; el viernes se prioriza el diagnóstico con Diego antes de declarar el cierre. Se confirmó la retirada de todos los fixtures activos y el bloqueo de las tres cuentas de ensayo.
- Se revisó el PR #22 por rotación. Requiere corregir filtración de credenciales en errores de respaldo, soporte de respaldo Cloud, filtros de exportación y E2E. Se conserva el [informe](revision-pr22-salas.md); el PR no se fusionó.
- El viernes conserva cierre documental, inventario/carga inicial, continuidad y traspaso. La recuperación de contraseña, correo real, integración pública/PWA, cotizaciones y respaldo/restauración dependen de sus ensayos y titulares; no se declaran resueltos.

## Entrega pendiente del viernes, ejecutada el sábado 24

- Se actualizaron instalación/dossier y se registró el procedimiento de inventario, carga por formularios, retirada lógica y recepción institucional en [s5-t01-cierre-documental.md](s5-t01-cierre-documental.md).
- Tres E2E de formularios aprobaron en el stack aislado de 49 migraciones: validación/48 px, alta-edición-archivo-reactivación de Organización y alta de Plan. Se confirmó cero fixtures `Zz E2E` activos; Cloud se consultó solo en lectura y conserva sus registros previos.
- El respaldo actualizado de Pablo tiene cinco pruebas focalizadas aprobadas, pero su cron no está publicado en main, faltan secretos y destino persistente de la copia. La restauración Cloud y RNF31/RNF32 permanecen pendientes.
- Se incorporó por avance directo el commit de José y se contrastó con las observaciones de la reunión. Las pruebas de años/viewports reprodujeron un filtro sin efecto y selector de 21 px. Dos `className` bloquean tipos; tres expectativas de navegación fallan. Se publicó feedback en PR #23 y la guía local.
- Se retiraron localmente las credenciales incorporadas a `.env.example`; su clave secreta corresponde a otro proyecto y falta confirmar que su titular la eliminó del proveedor. No se modificaron claves del Cloud FGE ni se reescribió Git.
- El receptor FGE/TDT todavía no está confirmado en esta sesión. Recuperación/correo real, continuidad, respaldo/restauración y p95 del login conservan evidencia pendiente; no se declara la fase ni el traspaso aprobados.

## Condiciones para cerrar las tareas

La comprobación de tareas, PR y criterios se encuentra en [gate-5.md](gate-5.md). El catálogo, el registro de solicitudes y el envío de correo requieren sus ensayos de integración. Los secretos del respaldo figuran configurados y existe una ejecución manual cifrada correcta, sin equipararla al respaldo diario ni al RTO completo.

El cierre de S5-T09 requiere evidencia sobre respuestas reales y rutas alternativas, RLS e integración de los módulos. El cierre de S5-T01 requiere además recuperación, titularidad y traspaso institucional; la cuenta compartida del equipo es únicamente de demostración. El plan no declara Gate 5 aprobado por anticipado.
