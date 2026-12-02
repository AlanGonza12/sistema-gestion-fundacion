# Manual breve de uso

Referencia de entrega: candidata F6 `0490a86`, publicada en https://proyecto-fundacion-01.vercel.app. Actualización documental: 3 de noviembre de 2026. El ensayo reportado en Samsung S24/Android 16 confirma carga y apertura de fotos/video, recuperación de carga interrumpida sin duplicados, instalación desde «Instalar» y reapertura sin datos privados tras cerrar sesión sin conexión. Este alcance no certifica todos los navegadores; véase [evidencia Android](../evidencias/android-fase-6-2026-11-03.md).

## Acceso

El sitio público se consulta desde `/`. El equipo interno entra por `/login`; las rutas internas comienzan en `/app`.

Introduce tu correo y contraseña y pulsa **Entrar**. Si no recuerdas la contraseña, usa **Recuperar contraseña**, abre el enlace recibido en tu correo y completa el cambio; después vuelve a iniciar sesión. Al terminar, usa **Cerrar sesión**, especialmente en equipos compartidos.

## Roles

- **Administrador:** gestiona usuarios, países, coberturas, programas, invitados y auditoría.
- **Coordinador:** trabaja con las organizaciones y planes de su país y con las coberturas temporales autorizadas.
- **Invitado:** entra mediante un enlace aprobado y consulta únicamente la información habilitada para ese acceso. No crea ni modifica datos.
- **Visitante:** navega el sitio público sin sesión.

## Trabajo habitual

Selecciona el **País** antes de trabajar. Si aparece **Solo lectura**, puedes consultar ese territorio pero no modificarlo. El Administrador gestiona las autorizaciones temporales en **Coberturas**, indicando persona, país y fechas; seleccionar otro país no concede permisos nuevos.

| Apartado | Recorrido esencial |
|---|---|
| Organizaciones | En **Organizaciones**, busca o filtra y abre la ficha. Para inscribir, usa **Nueva organización**, completa los campos obligatorios y guarda. Vuelve a abrir la ficha para comprobar los datos registrados. |
| Terreno y expediente legal | Desde los antecedentes de la Organización abre el diagnóstico, completa su situación y pulsa **Guardar Diagnóstico**. Un borrador conservado en el dispositivo no equivale a guardar en el servidor: comprueba la confirmación al recuperar conexión. Para el expediente legal, guarda primero su información y después sube cada respaldo mediante **Subir PDF**; cada documento admite un PDF de hasta 10 MB. Comprueba que puede abrirse con una cuenta autorizada. |
| Planes y Acciones | En **Planes de intervención**, crea un Plan con Organización, Programa, objetivos, responsable y fechas. Abre su detalle y pulsa **Nueva Acción**. La línea de acción es opcional y debe pertenecer al Programa del Plan; se puede cambiar desde **Editar Acción**. El Plan pertenece a una Organización y a un Programa, y contiene sus Acciones (RF103). |
| Avance y seguimiento | Actualiza el estado de cada Acción: No iniciada, En desarrollo, Cumplida o Cancelada. El Inicio y los Planes calculan el avance con esos estados. La urgencia se calcula con la fecha de término; no se edita manualmente ni equivale al estado de la Acción. Abre el enlace del seguimiento para revisar su origen. |
| Indicadores | Abre una Acción y busca **Indicadores y resultados**. Asocia un indicador del catálogo, registra su meta y, cuando corresponda, el resultado; guarda los cambios. `/app/indicadores` consolida esas cifras por país: la meta se modifica en la Acción, no en la tarjeta consolidada. |
| Evidencias | Desde el Plan, Acción o Acta, abre sus Evidencias y agrega un archivo con descripción. Declara si aparecen personas y el consentimiento requerido; para menores, el de su representante. Solo marca como publicable material autorizado. Espera la confirmación de subida y registro, y comprueba que aparece y puede abrirse en la galería. |
| Donaciones | En `/app/donaciones`, registra la Organización receptora, tipo, fechas y estado: Comprometida, Recibida, Entregada o Cerrada. Si informas valor, completa moneda y método de valorización. Desde el detalle carga el documento en las Evidencias de esa Donación y, en **Asociar archivo existente**, selecciona el archivo privado y el tipo de respaldo. Revisa los cambios guardados antes de continuar. |
| Actas y Compromisos | Desde el Plan usa **Nueva Acta**, completa fecha, asistentes y acuerdos y guarda. Registra los Compromisos con responsable y vencimiento, y actualiza su cumplimiento al resolverlos. Un compromiso vencido no se convierte automáticamente en cumplido. |
| Reportes | Abre **Reportes**, elige interno o externo e indica las fechas de inicio y término obligatorias, en ese orden. Acota país, Organización, Programa e indicadores según corresponda. Revisa la previsualización y descarga el PDF con esos mismos filtros. El externo presenta información agregada; si no hay resultados, ajusta los filtros. |
| Cotizaciones | Con una cuenta de Administrador o Coordinador, abre **Cotizaciones** en el menú, filtra por estado y revisa el contacto y detalle de cada solicitud. Selecciona el nuevo estado y pulsa **Guardar estado**. El listado del Coordinador muestra las solicitudes de su país principal. |

Para comenzar una operación nueva, el Administrador prepara usuarios, países y Programas; después se registran Organizaciones, Planes y Acciones. La carga o retirada de datos demo se realiza con el procedimiento técnico autorizado, nunca ejecutando un seeder sobre Cloud por iniciativa propia. La guía de instalación y la de respaldos contienen los pasos técnicos de preparación y recuperación.

Los cambios internos deben hacerse desde los formularios de la aplicación. Los permisos se comprueban en el servidor y en la base de datos; ocultar un enlace no reemplaza esas comprobaciones.

Si un formulario indica que otra persona modificó el registro, vuelve a cargarlo y revisa la versión actual antes de guardar. No repitas una subida que todavía esté en curso ni des por guardado un formulario que muestre un error.

## Instalar en el celular

En la versión publicada compatible, abre el sitio con el navegador y usa **Instalar aplicación** o **Añadir a pantalla de inicio**; en iPhone, busca esta opción en **Compartir**. Si solo permite crear un acceso directo, todavía no se ha confirmado la instalación como aplicación. El acceso a gestión y archivos privados requiere conexión; sin red la aplicación no conserva esas páginas para consultarlas.

## Invitados

El Administrador revisa las solicitudes en **Administración > Invitados**. Al aprobar una solicitud se envía un enlace de un solo uso. El acceso es de consulta, dura según la política vigente y puede revocarse. Nunca se deben copiar enlaces de invitado en tickets, commits o mensajes públicos.

## Catálogo y carrito de cotización

Desde la portada, pulsa **Ver catálogo y cotizar** o abre **Catálogo y cotizaciones** en la navegación. También puedes entrar directamente en `/cotizacion` sin iniciar sesión. Muestra los productos y servicios disponibles de las Organizaciones, con su descripción, unidad y país.

1. El catálogo muestra inicialmente **Todos los países**. Usa **Ver productos de** para filtrar por país.
2. Pulsa la imagen o el nombre de un producto para abrir su detalle y consultar descripción, Organización, país y unidad. Usa **+ Agregar** desde el catálogo o **Agregar a mi cotización** desde el detalle. Cada solicitud reúne productos de un mismo país.
3. Abre **Ver mi cotización** para revisar el carrito en `/cotizacion/carrito`. Ajusta cantidades con los controles **+** y **−**, quita productos con **×** o usa **Vaciar cotización**.
4. Pulsa **Continuar con la solicitud**. Comprueba los productos y completa país, nombre, correo y mensaje adicional. El teléfono es opcional.
5. Pulsa **Enviar solicitud** y comprueba la confirmación **Solicitud enviada con éxito**. Conserva la referencia que aparece en pantalla. Cuando el envío de correo está disponible, recibes un acuse con esa referencia. Si el correo no pudo enviarse, la pantalla lo indica y la solicitud permanece registrada: no necesitas enviarla de nuevo. Enviarla no inicia una sesión ni concede acceso a gestión.

El carrito se conserva en el navegador y se vacía tras un envío confirmado. El total se muestra como **A cotizar**. El seguimiento se realiza mediante el contacto indicado en la solicitud.

## Gestión de cotizaciones

El Administrador y el Coordinador consultan las solicitudes recibidas desde **Cotizaciones** en el menú (`/app/cotizaciones`). En móvil, abre primero **Menú**. El Administrador ve todos los países y puede elegir uno en el filtro **País**. El Coordinador ve únicamente su país asignado, aunque tenga otras coberturas de trabajo en la plataforma.

1. Busca por referencia completa o parcial, nombre, correo o producto y pulsa **Filtrar**. La búsqueda incluye todas las páginas de solicitudes autorizadas. También puedes elegir **Estado** o pulsar uno de los estados con contador. Los contadores respetan el país y la búsqueda, e incluyen los cinco estados.
2. Abre una solicitud para consultar contacto, referencia completa, mensaje y productos con su organización y cantidad. Las solicitudes antiguas sin carrito mantienen su resumen y mensaje.
3. En **Seguimiento**, elige **Nuevo estado** y pulsa **Guardar estado**. Los estados disponibles son **Solicitada**, **En gestión**, **Cotizada**, **Cerrada** y **Rechazada**. Comprueba **Cotización actualizada** y la persona y fecha de última gestión. Se conservan filtros y página; si el nuevo estado deja de cumplir el filtro, la solicitud sale del resultado.

Cambiar el estado registra una gestión manual: no envía una propuesta comercial, no genera una factura ni inicia un pago. Los enlaces de correo y teléfono abren la aplicación de contacto del dispositivo. Si se pierde la conexión al guardar, recarga la bandeja y comprueba el estado antes de repetir el cambio.

Los avisos por correo dependen de la configuración del entorno. La solicitud permanece en la bandeja aunque el aviso no se envíe. El acceso de Invitado no permite consultar esta bandeja.

## Auditoría

El Administrador consulta **Administración > Auditoría**. Puede filtrar por ID de usuario, ID de país, operación, tabla, registro y fechas UTC, y abrir cada registro para ver sus datos anteriores y nuevos. Las sugerencias incluyen usuarios y países desactivados; también se puede escribir un ID histórico sin nombre disponible. Los nombres y correos son los disponibles actualmente, no una certificación del nombre que tenía la cuenta en la fecha del evento. La pantalla es de solo lectura: no permite editar, borrar ni purgar auditoría.

## Datos y privacidad

El personal interno accede a `/app/privacidad`. El Administrador también encuentra **Solicitudes de datos personales** en Auditoría.

1. En **Registrar solicitud**, elige Acceso, Rectificación o Eliminación. Identifica a la persona solicitante, los datos afectados y lo que solicita. Asigna una persona responsable interna activa.
2. El Coordinador elige un país donde tenga escritura; el Administrador también puede registrar una solicitud sin país. Las opciones de responsables respetan la visibilidad de la cuenta. Si no aparece la persona buscada, solicita la asignación al Administrador.
3. En **Solicitudes registradas**, revisa el ID, la versión actual, el responsable, el estado y la resolución registrada. Las solicitudes visibles de otros ámbitos pueden consultarse, pero no editarse sin permiso territorial.
4. Abre **Registrar seguimiento o resolución**. Selecciona En revisión, Resuelta o Rechazada, confirma un responsable activo y describe el avance o resolución y su evidencia. Guarda el seguimiento.
5. Si otra persona modificó la solicitud, la aplicación rechaza la versión anterior. Revisa los cambios actuales antes de volver a guardar; no reintentes sobrescribirlos a ciegas.

Marcar **Resuelta** documenta la resolución: no ejecuta automáticamente acceso, rectificación ni borrado de datos o archivos. La persona responsable debe realizar y verificar las medidas correspondientes y dejar constancia de su resultado. Este formulario no purga la auditoría inmutable. Las fechas de solicitudes se muestran en hora de Chile; los filtros de auditoría usan UTC.

## Desarrollo local

Después de clonar o hacer pull, instala dependencias con `npm ci`, copia `.env.example` a `.env` y completa las variables locales. Inicia Docker Desktop y luego Supabase con `npx supabase start`; aplica migraciones con el flujo definido por el equipo. Levanta la aplicación con `npm run dev` y verifica primero `/login`, `/app` y las vistas de gestión disponibles para tu rol.

Antes de compartir cambios ejecuta `npm test`, `npm run check` y, cuando Docker esté disponible, las pruebas E2E. Los errores de permisos o de migraciones deben corregirse antes de usar datos reales.
