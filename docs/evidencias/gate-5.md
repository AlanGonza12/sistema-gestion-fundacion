# Gate 5: revisión técnica del candidato de cierre

Fecha de revisión: 27 de octubre de 2026. Estado: **PENDIENTE de aprobación verificable**.

Este informe distingue la comunicación de cierre del equipo, conservada en
`docs/fases.md`, de la comprobación técnica realizada en esta sesión. No reemplaza
la decisión de PO/SM ni acredita recepción por FGE. El receptor institucional y
el traspaso de cuentas siguen pendientes según confirmación del equipo.

## Alcance y versión

El alcance comprende catálogo comercial, carrito, solicitud y bandeja de cotizaciones, avisos por correo, gestión, Auditoría, Invitados, Reportes y sitio institucional. Los resultados de esta revisión identifican los flujos comprobados y los pendientes de configuración o ensayo.

El candidato local parte de `7b56eee` (PR #22), incorpora el contenido de PR #24
y su actualización documental, y se midió con correcciones locales antes de
crear el commit de publicación. La publicación posterior quedó en `3ee3b3a`,
mediante [PR #25](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/25) hacia
`integracion/fase-5`; no acredita que los PR estén fusionados. El nuevo
head de PR #23 (`1ab6020`) se revisó expresamente; no se incorporó automáticamente.

Revisión posterior del 27 de octubre: el candidato se avanzó a `36b69b4`,
con manual ampliado, registro PWA en el layout común y el ensayo funcional
local documentado por Diego. Se comprobaron los checks remotos aprobados de
ese commit. El ensayo de restauración se reconoce como evidencia de su autor;
no se reejecutó en esta revisión ni se convierte en recuperación Cloud.

Después se reprodujo y corrigió localmente el recorrido de contraseña RF02,
que conservaba un intercambio PKCE pendiente. El responsable corrigió las dos
URLs de Auth y la comparación remota confirmó el ajuste. El código corregido,
las pruebas y el pendiente de publicación/despliegue se detallan en
[rf02-recuperacion-password.md](rf02-recuperacion-password.md). La revisión
terminada de `36b69b4` no sustituye revisar este arreglo posterior.

La revisión del último commit de José se amplía en
[revision-jose-1ab6020.md](revision-jose-1ab6020.md). Además de las incompatibilidades
ya corregidas por #25, se identificaron dos regresiones aún presentes: el
recorrido visible para registrar Donaciones y el recorte del control de un
Compromiso con texto largo a ancho intermedio. Tras solicitarse el cierre
completo se corrigieron ambos, con pruebas de navegación y de la página real,
incluyendo persistencia del estado del Compromiso.

### Aplicación Cloud autorizada

Se reejecutó correctamente el respaldo Cloud `40222238126`, intento 2, con
artefacto cifrado `12781549469`. Después de autorización específica se aplicó
el lote generado por `scripts/preparar-cierre-cloud.mjs`, SHA-256
`eb169e206fbd6bd89e7812889c8ea998c06673e019468182bff314e5eb12b02d`.
La transacción pasó de 49 a 58 versiones. Se aplicaron 0050/0051/0054–0058
completas, únicamente el esquema/RPC de 0052 y ninguna carga demo de 0053.
El historial conserva el SQL efectivo y la excepción; no se afirma ejecución
literal de los fixtures excluidos. Los archivos publicados permanecen intactos.
El [manifiesto](cierre-cloud-0058.json) conserva los hashes de fuentes/lote.

El ensayo desde 0049 conservó sus 22 Organizaciones y creó cero productos;
sobre ese esquema aprobaron las 555 aserciones pgTAP. En Cloud se comprobaron
58 versiones, cero productos, RLS activo en la tabla nueva y los mismos
recuentos totales previos: 52 Organizaciones y 303 Planes (incluyen archivados).
No se cargó el seed de desarrollo en Cloud. La copia manual reciente no
acredita por sí sola ejecución diaria, consistencia global ni RTO operativo.

La configuración de Vercel fija `gru1`, junto a Supabase en São Paulo, para
evitar el salto del servidor a la base desde la región anterior `iad1`.
Esto prepara la optimización de RNF15; no reemplaza su medición real.

Para integrar los PR originales se conserva el contenido reconciliado de #25
y se registran sus ramas como ascendientes, sin volver a introducir los
componentes incompatibles de #23. La resolución conserva sus cambios válidos
y sustituye los recorridos defectuosos por las implementaciones comprobadas.
No constituye una aprobación propia de P2 ni sustituye los checks de GitHub.

## Tareas de Fase 5

| Tarea | Comprobación y corrección | Estado de aceptación |
|---|---|---|
| S5-T01, Salas | Candidata publicada en a555e8b, CI y humo público aprobados; recuperación completa en Cloud confirmada manualmente por Salas el 27 de octubre. | Pendientes rendimiento Cloud, continuidad y traspaso. |
| S5-T02, Diego | Contratos, SQL y flujo de Invitados; envío real del 24 de octubre confirmado por el equipo. | Ensayo local adicional y recepción institucional se registran por separado. |
| S5-T03, Zamora | Catálogo, carrito y solicitudes; validación numérica, errores y acceso directo reforzados. | Implementación y pruebas locales disponibles. La [verificación de cotizaciones](verificacion-cotizaciones.md) comprueba accesos y acuse; configuración y recepción real de ambos correos pendientes en el entorno de entrega. |
| S5-T04, Zamora | Consulta de Auditoría corregida sin relaciones FK inexistentes; filtros, acceso exclusivo y errores; gestión RF99 incorporada al manual. | Verificación técnica local; entrega del manual pendiente. |
| S5-T05, Alan | Reportes, multiselección de indicadores, exportación y auditoría conservan los mismos filtros; período vacío y rechazo de identificadores inválidos. | Verificado localmente. |
| S5-T06, Alan | Inventario de tablas, columnas, enums y migraciones contrastado por pruebas de reconstrucción. | Verificado localmente; dossier por entregar. |
| S5-T07, Pablo | DTO externo agregado y PDF sin contactos; indicadores separados por unidad y valorizaciones por moneda, distinguiendo cero de pendiente. | Verificado localmente. |
| S5-T08, Pablo | Respaldo manual Cloud y primera ejecución programada del 28 de octubre aprobados; restauración con imagen explícita corregida. Diego documentó ensayo funcional local con Auth, Plan y 12 archivos recuperados. | Pendientes continuidad diaria, recuperación desde copia Cloud y RTO operativo. |
| S5-T09, Salas | Publicaciones y catálogo institucional dinámicos, respuesta mínima, revocación y pruebas SQL sobre tablas reales. | Verificado localmente; esquema Cloud actualizado hasta 0058 con excepción demo documentada. |
| S5-T10, Diego | Guía de seguridad y límites de servidor, sesión, auditoría y publicación contrastados. | No sustituye revocar la credencial ajena expuesta ni el ensayo de recuperación. |
| S5-T11, José | Sitio institucional, acceso a gestión/Invitados, fallos/vacíos/recuperación, manifiesto e iconos, worker sin datos privados offline. | Verificado por navegador; instalación manual en dispositivo pendiente. |
| S5-T12, José | Contrato compartido por previsualización y PDF, logo, colores, fuentes incrustadas y tablas multipágina. | Lato se mantiene por decisión del equipo comunicada el 27 de octubre; no se exige incorporar Envolventa para integrar el candidato. |

## Criterios del Gate

Se conserva la lista histórica de `fases.md` sin rellenar pruebas inexistentes.

| Criterio | Dictamen de esta revisión |
|---|---|
| Batería completa | Resultados y omisiones en la sección de ejecución; no equivale a todos los entornos certificados. |
| Marca PDF RF63 | Logo/colores/incrustación verificados con Lato, según la decisión vigente del equipo. No equivale a recepción institucional del documento. |
| Reporte externo RF91 | Agregado sin datos personales; unidades y monedas separadas. |
| Período vacío | Aviso y ausencia de PDF en blanco comprobados. |
| Solicitud y aprobación de Invitado | Cubiertas por SQL, pruebas de servidor y ensayo de correo. |
| Uso único y 24 horas | Cubiertos por contratos y SQL; el reloj del ensayo es local. |
| Registro de acceso | Cubierto por auditoría y pruebas SQL. |
| Revocación inmediata | Cubierta por SQL y peticiones directas. |
| Visibilidad en servidor | Probada fuera de la interfaz y por rol en SQL real. |
| Accesos de portada | Gestión e Invitados comprobados; contrastar el acceso al catálogo y la solicitud con la versión publicada. |
| Cotización al Coordinador | Configuración y recepción real del correo requieren el ensayo registrado para el entorno de entrega. |
| Cotización sin sesión de gestión | La solicitud pública debe registrarse sin crear sesión ni conceder permisos internos; se conserva la regresión de seguridad. |
| Sitio público sin datos personales | DTO mínimo, publicación dinámica y rechazo de contenidos inválidos comprobados. |
| Auditoría filtrable e inmutable | Interfaz/servidor y permisos SQL comprobados. |
| PWA instalable | Manifiesto, iconos, worker y privacidad offline comprobados; falta instalación manual. |
| URL Cloud y continuidad | Existe despliegue previo; falta desplegar/verificar este candidato y acreditar los límites operativos. |
| Traspaso RNF41 | Pendiente de receptor y acceso institucional comprobado. |
| Respaldo diario RNF31 | Primera ejecución por schedule comprobada el 28 de octubre (40661827128); falta continuidad entre días y consistencia entre datos y objetos. |
| Recuperación RNF32 | Ensayo funcional local documentado por Diego, con login, Plan, permisos y 12 archivos; falta recuperación de copia Cloud y RTO operativo. |
| Entrega del manual | Pendiente de recepción por contraparte. |
| Dossier e instalación RNF33 | Documentación preparada; recepción pendiente. |
| Separación de demostración | Aislamiento local comprobado; inventario/decisión de conservación operativa pendientes. |
| AWS posterior | Documentado a cargo de TDT/Fundación; no condiciona este Gate. |

## Revisión de PR

- [PR #22](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/22),
  `7b56eee`: CI remoto aprobado. El candidato corrige filtros/indicadores de
  exportación, tipografía/integración PDF, agrupación por monedas/unidades,
  inventario del esquema y límites del respaldo/restauración.
- [PR #23](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/23),
  `1ab6020`: CI de tipos falla por dos `className` en HTML Astro. El catálogo
  nuevo consulta `/api/programas/publicos`, ruta ausente; las cifras esperan un
  array y nombres distintos del contrato `{ datos: [...] }`. La plantilla
  aislada no demuestra su integración en el generador PDF. El candidato usa
  el endpoint institucional real, consume sus DTO y comparte plantilla con PDF.
  La revisión formal de la pareja 2 corresponde a la pareja 3.
- [PR #24](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/24),
  `6827b57`: CI remoto aprobado. Se revisa su documentación y se corrigen
  las consultas de Auditoría, la gestión RF99 y la seguridad de código comercial
  y de las rutas de catálogo y cotizaciones.

Los tres PR originales permanecen abiertos al comprobarse el estado remoto. No se han
emitido aprobaciones formales, publicado comentarios ni realizado merges en
esta sesión de cierre. Las correcciones ajenas quedan identificadas aquí para
coordinar su revisión con las parejas responsables.

El primer CI de PR #25 detectó un lockfile incompleto para Linux: faltaban
`@emnapi/core` y `@emnapi/runtime` 1.11.3. Se regeneró en un directorio limpio,
incluyendo opcionales con npm 11.12.1 (la versión del runner). La simulación
de `npm ci` para Linux/x64 y su auditoría aprobaron. Este ajuste se publica
como corrección adicional del mismo PR; el resultado remoto se comprueba por
separado y no se deduce de la ejecución local.

## Ejecución y límites

Entorno: Windows, Node 24.22.1, Supabase CLI 2.121.0 y contenedor exclusivo
`FGE_GATE5_20261026` (API 55521, PostgreSQL 55522). Se reconstruyó desde cero
con 58 migraciones y se reinició Edge Runtime antes de sembrar Auth. No se
reinició ni modificó Cloud o las bases de trabajo de otros proyectos.

- Vitest: **953 pruebas, 97 archivos, aprobados**.
- pgTAP: **555 aserciones, 42 archivos, aprobados** tras reconstrucción limpia.
- Astro check final (427 archivos): **0 errores, 0 advertencias**, 14 sugerencias informativas.
- Build de producción completo aprobado (`build-gate5-final.log`).
- `npm audit`: **0 vulnerabilidades** consultadas en el registro oficial.
- La repetición completa E2E terminó con **165 aprobadas y 9 omitidas**, sin
  reintentos automáticos. Cinco omisiones son variantes de viewport o escenarios
  ejecutados una sola vez; cuatro corresponden al flujo condicionado de Invitados.
- Invitados se ejecutó además con buzón en memoria loopback y el mismo stack
  aislado: **4 pruebas aprobadas** en escritorio/móvil. Comprueba correo, uso
  único, 24 horas, revocación, cierre de consulta, rechazo sin correo y reintento
  después de fallo de envío. No envía correos externos ni reemplaza Resend Cloud.
- Pruebas de mutación SQL: al debilitar las funciones en una transacción que
  después se revierte, las pruebas de catálogo, exportación y cotizaciones
  fallan con 3, 13 y 5 comprobaciones respectivamente.
- La primera corrida E2E final obtuvo 164 aprobadas, 9 omitidas y un fallo de
  navegación a la ficha argentina. Tres repeticiones focales posteriores
  aprobaron sin modificar la prueba. Se conserva el fallo como intermitente
  sin causa confirmada; una repetición exitosa no demuestra su eliminación.
- PDF completo RNF17: **30 muestras** después de tres calentamientos; p95
  **2.582,646 ms**, promedio 2.435,926 ms, máximo 3.164,999 ms. Se recompila,
  genera y recibe cada documento por HTTP loopback limitado a **5 Mbps**.
  El criterio p95 local de 3.000 ms se satisface; el máximo individual se
  conserva, sin afirmar que todas las muestras estuvieron bajo el umbral.
  El PDF verificado tiene **110 páginas, 557.041 bytes, 50 organizaciones,
  300 planes y 2.100 acciones**, con hashes de IDs y presencia/frecuencia de
  nombres comprobadas en el texto decodificado. La validación queda fuera del
  cronómetro. Se usa coordinador con JWT normal y RLS, sin `service_role`.
  Los resultados están en `rendimiento/pdf-gate5-final.json` y
  `rendimiento/pdf-contenido-verificado.json` dentro de `test-results/`.
  El campo `version` del arnés identifica el HEAD base; la medición corresponde
  al candidato con cambios locales descrito aquí, no al commit limpio publicado.

Los logs y artefactos locales se guardan bajo `test-results/` (ignorado):
`vitest-gate5-final.log`, `pgtap-gate5-final.log`,
`e2e-gate5-final.log`, `aislamiento-investigacion.log`,
`e2e-gate5-reproduccion.log`, `check-gate5-final.log` y `pdf-s5-t12/`.
El ensayo adicional está en `invitados-gate5-final.log`; sus trazas se desactivan
para no guardar los enlaces ni los secretos de sesión de prueba.
No incluyen una certificación de Cloud, Safari/Firefox/Edge ni instalación PWA
manual. Los resultados complementarios se añaden al concluir cada ejecución.

Las migraciones 0054–0058 pertenecen al candidato local. 0055 validó inicialmente
indicadores como UUID; 0057 y 0058 conservan la historia aplicada y corrigen el
contrato hasta las claves RF85 reales. La prueba 42 incluye éxito con varias
claves válidas, auditoría exacta y rechazo de claves desconocidas/nulas. No se
reescribieron migraciones publicadas. Cloud tenía 49 migraciones en la última
consulta inicial. La aplicación posterior hasta 0058 se registra en la sección
«Aplicación Cloud autorizada»; no modifica aquellos resultados históricos.

## Condiciones pendientes para aprobación

### Validación adicional del candidato del 27 de octubre

La corrección de recuperación y los accesos de gestión añadieron cuatro
pruebas unitarias: **957 aprobadas en 97 archivos**. Astro check terminó con
**0 errores y 0 advertencias** sobre 430 archivos; el build aprobó. El lote
Cloud se ensayó desde 0049 y aprobó **555 comprobaciones pgTAP**.

La batería E2E ampliada obtuvo **172 aprobadas, 9 omitidas y un fallo** al
crear un Plan desde el escenario móvil de Actas. No se confirmó su causa ni
se modificó esa prueba para ocultarlo. La repetición focal posterior de
Actas y Compromisos aprobó **4/4** en escritorio y móvil. Recuperación sin
JavaScript aprobó **4/4**, y el acceso a Donaciones **2/2**. El resultado
completo de CI del commit publicado se comprobará antes de integrar.

La revisión adicional de Auth y del generador del lote no encontró bloqueos
técnicos en el alcance revisado. No sustituye la aprobación de la pareja
revisora ni la comprobación del correo de recuperación en producción.

Se requiere terminar la validación operativa indicada, resolver o aceptar con
responsables la limitación de rendimiento y registrar la recepción institucional.
La candidata ya se integró y desplegó; Lato se mantiene por decisión del
equipo; no se reabre la integración exigiendo Envolventa. El p95 histórico de login
Cloud de 990,7 ms supera RNF15 (500 ms) y no se reemplaza por tiempos locales.
El envío real del 24 de octubre llegó a spam; sin dominio verificado la cuenta
de prueba Resend no acredita entrega a otros destinatarios. La recuperación
real de contraseña quedó confirmada manualmente por Bastián Salas el 27 de
octubre sobre a555e8b: correo nuevo, cambio y login completados. Se retira ese
pendiente sin extender el resultado a los demás criterios del Gate.

La comprobación inicial no encontró ramas anteriores de Fase 6 que retirar.
Posteriormente se autorizó integrar y desplegar la candidata, conservando
identificados los pendientes operativos e institucionales. La publicación y
la preparación de ramas para QA se registran en
[publicacion-fase-5.md](publicacion-fase-5.md); no constituyen aprobación
automática del Gate ni recepción por FGE.
