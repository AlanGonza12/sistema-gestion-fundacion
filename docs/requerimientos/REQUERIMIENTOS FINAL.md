# **PROPUESTA DE REQUERIMIENTOS Y FUNCIONALIDADES** 

**Sistema de Gestión - Fundación Gestionar Esperanzas** 

Agosto 2026

**Revisión del modelo y de la relación Acción–Línea: 7 de octubre de 2026.** Esta revisión incorpora la aclaración de `Cambios.docx` y las decisiones aprobadas por Diego para este documento: relación Organización–Programa mediante Planes, conservación del cierre de Programas y vínculo opcional de una Acción con una línea de su Programa. RF78 queda sustituido y se conserva como antecedente histórico; RF103 documenta el nuevo comportamiento. Los demás identificadores no se renumeran.

**Alcance funcional.** La entrega comprende gestión territorial, Reportes, Auditoría, Invitados y sitio público con catálogo de productos y servicios, carrito y solicitudes de cotización. HU24 y RF86–RF89/RF100–RF102 definen el flujo de cotización; HU25 y RF92 definen los accesos públicos a catálogo, plataforma interna e Invitados.

**Ajuste del sitio público — 5 de noviembre de 2026.** Por instrucción de Diego, se retiran las cifras de gestión y el contenido multimedia del portal público, incluidos sus listados anónimos y la emisión pública de nuevas firmas. El portal conserva información institucional, descripciones de programas y accesos de equipo/Invitados. Este ajuste modifica la exposición pública de RF84/RF93; no elimina registros ni cambia los accesos internos autorizados.


El documento conserva los identificadores de las 25 HU y 102 RF. RF78 está sustituido por el modelo documentado de Organización–Plan–Programa y la línea opcional RF103. Las evidencias conservan su fecha, versión y resultados.

### **Índice** 

**1. Glosario** 

**2. Roles del Sistema** 

**3. Visibilidad de la información por rol** 

**4. Historias de Usuario** 

   - a. Detalle de Historias de Usuario 

   - b. Criterios de aceptación 

#### **5. Requerimientos Funcionales** 

- a. Acceso, usuarios y permisos 

- b. Acceso del Invitado 

- c. Programas institucionales 

- d. Dashboard, navegación, búsqueda 

- e. Organizaciones y diagnóstico 

- f. Expediente legal 

- g. Programas relacionados mediante Planes y referencia histórica de RF78

- h. Planes de Intervención 

- i. Acciones, actas, reuniones y compromisos 

- j. Evidencias y documentos 

- k. Indicadores y resultados 

- l. Donaciones y recursos 

- m. Dashboard y alertas 

- n. Reportes 

- o. Sitio público 

- p. Auditoría 

- q. Protección de datos personales 

#### **6. Requerimientos No Funcionales** 

- a. Seguridad, acceso y auditoría 

- b. Uso móvil, identidad visual y accesibilidad 

- c. Rendimiento 

- d. Conectividad, sesiones y concurrencia 

   - e. Arquitectura, integridad y compatibilidad 

   - f. Respaldos, recuperación y mantenimiento 

   - g. Multimedia y evidencias 

   - h. Cumplimiento normativo y pruebas 

**7. Matriz de trazabilidad** 

**8. Supuestos y decisiones pendientes** 

## **1. Glosario**

Los términos siguientes tienen un único significado en este documento. Ningún requerimiento los emplea con otro sentido.

| **Término** | **Definición** |
|---|---|
| FGE | Fundación Gestionar Esperanzas. |
| Estructura territorial | Conjunto de países habilitados y su división administrativa interna, en tres niveles: País → Región o Departamento → Comuna, Municipio o Ciudad. El término no designa ninguna otra jerarquía. |
| Nodo territorial | País registrado en el sistema. Constituye el primer nivel de la estructura territorial y del cual dependen las Organizaciones. |
| Organización | Entidad comunitaria acompañada por FGE (comedor solidario, merendero, centro comunitario, emprendimiento u otra). Equivale al término «socio comunitario» empleado en las reuniones. |
| Programa Institucional | Línea estratégica permanente de FGE bajo la cual se agrupan las intervenciones. Es transversal a Chile, Argentina y Uruguay y no pertenece a una Organización ni a un país. Su relación operativa con una Organización se establece mediante sus Planes de Intervención. Puede mantenerse Activo o pasar a Cerrado/Histórico conforme a RF14 y RF15. |
| Línea de acción | Componente o frente de trabajo de un Programa Institucional, con su propio resultado esperado. Pertenece al Programa. No se selecciona previamente para una Organización ni para un Plan. Una Acción puede referenciar opcionalmente una línea del Programa de su Plan, conforme a RF103. |
| Plan de Intervención | Instrumento que vincula obligatoriamente una Organización con un Programa Institucional y define la situación a abordar, los objetivos y el resultado esperado. Una Organización puede tener varios Planes y un Programa puede participar en Planes de distintas Organizaciones. Una misma Organización puede tener varios Planes del mismo Programa para intervenciones distintas. |
| Acción | Actividad concreta y acotada en el tiempo que forma parte de un Plan de Intervención. Es la unidad mínima de seguimiento. Puede existir sin una línea de acción o referenciar opcionalmente una del Programa de su Plan; esa referencia no sustituye su pertenencia al Plan ni genera la Acción automáticamente. |
| Ración | Porción individual de alimento preparado entregada a una persona beneficiaria en una jornada. Se registra siempre acompañada de su periodicidad (diaria, semanal o mensual). No designa mercadería ni insumos, que se registran como Donación con su propia cantidad y unidad. |
| Cobertura temporal | Autorización otorgada por el Administrador a un Coordinador para gestionar un país distinto al suyo durante un período acotado, con fecha de inicio y fecha de término. |
| Beneficiario | Persona atendida por una Organización. El sistema registra su número, nunca su identidad. |
| ODS | Objetivos de Desarrollo Sostenible de las Naciones Unidas. |
| ESG | Environmental, Social and Governance: criterios ambientales, sociales y de gobernanza empleados en los reportes de empresas donantes. |
| PWA | Progressive Web App: aplicación web instalable en el dispositivo desde el navegador, sin distribución por tiendas de aplicaciones. |
| Borrado lógico | Marcado de un registro como inactivo o histórico conservando su contenido y su trazabilidad. El sistema no realiza eliminaciones físicas de registros con dependencias. |
| Condición Vencida | Etiqueta calculada por el sistema para toda Acción cuya fecha de término ya transcurrió y cuyo estado no sea Cumplida ni Cancelada. No es un estado asignable por el usuario. |
| Cotización | Solicitud que una persona externa envía desde el catálogo público de FGE para cotizar productos o servicios de una Organización acompañada. El visitante prepara un carrito y completa el formulario sin cuenta. La atención se realiza en la bandeja del personal autorizado; el envío no concede acceso a gestión. |

## **2. Roles del Sistema** 

El sistema reconoce cuatro roles. Cada usuario posee exactamente uno. 

### **Administrador** 

Usuario interno de FGE con alcance global. Puede administrar usuarios, países, programas institucionales, permisos y coberturas temporales, consultar auditoría y acceder a la información de todos los países. 

Este Administrador es un rol funcional de FGE, no el desarrollador, técnico o persona encargada de mantener el servidor. Además, el Administrador hereda las capacidades funcionales del Coordinador, pero sin restricciones territoriales. 

**Custodia de la cuenta.** El sistema mantiene una única cuenta con rol de Administrador y esta no se asigna a los Coordinadores. Su custodia corresponde a la persona designada formalmente por FGE al momento de la entrega. Esta definición es necesaria para que la auditoría cumpla su finalidad: si los Coordinadores dispusieran de privilegios de Administrador, podrían modificar o suprimir los registros de las operaciones de sus pares y la trazabilidad perdería su valor. 

### **Coordinador** 

Profesional interno de FGE asignado normalmente a un país. En las reuniones de revisión se lo denomina indistintamente "Coordinador" u "Operador Territorial"; este documento utiliza siempre "Coordinador". 

Puede: 

- consultar información de todos los países; 

- registrar y modificar información de su país asignado; 

- modificar otro país solamente cuando tenga una cobertura temporal autorizada; 

- registrar organizaciones, los objetivos acordados con cada una de ellas, planes, acciones, actas, compromisos, evidencias, indicadores y donaciones. 

### **Invitado** 

Usuario externo con acceso exclusivamente de consulta dentro del sistema de gestión. Obtiene el acceso mediante un enlace enviado al correo electrónico que declara y que el Administrador aprueba previamente. Consulta la información habilitada en la tabla de visibilidad del apartado siguiente. 

No puede: 

- crear; 

- editar; 

- eliminar. 

El área de Invitado corresponde al **sistema de gestión** , no al sitio web público institucional de FGE. 

### **Visitante del sitio público** 

Persona que navega el sitio web institucional de FGE sin identificarse. Accede únicamente a información institucional y a cifras agregadas. No accede en ningún caso al sistema de gestión. 

### **Matriz de permisos** 

|**Capacidad**|**Administrador**|**Coordinador**|**Invitado**|**Visitante**|
|---|---|---|---|---|
|Crear, modificar y<br>bloquear cuentas<br>de Coordinador|Sí|No|No|No|
|Registrar y<br>modificarpaíses<br>i|Sí|No|No|No|
|Crear y modificar<br>Programas<br>Institucionales|Sí|No|No|No|
|Otorgar, extender<br>y revocar<br>coberturas<br>temporales|Sí|No|No|No|
|Aprobar o<br>rechazar<br>solicitudes de<br>acceso de<br>Invitado|Sí|No|No|No|
|Consultar la<br>auditoría|Sí|No|No|No|
|Registrar y<br>modificar<br>información de su<br>país asignado|Sí (todos)|Sí|No|No|
|Registrar y<br>modificar<br>información de<br>otropaís|Sí|Solo con<br>cobertura<br>temporal vigente|No|No|
|Consultar<br>información de|Sí|Sí|No|No|
|otrospaíses|||||
|Consultar la<br>información<br>habilitada en<br>modo lectura|Sí|Sí|Sí|No|
|Consultar el sitio<br>público<br>institucional|Sí|Sí|Sí|Sí|



## **3. Visibilidad de la información por rol** 

La tabla siguiente determina qué información puede ver cada rol. La restricción se aplica en el servidor, con independencia de lo que muestre la interfaz. Los criterios de aceptación de HU23 y los requerimientos RF09 y RF12 se refieren a esta tabla. 

|**Información**|**Visitante**|**Invitado**|**Coordinador**|**Administrador**|
|---|---|---|---|---|
|Descripción<br>institucional de<br>FGE y de sus<br>Programas|Sí|Sí|Sí|Sí|
|Cifras agregadas<br>por país<br>(Organizaciones<br>acompañadas,<br>beneficiarios,<br>Acciones|Sí|Sí|Sí|Sí|
|ejecutadas)|||||
|Contenido<br>multimedia<br>marcado<br>explícitamente|Sí|Sí|Sí|Sí|
|comopublicable|||||
|Nombre, tipo,<br>país, región y<br>comuna de una<br>Organización|No|Sí|Sí|Sí|
|Descripción<br>general, público<br>objetivo y número<br>de beneficiarios|No|Sí|Sí|Sí|
|Planes de<br>Intervención:<br>nombre, objetivo,<br>estado y<br>porcentaje de<br>avance|No|Sí|Sí|Sí|
|Acciones:<br>nombre, fechas y<br>estado|No|No|Sí|Sí|
|Evidencias no<br>marcadas como|No|No|Sí|Sí|
|publicables|||||
|Datos de<br>contacto de<br>personas<br>(teléfono, correo,<br>dirección)|No|No|Sí|Sí|



|Expediente legal y<br>documentos de<br>identidad|No|No|Sí|Sí|
|---|---|---|---|---|
|Actas de reunión<br>y nómina de<br>asistentes|No|No|Sí|Sí|
|Compromisos y<br>sus responsables|No|No|Sí|Sí|
|Identidad del<br>donante en una<br>Donación|No|No|Sí|Sí|
|Solicitudes de cotización recibidas|No|No|Sí|Sí|
|Registro de<br>auditoría|No|No|No|Sí|



Ajuste de T02 autorizado por Diego el 22 de octubre de 2026, tras contrastar la conversación con Katherine y Santiago del 20 de agosto: el Invitado consulta objetivos, estado y porcentaje de los Planes, sin el desglose de Acciones. Este ajuste no cambia el mecanismo de aprobación ni atribuye a la clienta la regla posterior de 24 horas.

FGE ha manifestado su intención de otorgar al Invitado un acceso de lectura amplio. El alcance definitivo de la columna «Invitado» queda sujeto a la validación de privacidad y tratamiento de datos personales indicada en el apartado de decisiones pendientes. 

## **4. Historias de Usuario** 

## **ADMINISTRACIÓN** 

### **HU01 | Gestión de cuentas de Coordinadores** 

|**COMO**|Administrador,|
|---|---|
|**QUIERO**|gestionar (crear, modificar, activar y bloquear el acceso) las cuentas de los<br>Coordinadores y su país asignado|
|**PARA**|administrar la delegación territorial de FGE garantizando la continuidad e<br>integridad de los datos históricos.|



#### **Criterios de aceptación** 

- Dado un Administrador autenticado, cuando registra un Coordinador indicando nombre, correo electrónico y país principal, entonces la cuenta queda creada y el Coordinador puede iniciar sesión con ese correo. 

- Dado un intento de crear un Coordinador sin país principal, cuando se envía el formulario, entonces el sistema rechaza el registro e indica el campo faltante. 

- El Administrador puede activar y desactivar una cuenta de Coordinador con registros creados, cuando el Administrador la desactiva, entonces esa cuenta no puede iniciar sesión y todos sus registros permanecen visibles con su autoría original. 

- Dado un Administrador que modifica el país principal de un Coordinador, cuando el cambio se guarda, entonces en el siguiente inicio de sesión de ese Coordinador el sistema aplica los permisos del nuevo país y no los del anterior. 

- Dado un Coordinador autenticado, cuando intenta administrar cuentas o modificar su propio rol o el de otro usuario, entonces el sistema deniega la operación y la registra en la auditoría. 

- Dado el sistema en operación, cuando se intenta desactivar la última cuenta activa con rol de Administrador, entonces el sistema lo impide. 

### **HU02 | Gestión de países** 

|**COMO**|Administrador,|
|---|---|
|**QUIERO**|registrar y configurar los perfiles de los países de operación,|



**PARA** 

establecer el primer nivel jerárquico del sistema que permita segmentar la información, los archivos y los accesos de cada territorio. 

#### **Criterios de aceptación** 

- El sistema debe inicializarse obligatoriamente con los tres nodos territoriales bases ya creados: Chile, Argentina y Uruguay. 

- Dado que el administrador registra un nuevo país, cuando complete el formulario, entonces el sistema debe exigir como mínimo: "Nombre del país", "Código de área telefónica" y "Zona horaria local". 

- Dado que se registra un territorio, cuando se guarde en la base de datos alojada en la nube, entonces debe configurarse automáticamente como un nodo territorial independiente del cual cuelguen las Organizaciones, permitiendo la escalabilidad sin alterar el esquema relacional central. 

- Dado que el sistema tiene un enfoque "Mobile First" para visitas a terreno, cuando el administrador o los Coordinadores naveguen por el listado de países desde un teléfono móvil, entonces los componentes de selección y los botones de acción deben cumplir las condiciones de tamaño e identidad visual definidas en RNF11 y RNF12. 

### **HU03 | Gestión de Programas Institucionales** 

|**COMO**|Administrador|
|---|---|
|**QUIERO**|registrar y actualizar los Programas Institucionales de la Fundación Gestionar<br>Esperanzas,|
|**PARA**|mantener disponibles las líneas estratégicas bajo las cuales los Coordinadores<br>desarrollarán los Planes de Intervención.|



#### **Criterios de aceptación**

- Dado que el Administrador consulta o administra el catálogo de Programas, entonces los Programas se mantienen como información global de FGE, independiente del país seleccionado y sin pertenencia a una Organización.

- Dado que el sistema se inicializa por primera vez, cuando el Administrador ingresa al módulo, entonces deben estar disponibles los seis programas preconfigurados (Programa de Formalización, Espacios con Valor, Referentes al Frente, Una vuelta +, Voluntariado Corporativo Una hora para salvar al mundo, y Donación de Recursos a Organizaciones Comunitarias). 

- Dado que el Administrador crea un programa, cuando presiona guardar, entonces el sistema exige completar campos de texto para el nombre, objetivo general, objetivos específicos, descripción o contexto, líneas de acción y resultados esperados. 

- Dado que el Administrador registra las líneas de acción de un Programa, cuando guarda cada una de ellas, entonces el sistema exige asociarle su propio resultado esperado, dado que cada línea produce una salida distinta y verificable. 

- Dado que el Administrador adjunta una imagen representativa, cuando sube el archivo, entonces el sistema debe validar que sea formato JPG, PNG o WebP, convirtiéndola automáticamente a WebP con un peso menor a 600 KB. 

- Dado que el Administrador cambia un programa a estado "Cerrado/Histórico", cuando un Coordinador intente crear un Plan de Intervención, entonces el programa inactivo no aparecerá en el menú de selección, pero los planes creados en el pasado conservarán su información intacta para consulta. 

- Dado que FGE modifique en el futuro su listado de programas, cuando el Administrador registre los cambios, entonces no se requiere ninguna modificación del código, ya que los Programas son datos administrables.

- Dado que el Administrador archiva una línea de acción de un Programa, cuando se guarda el cambio, entonces las Acciones que ya la referencian conservan su referencia para consulta y la línea deja de ofrecerse para nuevas asignaciones, conforme a RF103. El archivado conserva el antecedente mediante borrado lógico.

### **HU04 | Gestión de cobertura temporal entre países** 

**COMO** Administrador, asignar permisos temporales con fecha de inicio y caducidad para que un **QUIERO** Coordinador opere en un país distinto al suyo asegurar la continuidad del seguimiento a las organizaciones si el profesional **PARA** titular de ese territorio (Chile, Argentina o Uruguay) se ausenta. 

#### **Criterios de aceptación** 

- Dado que el Administrador otorga una cobertura, cuando guarde los cambios, entonces el sistema debe requerir obligatoriamente la selección del Coordinador, el país adicional, el motivo, la fecha de inicio y la fecha de término. 

- Dado que un coordinador ingresa al sistema con una cobertura vigente, cuando acceda desde un teléfono móvil en terreno, entonces debe visualizar un selector colapsable (tipo menú hamburguesa o pestaña superior desplegable) que le permita cambiar explícitamente entre la vista de su "País Principal" y el "País Autorizado". 

- Dado que el coordinador cambia de territorio utilizando el selector, cuando la pantalla se actualice, entonces el sistema debe segmentar inmediatamente la vista jerárquica para mostrar única y exclusivamente el listado de organizaciones (comedores/OSCs) pertenecientes a ese país seleccionado, impidiendo el cruce de archivos o registros. 

- Dado que se alcanza la fecha de término de la cobertura temporal, cuando finalice el día a las 23:59 (zona horaria local), entonces el backend debe revocar de forma automática cualquier petición de escritura (POST, PUT, DELETE) originada por ese 

   - Coordinador fuera de su jurisdicción original, sin que ningun usuario deba revocar el permiso manualmente. 

- Dado que la ausencia del Coordinador titular se prolonga, cuando el Administrador extiende una cobertura vigente indicando una nueva fecha de término, entonces la extensión queda registrada como un evento propio en la auditoría, conservando la fecha de término anterior como antecedente. 

- Dado que el Coordinador titular se reincorpora antes de lo previsto, cuando el Administrador revoca la cobertura, entonces los permisos adicionales cesan de inmediato y la revocación queda registrada en la auditoría. 

- Dado un Coordinador cualquiera, cuando intenta otorgarse a sí mismo o a otro Coordinador una cobertura temporal, entonces el sistema deniega la operación. La cobertura temporal es la única vía admitida para cubrir una ausencia: el sistema no requiere ni permite el uso compartido de credenciales entre personas. 

### **HU05 | Consulta de auditoría** 

|**COMO**|Administrador,|
|---|---|
||consultarun log de auditoría filtrable que registre todas las acciones de|
|**QUIERO**|creación, edición y eliminación (borrado lógico) realizadas en las entidades del<br>sistema,|
|**PARA**|garantizar la trazabilidad inalterable sobre qué encargado modificó la<br>información de cada país.|



#### **Criterios de aceptación** 

- Dado que el administrador ingresa al módulo de auditoría, cuando necesite localizar un evento, entonces el sistema debe permitirle filtrar obligatoriamente por: usuario responsable, país, rango de fechas, tipo de operación (creación, modificación, eliminación) y entidad afectada (ej. organización, programa, acta). 

- Dado que un Coordinador ejecuta cualquiera de las operaciones enumeradas en RF64, cuando la acción se complete, entonces el sistema debe registrar automáticamente en el log: usuario responsable, rol, fecha, hora respetando la zona horaria del país, IP de origen, tipo de operación y el registro exacto afectado. 

- Dado un registro de auditoría existente, cuando cualquier usuario, incluido el Administrador, intente modificarlo o eliminarlo, entonces el sistema lo impide. 

- Dado que el historial de auditoría necesita referenciar datos eliminados por los encargados, cuando se borre un registro en la plataforma, entonces el sistema debe 

aplicar un borrado lógico (soft delete) para impedir la eliminación física de nodos, manteniendo la consistencia de la auditoría. 

- Dada la descarga de un documento del expediente legal o la exportación de un reporte, cuando la operación se ejecute, entonces queda registrada en la auditoría identificando al usuario que la realizó. 

- Dado que la base de datos centralizada de los tres países acumulará miles de registros de auditoría, cuando el Administrador aplique los filtros de búsqueda, entonces la carga completa de la vista con los resultados debe cumplir el tiempo de respuesta definido en RNF14. 

- Dado que un usuario accede al reporte de auditoría desde un teléfono en terreno, cuando la tabla de datos se renderice en una pantalla pequeña, entonces el diseño debe colapsarse en una vista de una sola columna o utilizar un formato de tarjetas (cards) legibles para evitar el desbordamiento horizontal. 

## **OPERACIÓN DEL SISTEMA** 

### **HU06 | Acceso del Coordinador** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|iniciar sesión utilizando mi cuenta autorizada,|
|**PARA**|acceder a las funciones de gestión correspondientes a mi perfil y a mi país de<br>responsabilidad.|



#### **Criterios de aceptación** 

- Dado que el Coordinador ingresa al sistema, cuando introduce un correo electrónico y contraseña registrados válidos, entonces el sistema permite el acceso dentro del tiempo definido en RNF15, identificando su país principal asignado y abriendo la sesión. 

- Dado que se intenta iniciar sesión, cuando las credenciales ingresadas son incorrectas, entonces el sistema deniega el acceso, limpia el campo de contraseña y muestra un mensaje de error genérico que no releva si el error corresponde al correo o la contraseña. 

- Dados tres intentos fallidos consecutivos sobre la misma cuenta, cuando se realiza el cuarto intento, entonces el sistema lo bloquea durante 15 minutos conforme a RNF4 y registra el evento. 

- Dado que el Coordinador se encuentra autenticado, cuando presiona la opción de cerrar sesión, entonces el sistema invalida las credenciales activas y redirige al usuario a la pantalla principal de acceso. 

- Dado que un Coordinador olvida su contraseña, cuando solicita la recuperación ingresando su correo electrónico registrado, entonces el sistema envía un enlace temporal de un solo uso para reestablecer la clave. 

### **HU07 | Dashboard territorial** 

**COMO** Coordinador visualizar al ingresar a la plataforma un panel principal con el resumen métrico **QUIERO** de las intervenciones de mi país, monitorear el trabajo realizado, los planes pendientes y las tareas que **PARA** requieren atención prioritaria. 

#### **Criterios de aceptación** 

- Dado que el Coordinador inicia sesión exitosamente, cuando el sistema carga la pantalla principal, entonces el Dashboard debe renderizar por defecto los datos filtrados exclusivamente para el país principal asignado a dicho Coordinador. 

- Dado que el Dashboard se carga completamente, cuando el Coordinador visualiza la pantalla, entonces debe observar tarjetas con el total numérico exacto de Organizaciones y Planes de Intervención activos, incluyendo el porcentaje numérico de avance de estos últimos. 

- Dado que existen tareas con plazos críticos, cuando el Coordinador revisa el panel, entonces el sistema debe mostrar una lista de Acciones próximas a vencer o vencidas, permitiendo hacer clic sobre cada elemento para redirigir al usuario exactamente a la vista de detalle de dicho registro. 

- Dado un Plan de Intervención mostrado en cualquier vista, cuando se despliega, entonces se identifican siempre el nombre de la Organización y el nombre del Programa Institucional relacionado. 

### **HU08 | Navegación y búsqueda multipaís**

| | |
|---|---|
| **COMO** | Coordinador, |
| **QUIERO** | buscar y navegar entre Organizaciones, Planes y Acciones de los distintos países y consultar el catálogo global de Programas, |
| **PARA** | conocer el estado de otras intervenciones sin depender del Coordinador responsable de cada territorio. |

#### **Criterios de aceptación**

- Dado que el Coordinador se encuentra navegando en la plataforma, cuando utiliza el selector geográfico, entonces puede cambiar el país actualmente consultado dentro del tiempo de respuesta definido en RNF14.
- Dado que el usuario opera el buscador, cuando ingresa texto o aplica filtros, entonces puede buscar Organizaciones por nombre y segmentar la información por país o por Programa Institucional. El filtro por Programa obtiene las Organizaciones a través de sus Planes vinculados a ese Programa. La búsqueda por nombre es insensible a mayúsculas, minúsculas y acentos.
- Dado que el usuario navega por una intervención, entonces se mantiene identificable el contexto País → Organización → Programa → Plan de Intervención → Acción. Esta ruta expresa el contexto de interfaz; el vínculo de datos Organización–Programa se establece mediante el Plan.
- Dado que el usuario consulta el módulo de Programas, entonces accede al catálogo global de FGE y su ruta de navegación no queda subordinada a un país ni a una Organización.
- Dado que el Coordinador consulta la ficha de una Organización, entonces sus Programas relacionados se obtienen mediante los Planes de esa Organización, conforme a HU13 y RF33.
- Dado que un Coordinador consulta información de otro país distinto al suyo, cuando visualiza los datos en modo lectura, entonces el sistema bloquea cualquier intento de modificación, salvo que posea una cobertura temporal vigente autorizada por el Administrador.

## **ORGANIZACIÓN** 

### **HU09 | Registro de una Organización** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar una nueva Organización acompañada por FGE|
|**PARA**|disponer de una ficha única desde la cual gestionar posteriormente su<br>diagnóstico, sus Planes de Intervención y los Programas relacionados mediante esos Planes.|



#### **Criterios de aceptación** 

- Dado que el Coordinador posee permisos de gestión sobre un país, al acceder al registro de una nueva Organización, el sistema debe solicitar como mínimo: nombre de la Organización; nombre del representante legal, dirigente o líder; teléfono de contacto, indicando su tipo (fijo o móvil) y su titular (persona responsable, responsable legal u Organización); correo electrónico, indicando su titular; redes sociales; país; región/departamento; comuna/municipio/ciudad; dirección; tipo de Organización; público objetivo; número de beneficiarios atendidos; descripción general. 

- Cuando la Organización no posea correo electrónico o redes sociales, el sistema debe permitir seleccionar la opción "No posee" y permitir actualizar posteriormente dicha condición. 

- El tipo de Organización debe seleccionarse de las siguientes categorías: Comedor solidario/Merendero; Centro comunitario; Emprendimiento UV+; Otra. 

- Cuando se seleccione "Otra" como tipo de Organización, el sistema debe desplegar un campo de texto alfanumérico obligatorio de máximo 50 caracteres para que el Coordinador especifique el tipo. Si el Coordinador intenta guardar sin completar este campo, el sistema debe impedir el guardado y mostrar un mensaje indicando que el campo es obligatorio. 

- Solo un Coordinador con permisos sobre el país correspondiente puede registrar la Organización. Un usuario con rol Invitado no debe tener disponible la opción de registro. 

### **HU10 | Actualización y archivo histórico de una Organización** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|actualizar la información de una Organización y archivarla cuando deje de ser<br>acompañada por FGE,|
|**PARA**|mantener sus datos vigentes sin perder el historial del trabajo realizado.|



#### **Criterios de aceptación** 

- Dado que una Organización existe y pertenece a un país donde el Coordinador posee permisos de gestión, al acceder a su ficha, el Coordinador puede modificar sus antecedentes. 

- Dado que una Organización se encuentra en estado Activo, al seleccionar la opción de archivar, el sistema debe solicitar confirmación antes de cambiar su estado a Histórico/Inactivo. Al confirmar, la Organización conserva todos sus Planes, Acciones, Actas, Compromisos, Indicadores, Evidencias, Donaciones y demás antecedentes relacionados. 

- Los registros de Organizaciones en estado Histórico/Inactivo se muestran en una sección separada de las Organizaciones activas, con un indicador visual diferenciado (etiqueta "Histórico" y opacidad reducida). Sus datos permanecen disponibles en modo de solo lectura. 

- El Coordinador no puede modificar los antecedentes de una Organización en estado Histórico/Inactivo. 

- Dado que una Organización se encuentra en estado Histórico/Inactivo, al seleccionar la opción de reactivar, el sistema debe solicitar confirmación antes de cambiar su estado a Activo. Al confirmar, se restauran los permisos de edición sobre la 

Organización. 

### **HU11 | Registro y actualización del diagnóstico** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar y actualizar el diagnóstico de una Organización|
|**PARA**|conocer su situación actual e identificar las necesidades que pueden<br>abordarse mediante las intervenciones de FGE.|



#### **Criterios de aceptación** 

- Dado que una Organización existe y el Coordinador posee permisos de gestión sobre su país, cuando accede al diagnóstico, entonces el sistema debe permitir registrar los siguientes campos con sus respectivos límites: 

   - Misión de la Organización: campo de texto libre, máximo 500 caracteres. 

   - Visión de la Organización: campo de texto libre, máximo 500 caracteres. 

   - Existencia de espacio físico: selección Sí / No, campo obligatorio. 

   - Características de la infraestructura: campo de texto libre, máximo 500 caracteres. 

   - Espacios disponibles: campo de texto libre, máximo 500 caracteres. 

   - Recursos existentes: campo de texto libre, máximo 500 caracteres. 

   - Daños detectados: campo de texto libre, máximo 500 caracteres. 

   - Necesidades prioritarias: campo de texto libre, máximo 500 caracteres. 

   - Observaciones generales: campo de texto libre, máximo 1000 caracteres. 

- Dado que se crea un nuevo diagnóstico, cuando el Coordinador procesa el formulario, entonces todos los campos a excepción de "Existencia de espacio físico" deben ser opcionales, permitiendo completarlos o actualizarlos posteriormente. 

- Dado que la Organización corresponde a la actividad de un comedor solidario o merendero, cuando el Coordinador edita el diagnóstico, entonces el sistema debe permitir registrar el número general de raciones entregadas a sus beneficiarios mediante un campo numérico entero positivo, exigiendo además su periodicidad (diaria, semanal o mensual). 

- Dado que el Coordinador ingresa texto en los campos descriptivos, cuando intenta superar el límite permitido, entonces el sistema debe impedir la entrada de caracteres adicionales o mostrar una alerta indicando el límite. 

- Dado que el Coordinador guarda o actualiza exitosamente el diagnóstico, cuando el sistema procesa la solicitud, entonces debe registrar automáticamente la fecha exacta de la última actualización y vincular el diagnóstico de manera unívoca a la Organización correspondiente. 

## **INFORMACIÓN LEGAL** 

### **HU12 | Gestión del expediente legal de una Organización** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar la situación jurídica y documentación legal de una Organización,|
|**PARA**|conocer su estado de formalización y mantener sus antecedentes legales<br>centralizados y protegidos.|



#### **Criterios de aceptación** 

- Dado que una Organización existe y el Coordinador accede a su expediente legal, cuando configura la ficha, entonces el sistema debe exigir el registro obligatorio de si posee personalidad jurídica mediante tres opciones exclusivas: "Sí", "No" o "En proceso". 

- Dado que la Organización cuenta con personalidad jurídica, cuando el Coordinador completa el expediente, entonces el sistema debe permitir registrar, además: el tipo de personalidad jurídica (PJ, ONG, Fundación), el número de registro o identificación legal (RUT, CUIT u otro equivalente según el país), la fecha de constitución y la vigencia de la directiva. 

- Dado que se gestiona la documentación del expediente, cuando el Coordinador adjunta los respaldos, entonces el sistema debe permitir subir tres archivos independientes en formato PDF con un tamaño máximo de 10 MB cada uno: 

   - Documento de identidad / Cédula / DNI del representante legal. 

   - Documento de identificación legal (RUT, número de registro u otro equivalente según el país). 

   - Estatutos formales de la Organización. 

- Dado que el usuario intenta subir un archivo al expediente, cuando el archivo no corresponde al formato PDF o supera el límite de 10 MB, entonces el sistema debe rechazar la carga de inmediato y mostrar un mensaje claro indicando el formato y tamaño permitidos (por ejemplo: "Solo se permiten archivos PDF de hasta 10 MB"). 

- Dado que se procesan los documentos legales, cuando se revisa su estado, entonces el sistema permite asignar a cada uno una etiqueta de control: "Pendiente", "No aplica" o "Cargado" (donde el estado "Cargado" se asigna de forma automática solo cuando exista un archivo PDF efectivamente adjunto al registro). 

- Dado que el Coordinador necesita guardar la información del expediente legal, cuando existen documentos en estado "Pendiente", entonces el sistema debe permitir guardar los cambios exitosamente y adjuntar los archivos faltantes en fechas posteriores sin perder la información ya registrada. 

## **PROGRAMAS Y PLAN DE INTERVENCIÓN** 

### **HU13 | Consulta de los Programas de una Organización a través de sus Planes**

| | |
|---|---|
| **COMO** | Coordinador, |
| **QUIERO** | consultar los Programas Institucionales relacionados con una Organización mediante sus Planes de Intervención, |
| **PARA** | conocer los frentes de intervención de FGE desarrollados con ella y acceder a los Planes que materializan esa relación. |

#### **Criterios de aceptación**

- Dado que una Organización tiene Planes de Intervención, cuando el Coordinador consulta sus Programas relacionados, entonces la información se obtiene de los Programas referenciados por esos Planes, sin una asociación directa Organización–Programa.
- Dado que una Organización no tiene Planes de Intervención, cuando el Coordinador consulta sus Programas relacionados, entonces el sistema indica que todavía no existen Programas relacionados mediante Planes. No se exige asociar un Programa previamente para crear el primer Plan.
- Dado que una Organización tiene varios Planes dentro del mismo Programa, cuando el Coordinador consulta la relación, entonces puede acceder a esos Planes y distinguir las intervenciones registradas.
- Dado que un Programa pasa a Cerrado/Histórico, cuando el Coordinador consulta una Organización con Planes de ese Programa, entonces el Programa y sus Planes anteriores permanecen disponibles para consulta, conforme a RF15.
- Dado que el Coordinador desea crear un Plan, entonces utiliza la funcionalidad de HU14; HU13 no crea asociaciones directas ni realiza una selección de líneas para la Organización.
- La consulta respeta los permisos multipaís y la visibilidad definidos para cada rol; esta historia no concede permisos adicionales de escritura.

### **HU14 | Creación de un Plan de Intervención**

| | |
|---|---|
| **COMO** | Coordinador, |
| **QUIERO** | crear un Plan de Intervención que vincule una Organización con un Programa Institucional, |
| **PARA** | definir formalmente qué necesidad será abordada, sus objetivos, sus fechas y qué resultado se espera alcanzar. |

#### **Criterios de aceptación**

- Dado que el Coordinador crea un Plan de Intervención, cuando completa el formulario, entonces el sistema exige registrar mediante texto el nombre del Plan, la situación que aborda, el objetivo general, los objetivos específicos, el resultado esperado y el nombre del responsable.
- Dado que se intenta guardar el Plan de Intervención, cuando el sistema procesa la solicitud, entonces valida que el Plan esté vinculado obligatoriamente a una Organización activa y a un Programa Institucional activo mediante menús desplegables. El Coordinador debe tener permisos de gestión sobre el país de la Organización.
- Dado que la Organización no tiene Planes previos del Programa elegido, cuando el Coordinador crea el Plan, entonces el sistema permite guardarlo sin exigir una asociación directa Organización–Programa anterior.
- Dado que una Organización ya tiene un Plan dentro de un Programa, cuando el Coordinador registra otro Plan para una intervención distinta, entonces la combinación Organización–Programa no impide crear ese nuevo Plan.
- Dado que se configura el Plan, cuando el Coordinador determina los plazos, entonces el sistema exige seleccionar una fecha de inicio y una fecha de término mediante un calendario interactivo, y rechaza el registro si la fecha de término es anterior a la fecha de inicio.
- Dado que el Coordinador finaliza la configuración de la ficha del Plan de Intervención, cuando presiona guardar, entonces el sistema permite la creación exitosa sin exigir el registro de Acciones en ese momento. El Plan no incluye una selección de líneas de acción. Las líneas pertenecen al catálogo del Programa y su referencia opcional se realiza desde una Acción, conforme a RF103.
- Dado un Plan consultado desde cualquier vista, cuando se despliega, entonces se identifican el nombre de la Organización y el nombre del Programa relacionado.

## **EJECUCIÓN DEL PLAN** 

### **HU15 | Gestión de Acciones** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar las Acciones que componen un Plan de Intervención,|
|**PARA**|descomponer el Plan en actividades concretas que puedan ejecutarse y<br>monitorearse.|



#### **Criterios de aceptación** 

- Dado que el Coordinador ingresa al módulo de ejecución, cuando registra una nueva Acción, entonces el sistema exige completar obligatoriamente: el nombre de la Acción, el responsable, la fecha de inicio, la fecha de término y el estado inicial. 

- Dado que se configura el estado de una Acción, cuando el usuario despliega las opciones, entonces el sistema permite asignar exclusivamente uno de los siguientes estados: No iniciada, En desarrollo, Cancelada o Cumplida. 

##### Además: 

- **Cancelación obligatoria con motivo:** Dado que el usuario cambia el estado de una Acción a "Cancelada", cuando intenta guardar los cambios dejando el campo de texto "Motivo de cancelación" vacío, entonces el sistema impide el guardado, resalta el campo obligatorio y despliega el mensaje de error: _"Debe ingresar un motivo para cancelar la acción"_ . 

- **Condición automática de Vencimiento (Regla de tiempo):** Dada una Acción en estado "No iniciada" o "En desarrollo", cuando la fecha actual del sistema supera la "fecha de término" estipulada, entonces el sistema le asigna automáticamente la condición o etiqueta visual de **"Vencida"** en las vistas y listados. 

- **Gestión de Evidencias opcionales:** Dada la creación o edición de una Acción, cuando el usuario deja la sección "Evidencias" (campo de carga de archivos adjuntos y/o enlaces) vacía y presiona guardar, entonces el sistema procesa la operación exitosamente. Las evidencias no son bloqueantes y el sistema permite adjuntarlas en cualquier edición posterior de la Acción. 

- **Trazabilidad y actualización de estados:** Dada una Acción ya registrada (que no se encuentre en un estado terminal como "Cumplida" o "Cancelada"), cuando el Coordinador ingresa a modificarla, entonces el sistema permite cambiar su estado mediante el menú desplegable y guarda el cambio de forma inmediata tras confirmar la edición.

#### **Criterios de aceptación de la línea de acción opcional (RF103)**

- Dado que el Coordinador crea una Acción con los campos obligatorios completos, cuando no selecciona una línea de acción, entonces el sistema permite guardar la Acción vinculada a su Plan.
- Dado que el Coordinador selecciona una línea para una Acción, cuando guarda, entonces el sistema valida que la línea pertenezca al Programa del Plan y que no esté archivada para esa nueva asignación.
- Dada una línea perteneciente a otro Programa, cuando se intenta asignarla a la Acción, entonces el sistema rechaza el guardado e indica que la línea debe pertenecer al Programa del Plan. La validación se aplica en el servidor, aunque la solicitud no provenga del formulario.
- Dado que el Coordinador tiene permisos para editar una Acción, cuando añade, cambia o quita su línea opcional, entonces el sistema guarda el cambio y lo registra en auditoría conforme a RF64 y RF96. Una nueva línea debe cumplir las mismas validaciones que en la creación.
- Dada una Acción que referencia una línea archivada, cuando se consulta o se editan otros datos de la Acción, entonces se conserva la referencia existente. Esa línea no se ofrece para nuevas asignaciones.
- Dado que una Acción tiene o no tiene una línea seleccionada, entonces sigue perteneciendo a su Plan y mantiene sus propias fechas, responsable y estado. Seleccionar una línea no genera Acciones automáticamente ni altera el cálculo del avance de RF36.

### **HU16 | Registro de Actas de Reunión** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar las reuniones realizadas durante la ejecución de un Plan o una Acción,|
|**PARA**|mantener un historial estructurado de los temas tratados, los participantes y<br>las decisiones adoptadas.|



#### **Criterios de aceptación** 

Dado un Plan o una Acción, cuando se registra un Acta, entonces el sistema exige: 

- Plan o Acción relacionada (Menú desplegable autocompletable); 

- fecha de la reunión (Selector de fecha/calendario); 

- Asistentes (Selector múltiple de usuarios del sistema + campo de texto libre para externos); 

- objetivo de la reunión (Campo de texto); 

- notas u observaciones (Campo de área de texto enriquecido, opcional). 

Además: 

- **Autocompletado de contexto (Plan/Acción):** Dado el formulario de nueva Acta, si el usuario ingresa desde el detalle de un Plan o Acción específico, entonces el campo "Plan o Acción relacionada" se autocompleta con dicho registro y se bloquea (solo lectura). Si ingresa desde el menú general, el campo se muestra como un buscador autocompletable. 

- **Propuesta de fecha y validación:** Dado el campo "Fecha de la reunión", al abrir el formulario, el sistema autocompleta por defecto la fecha actual del sistema. El usuario puede modificarla, pero el sistema valida que no se ingresen fechas futuras (desplegando un error si esto ocurre: _"La fecha del acta no puede ser futura"_ ). 

- **Formato del campo Asistentes:** Dado el campo "Asistentes", el sistema ofrece un selector múltiple que busca en la base de datos de usuarios registrados. Adicionalmente, incluye una opción o campo de texto libre contiguo para que el Coordinador pueda escribir manualmente los nombres de asistentes externos que no tienen cuenta en el sistema. 

- **Historial y ordenamiento sin sobreescritura:** Dado un Plan o Acción que posee múltiples reuniones, cuando se consulta su historial, entonces el sistema muestra el listado completo de todas las Actas registradas (sin reemplazar ni agrupar las anteriores), ordenadas por fecha de forma **descendente** (la reunión más reciente aparece en la parte superior de la lista). 

- **Validación de campos obligatorios:** Dado el formulario de registro, cuando el usuario intenta guardar dejando campos obligatorios vacíos (Plan/Acción, fecha, asistentes u objetivo), el sistema detiene la operación, resalta los campos faltantes en rojo y despliega el mensaje de error: _"Debe completar todos los campos obligatorios para registrar el Acta"_ . 

- **Vinculación directa de compromisos:** Dada la creación de un Acta, si el usuario registra Compromisos en esa misma instancia, al guardar el Acta el sistema genera automáticamente la relación en la base de datos, de modo que al consultar el Acta, los compromisos aparecen embebidos en su detalle. 

### **HU17 | Registro y seguimiento de Compromisos** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar los compromisos acordados durante una Acción o reunión,|
|**PARA**|identificar qué se acordó, quién debe realizarlo y cuándo debe cumplirse.|



#### **Criterios de aceptación** 

- Dado que el Coordinador define un acuerdo, cuando registra un compromiso, entonces el sistema exige indicar: una descripción concreta del acuerdo, el responsable asignado, la información de contacto del responsable, la fecha límite y el estado de cumplimiento. 

Además: 

- Dado el formulario de registro de un Acta, cuando el Coordinador ingresa a la sección de compromisos, entonces el sistema permite agregar dinámicamente uno o varios compromisos de forma iterativa antes de guardar el Acta final, quedando todos asociados a la misma. 

- Dado el formulario de creación de un Compromiso, el sistema le asigna por defecto el estado "Pendiente". Cuando un Coordinador edita posteriormente el compromiso, entonces el sistema le permite alternar el estado únicamente entre "Pendiente" y "Cumplido", guardando registro del cambio. 

- Dado un Compromiso en estado "Pendiente" cuya fecha límite es anterior a la fecha actual del sistema, al visualizar la tabla de seguimiento, entonces el sistema resalta visualmente la fila (ej. texto en rojo o etiqueta "Vencido"), pero internamente mantiene su estado como "Pendiente" hasta que el Coordinador lo marque manualmente como "Cumplido". 

- Dado el detalle de un Compromiso ya registrado, cuando el usuario abre su vista de consulta, entonces el sistema muestra el nombre del "Acta" y/o la "Acción" de origen en formato de hipervínculo, permitiendo hacer clic sobre ellos para navegar directamente a los detalles de esos registros. 

### **HU18 | Gestión de Evidencias** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|adjuntar y consultar evidencias asociadas al trabajo realizado,|
|**PARA**|respaldar documentalmente las actividades y los resultados de una<br>intervención.|



#### **Criterios de aceptación** 

- Dado que el Coordinador se encuentra gestionando una intervención, cuando adjunta evidencias, entonces el sistema permite subir fotografías, videos, Actas, documentos PDF u otros archivos permitidos, vinculándolos unívocamente al registro que respaldan. 

- Dado que un archivo es incorporado con éxito al sistema, cuando se almacenan sus datos, entonces cada Evidencia debe mantener un registro de origen, la fecha exacta de incorporación, el usuario responsable que la incorporó y una descripción de texto. 

- Dada una Evidencia que contiene personas identificables, cuando se la carga, entonces el sistema exige declarar que se cuenta con el consentimiento correspondiente y, tratándose de personas menores de edad, con el consentimiento de su madre, padre o tutor legal. La declaración queda registrada junto con su fecha y el usuario que la efectuó. 

- Dada una Evidencia, cuando el Coordinador la marca como publicable, entonces queda disponible para el sitio público institucional. Si no se la marca, no es accesible fuera del sistema de gestión. 

- Dado que se registra una Acción nueva, cuando se completa su creación, entonces la Evidencia no es obligatoria en ese momento, permitiendo incorporarla posteriormente (por ejemplo, mediante una fotografía de cierre registrada días después de su ejecución). 

### **HU19 | Registro de Indicadores y Resultados** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|utilizar indicadores estandarizados en las Acciones y registrar los resultados<br>obtenidos,|
|**PARA**|medir el cumplimiento de las intervenciones utilizando criterios comparables<br>entre Organizaciones y países.|



#### **Criterios de aceptación** 

- Dado que el Coordinador accede al sistema, cuando gestiona una Acción, entonces la plataforma debe disponer inicialmente de un catálogo estandarizado e invariable de Indicadores que contempla: Número de beneficiarios, Número de participantes, Número de capacitaciones, Número de raciones y Acciones ejecutadas. 

- Dado que se seleccionan métricas, cuando el Coordinador configura la Acción, entonces el sistema permite asociar uno o más Indicadores del catálogo y registrar para cada uno una meta o valor esperado. 

- Dado que la intervención avanza o finaliza, cuando el Coordinador actualiza los datos, entonces el sistema permite registrar posteriormente el resultado obtenido, dejando la meta y el resultado disponibles para el seguimiento y la generación de reportes bajo criterios consistentes entre los distintos países. 

### **HU20 | Registro de Donaciones y Recursos** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|registrar las donaciones, recursos o aportes entregados durante una<br>intervención,|
|**PARA**|mantener trazabilidad sobre su origen, valorización, recepción y entrega.|



#### **Criterios de aceptación** 

- Dado que se gestiona una donación, cuando el Coordinador ingresa al formulario, entonces el sistema exige registrar obligatoriamente la fecha, el país, la Organización receptora y el Programa institucional relacionado cuando corresponda. 

- Dado que se completa el registro de origen, cuando se especifican los datos, entonces el sistema permite registrar si el donante es una empresa, persona u Organización, indicando su respectivo tipo y origen. 

- Dado que se definen los bienes o aportes, cuando se procesa la donación, entonces 

   - el sistema permite clasificarla explícitamente como: Dinero, Producto, Servicio, Insumos u Otro, registrando además su descripción, cantidad y unidad. 

- Dado que se calculan los montos, cuando se completa la ficha, entonces el sistema permite registrar el valor monetario estimado, la moneda y el método de valorización, manteniendo la Donación en uno de los siguientes estados: Comprometida, Recibida, Entregada o Cerrada. 

- Dado que se requiere constancia de la gestión, cuando se cierra el proceso, entonces 

   - el sistema permite adjuntar uno o más respaldos físicos o digitales, tales como comprobante, Acta de entrega, certificado o fotografía. 

## **SEGUIMIENTO** 

**HU21 | Seguimiento de Acciones y niveles de atención** 

**COMO** Coordinador, **QUIERO** visualizar el estado operativo y el nivel de atención de las Acciones bajo mi 

responsabilidad mediante un sistema de alertas, priorizar el trabajo pendiente y prevenir vencimientos en los compromisos **PARA** asumidos con la comunidad. 

#### **Criterios de aceptación** 

- Dada una Acción, cuando se la consulta, entonces se muestran por separado su estado (No iniciada, En desarrollo, Cancelada o Cumplida) y su nivel de urgencia (calculado a partir de la fecha de término). Ambos son ejes independientes. 

- Dada una Acción no cumplida a la que restan **más de 15 días** para su fecha de término, cuando se la consulta, entonces su nivel de urgencia es **verde** . 

- Dada una Acción no cumplida a la que restan **15 días o menos y más de 5** , cuando se la consulta, entonces su nivel de urgencia es **amarillo** . 

- Dada una Acción no cumplida a la que restan **5 días o menos** , cuando se la consulta, entonces su nivel de urgencia es **rojo** . 

- Dada una Acción cuya fecha de término ya transcurrió y que no ha sido cumplida ni cancelada, cuando se consultan las vistas de seguimiento, entonces permanece destacada hasta que su estado cambie. 

- Dado el nivel de urgencia mostrado, cuando se lo presenta en pantalla, entonces se acompaña de un ícono o etiqueta de texto, de modo que sea distinguible sin depender del color. 

- Dado que la urgencia se calcula en cada consulta, cuando un usuario intenta modificarla directamente, entonces el sistema no lo permite, ya que no es un dato editable. 

## **REPORTABILIDAD** 

### **HU22 | Generación de Reportes** 

|**COMO**|Coordinador,|
|---|---|
|**QUIERO**|generar reportes consolidados sobre las intervenciones registradas,|
|**PARA**|analizar los resultados del trabajo de Fundación Gestionar Esperanza y|
||disponer de un documento formal para rendición de cuentas.|



#### **Criterios de aceptación** 

- Dado que el Coordinador ingresa al formulario de reportes, cuando configura la consulta, entonces el sistema permite seleccionar obligatoriamente un rango de 

fechas (fecha de inicio y fecha de término) y filtrar por país, Organización, Programa, Indicadores y resultados. 

- Dado que un reporte configurado es generado por el sistema, cuando se procesa la solicitud, entonces consolida de forma estructurada Organizaciones y beneficiarios, Planes y Acciones, Acciones ejecutadas, Compromisos cumplidos, Donaciones e Indicadores con sus resultados, aplicando estrictamente los filtros seleccionados. 

- Dado que un reporte ya ha sido generado, cuando el Coordinador lo consulta, entonces el sistema permite visualizarlo de forma interactiva en la pantalla antes de proceder con su exportación definitiva. 

- Dado que se genera un reporte destinado a donantes u organismos externos, cuando el archivo es exportado, entonces debe contener únicamente información agregada, omitiendo por completo datos de contacto, documentos legales e identidad de personas. 

- Dado que se ejecuta la exportación de un reporte, cuando el proceso finaliza, entonces la acción queda registrada automáticamente en la auditoría indicando el usuario responsable, la fecha, la hora y los filtros utilizados. 

- Dado que el Coordinador exporta el reporte validado, cuando se ejecuta la descarga, entonces el sistema genera dentro del tiempo definido en RNF17 un archivo con extensión PDF que respeta la estructura gráfica y los logotipos oficiales de la fundación. 

## **INVITADO** 

### **HU23 | Consulta limitada como Invitado** 

|**COMO**|Invitado,|
|---|---|
|**QUIERO**|acceder a la plataforma mediante un enlace enviado a mi correo electrónico,|
|**PARA**|consultar la información de FGE sin disponer de permisos de modificación.|



**Criterios de aceptación** 

- Dada la pantalla de acceso de la plataforma, cuando una persona externa selecciona la opción de ingreso como Invitado, entonces se le solicita su nombre completo y su correo electrónico, y opcionalmente la institución que representa y el motivo de la consulta. 

- Dada una solicitud enviada, cuando el Administrador la revisa, entonces puede aprobarla o rechazarla, y solo la aprobación genera el envío del enlace de acceso. 

- Dado un enlace de acceso enviado, cuando el Invitado lo utiliza, entonces accede en modo de solo lectura y el sistema registra su identidad declarada junto con la fecha y hora del ingreso. 

- Dado un enlace ya utilizado o cuya vigencia expiró, cuando se intenta usarlo nuevamente, entonces el sistema deniega el acceso y exige una nueva solicitud. 

- Dado un Invitado con sesión activa, cuando intenta crear, modificar o eliminar cualquier registro por la interfaz o por petición directa al servidor, entonces la operación es rechazada. 

- Dado un Invitado con sesión activa, cuando consulta la plataforma, entonces solo accede a la información habilitada en la tabla de visibilidad por rol del presente documento. 

- Dado un acceso de Invitado vigente, cuando el Administrador lo revoca, entonces la sesión deja de ser válida de inmediato. 

## **Cotización** 

### **HU24 | Solicitud de cotización desde el sitio público.** 

|**COMO**|Visitante del sitio público,|
|---|---|
|**QUIERO**|Solicitar una cotización desde el sitio web público de FGE, sin ingresar al<br>sistema de gestión,|
|**PARA**|que el Coordinador del país correspondiente lo gestione con la Organización y<br>quede trazabilidad de lo solicitado.|



#### **Criterios de aceptación** 

- Dado el sitio web público de FGE, cuando una persona externa lo consulta, entonces encuentra dos accesos claramente diferenciados y separados: “Acceso a la plataforma interna” y “Solicitud de cotización”. 

- Dado el acceso de cotización, cuando la persona externa lo utiliza, entonces consulta el catálogo de productos y servicios de Organizaciones activas sin requerir cuenta ni credenciales.

- Dado el catálogo, cuando la persona añade productos, entonces puede revisar sus cantidades, quitar productos y vaciar el carrito antes de completar la solicitud. Cada solicitud reúne productos de un mismo país.

- Dado un carrito con productos disponibles, cuando la persona continúa, entonces accede al formulario público de solicitud, separado del acceso a gestión.

- Dado el formulario de cotización, cuando la persona lo completa, entonces el sistema exige su nombre, su correo electrónico, la Organización o el tipo de producto 

   - servicio solicitado y una descripción de lo requerido, y admite opcionalmente su teléfono y una cantidad estimada. 

- Dado el listado de Organizaciones y de sus productos o servicios que ofrece el formulario, cuando se muestra, entonces proviene del sistema de gestión y contiene únicamente Organizaciones activas, sin exponer datos de contacto ni antecedentes internos. 

- Dada una solicitud de cotización enviada, cuando el sistema la procesa, entonces la registra y la remite por correo electrónico al Coordinador responsable del país de la Organización destinataria. 

- Dada una solicitud de cotización registrada, cuando el Coordinador la consulta desde la plataforma interna, entonces ve quién la envió, qué solicitó y en qué fecha, y puede actualizar su estado. 

- Dada la persona externa que envió la solicitud, cuando el sistema la confirma, entonces recibe un acuse por correo electrónico. El seguimiento posterior ocurre fuera del sistema. 

- Dado el módulo de cotización, cuando se lo implementa, entonces no incorpora pasarela de pago, cálculo de despacho ni seguimiento de pedidos, y no otorga a quien lo usa acceso alguno al sistema de gestión. 

## **SITIO PÚBLICO** 

### **HU25 | Consulta del sitio público institucional** 

|**COMO**|Visitante del sitio público,|
|---|---|
|**QUIERO**|Conocer el trabajo de FGE desde su sitio web sin identificarme,|
|**PARA**|informarme sobre la institución y, si lo requiero, solicitar un acceso al sistema<br>de gestión.|



#### **Criterios de aceptación** 

- Dado un visitante sin autenticar, cuando accede al sitio público, entonces consulta la información institucional de FGE y la descripción de sus Programas Institucionales. 

- Dado el sitio público, cuando el visitante llega a la portada, entonces encuentra los accesos a la plataforma interna, al catálogo y solicitud de cotización y al formulario de acceso como Invitado, con destinos diferenciados.

- Dado el sitio público, cuando muestra cifras, entonces estas son agregadas por país y no permiten identificar Organizaciones ni personas. 

- Dado el contenido multimedia del sitio público, cuando se lo consulta, entonces contiene únicamente Evidencias marcadas explícitamente como publicables. 

- Dado un visitante sin autenticar, cuando intenta acceder a una dirección del sistema de gestión, entonces el sistema lo redirige a la pantalla de acceso sin revelar la existencia ni el contenido del registro solicitado. 

- Dado el sitio público, cuando el visitante desea consultar información no publicada, entonces dispone del formulario de solicitud de acceso como Invitado descrito en HU23. 

## **5. Requerimientos Funcionales** 

**Acceso, usuarios y permisos** 

|**ID**|**Requerimiento**|**HU**<br>**relacionada**|
|---|---|---|
|**RF01**|El sistema debe permitir al**Administrador y a los Coordinadores**iniciar y<br>cerrar sesión utilizando una cuenta registrada.|HU01, HU06|
|**RF02**|El sistema debe permitir al**Administrador y Coordinadores**recuperar el<br>acceso a su cuenta mediante un enlace de restablecimiento de un solo<br>uso enviado a su correo electrónico registrado, se enviará un enlace de<br>recuperación de contraseña de un solo uso, con una vigencia de 30<br>minutos.|HU06|
|**RF03**|El sistema debe permitir exclusivamente al**Administrador**crear,<br>consultar, modificar, activar y desactivar cuentas de Coordinadores,<br>registrando como mínimo nombre, correo electrónico y país principal<br>asignado|HU01|
|**RF04**|El sistema debe permitir exclusivamente al Administrador registrar y<br>modificar los países en que opera FGE, exigiendo como mínimo nombre<br>del país, código de área telefónica y zona horaria local, y manteniendo<br>inicialmente habilitados Chile, Argentina y Uruguay.|HU02|
|**RF05**|El sistema debe permitir: (a) al Administrador gestionar la información de<br>todos los países; (b) al Coordinador crear, modificar y eliminar registros<br>únicamente en su país principal y en los países adicionales con cobertura<br>temporal vigente; (c) al Coordinador consultar información de otros<br>países, aunque no tenga permisos de modificación.|HU01, HU08|
|**RF06**|El sistema debe permitir exclusivamente al**Administrador**otorgar a un<br>Coordinador permisos temporales de gestión sobre un país adicional,<br>indicando Coordinador, país autorizado, motivo, fecha de inicio y fecha de<br>término.|HU04|
|**RF07**|El sistema debe denegar automáticamente, a partir de las 23:59 de la<br>fecha de término de una cobertura temporal en la zona horaria local del<br>país autorizado, cualquier intento de modificación de registros de ese<br>país, sin requerir que ningún usuario revoque el permiso manualmente.|HU04|
|**RF08**|Cuando un Coordinador posea una cobertura temporal vigente, el sistema<br>debe permitirle cambiar explícitamente entre su país principal y el país<br>adicional autorizado, sin mezclar los registros de ambos territorios en una<br>misma vista operacional.|HU04|
||El sistema debe permitir exclusivamente al Administrador extender una||
|**RF66**|<br>cobertura temporal vigente mediante el registro de una nueva fecha de<br>término, conservando la fecha anterior como antecedente auditable, y<br>revocarla de forma anticipada con efecto inmediato.|HU04|
|**RF67**|El sistema no debe requerir ni permitir el uso compartido de credenciales<br>entre usuarios para suplir la ausencia de un Coordinador. La cobertura<br>temporal es la única vía admitida.|HU04|



El sistema debe mantener una única cuenta con rol de Administrador, **RF68** impedir que un Coordinador modifique su propio rol o el de otro usuario y HU01, HU05 bloquear la desactivación de la última cuenta activa con ese rol. 

### **Acceso del Invitado** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF09**|El sistema debe permitir registrar una solicitud de acceso de Invitado<br>indicando nombre completo y correo electrónico como datos obligatorios, e<br>institución y motivo de la consulta como datos opcionales.|HU23|
|**RF10**|El sistema debe permitir exclusivamente al Administrador aprobar o rechazar<br>cada solicitud de acceso de Invitado. Solo tras la aprobación el sistema<br>enviará al correo declarado un enlace de acceso en modo de consulta, de un<br>solo uso y con vigencia de 24 horas contadas desde su primera utilización.|HU23|
|**RF11**|El sistema debe mantener registro de la identidad asociada al acceso del<br>Invitado y de la fecha y hora en que dicho acceso fue utilizado, y permitir su<br>consulta al Administrador.|HU23|
|**RF12**|El sistema debe permitir al Invitado navegar y consultar exclusivamente la<br>información habilitada en la tabla de visibilidad por rol, sin poder crear,<br>modificar ni eliminar ningún registro.|HU23|
|**RF69**|El sistema debe permitir al Administrador revocar un acceso de Invitado<br>vigente, invalidando la sesión de forma inmediata.|HU23|
|**RF70**|El sistema debe aplicar la tabla de visibilidad por rol en el servidor, de modo<br>que la restricción se mantenga, aunque la petición se realice fuera de la<br>interfaz de usuario.|HU23,<br>HU25|



### **Programas institucionales**

Los Programas constituyen un catálogo global de FGE, transversal a los países. Las líneas de acción pertenecen a su Programa; su referencia opcional desde una Acción se define en RF103.

| **ID** | **Requerimiento** | **Historias** |
|---|---|---|
| **RF13** | El sistema debe permitir al Administrador registrar y modificar Programas Institucionales (nombre, objetivo general, objetivos específicos, imagen, descripción, líneas de acción, resultados esperados) y, cuando corresponda, referencias a ODS (Objetivos de Desarrollo Sostenible) o criterios ESG (Environmental, Social and Governance). | HU03 |
| **RF14** | El sistema debe permitir al Administrador mantener un Programa en estado **Activo** o cambiarlo a **Cerrado/Histórico**. | HU03 |
| **RF15** | Cuando un Programa cambie a **Cerrado/Histórico**, el sistema debe impedir su utilización para nuevos Planes de Intervención y conservar disponibles para consulta los Planes y antecedentes previamente asociados. | HU03 |
| **RF71** | El sistema debe disponer inicialmente de los seis Programas Institucionales definidos por FGE: Programa de Formalización, Espacios con Valor, Referentes al Frente, Una vuelta +, Voluntariado Corporativo "Una hora para salvar al mundo" y Donación de Recursos a Organizaciones Comunitarias. Los Programas se administran como datos y su modificación no debe requerir cambios en el código. | HU03 |
| **RF72** | El sistema debe permitir asociar a cada línea de acción de un Programa su propio resultado esperado. | HU03 |
| **RF73** | El sistema debe validar que la imagen representativa de un Programa corresponda a formato JPG, PNG o WebP, convirtiéndola automáticamente a WebP con un peso inferior a 600 KB. | HU03 |

### **Dashboard, navegación y búsqueda**

| **ID** | **Requerimiento** | **Historias** |
|---|---|---|
| **RF16** | El sistema debe mostrar al Coordinador, al iniciar sesión, un Dashboard correspondiente por defecto a su país principal, sin requerir una selección manual previa. | HU07 |
| **RF17** | El Dashboard debe mostrar organizaciones activas, planes activos, porcentaje de avance, Acciones próximas a vencer (según los umbrales definidos en RF57-RF58-RF59). | HU07 |
| **RF18** | El sistema debe permitir al **Administrador y a los Coordinadores** cambiar el país actualmente consultado, manteniendo las restricciones de modificación correspondientes a cada rol. | HU08 |
| **RF19** | El sistema debe permitir navegar manteniendo identificable el contexto de la intervención: **País → Organización → Programa → Plan de Intervención → Acción**. Esta ruta es un contexto de interfaz; el vínculo de datos Organización–Programa se materializa mediante el Plan. El módulo global de Programas y su ruta de navegación no deben quedar subordinados a un país ni a una Organización. | HU08 |
| **RF20** | El sistema debe permitir buscar Organizaciones por nombre y filtrar por país y Programa Institucional. El filtro por Programa se resuelve a través de los Planes de cada Organización, sin una asociación directa Organización–Programa. La búsqueda por nombre debe ser insensible a mayúsculas, minúsculas y acentos, de manera que los resultados coincidan independientemente de cómo se ingrese el texto. | HU08 |
| **RF21** | El sistema debe permitir consultar desde una Organización los Programas relacionados mediante sus Planes de Intervención, además de sus Planes, Acciones, Actas, Compromisos, Evidencias, Indicadores, Donaciones y demás antecedentes históricos relacionados. | HU08, HU10, HU13 |
| **RF74** | El sistema debe mostrar en toda vista de un Plan de Intervención el nombre de la Organización y el nombre del Programa Institucional relacionado. | HU07, HU14 |

### **Organizaciones** 

|**ID**|**Requ**|**erimiento**||
|---|---|---|---|
||El siste<br>dentro<br>El regis|ma debe permitir al**Coordinador**registrar una Organización<br>de un país donde posea permisos de gestión.<br>tro debe contemplar:||
||·|nombre de la Organización;||
||·<br>·<br>·|nombre del representante legal, dirigente o líder;<br>teléfono de contacto, indicando su tipo (fijo o móvil) y su titular<br>(persona responsable, representante legal u Organización);<br>correo electrónico, indicando su titular;||
|**RF22**|·|redes sociales;|HU09|
||·|país;||
||·|región/departamento;||
||·<br>·|comuna/municipio/ciudad;<br>dirección;||
||·|tipo de Organización;||
||·<br>·|público objetivo;<br>número de beneficiarios atendidos;||
||·|descripción general.||
||Cuand|o una Organización no posea correo electrónico o redes sociales,||
|**RF23**|el siste<br>actuali|ma debe permitir seleccionar la opción**No posee**y permitir<br>zar posteriormente dicha condición.|HU09|
||El siste<br>·|ma debe disponer inicialmente de las siguientes categorías:<br>Comedor solidario/Merendero;||
||·|Centro comunitario;||
|**RF24**|·<br>·|Emprendimiento UV+;<br>Otra.|HU09|
||Cuand<br>especii<br>de Org|o se seleccione**Otra**, el sistema debe exigir que el Coordinador<br>fique mediante un campo de texto de máximo 50 caracteres el tipo<br>anización correspondiente.||
||El siste|ma debe permitir al**Coordinador**modificar la información de las||
|**RF25**|Organi<br>modifi|zaciones correspondientes a sus países autorizados, e impedir la<br>icación de aquellas en estado Históricos/Inactivo.|HU10|
|**RF26**|El siste<br>Históri<br>conser<br>Eviden<br>Activo  i|ma debe permitir cambiar una Organización a estado<br>co/Inactivo cuando deje de ser acompañada por FGE,<br>vando sus Planes, Acciones, Actas, Compromisos, Indicadores,<br>cias y Donaciones, y permitir su reactivación posterior a estado<br>previa confirmación.|HU10|
|**RF75**|El siste<br>i|ma debe permitir al Coordinador registrar y actualizar los objetivos<br>i|HU09|
||acorda        i|dos con cada Organización, quedando vinculados a su ficha.||



### **Diagnóstico** 

|**ID**|**Requerimiento**|
|---|---|



**RF27** El sistema debe permitir al **Coordinador** registrar y actualizar el diagnóstico HU11 

de una Organización como registro independiente de su ficha de identificación, indicando: 

- misión; 

- visión; 

- existencia de espacio físico; 

- características de la infraestructura; 

- espacios disponibles; 

||·<br>recursos existentes;<br>·<br>daños identificados;<br>·<br>necesidades prioritarias;<br>·<br>Observaciones.<br>**Todos los campos son opcionales salvo la existencia de espacio físico.**||
|---|---|---|
||El sistema debe permitir al Coordinador registrar el número de raciones<br>entregadas a los beneficiarios cuando la Organización corresponda a un||
|**RF28**|comedor solidario o merendero. La cantidad debe registrarse mediante un<br>campo numérico entero positivo, acompañada obligatoriamente de su<br>periodicidad: diaria, semanal o mensual.|HU11|
|**RF76**|El sistema debe conservar las versiones anteriores del diagnóstico y mostrar<br>la fecha y el usuario de su última actualización.|HU11|



### **Expediente legal** 

|**ID**|**Requ**|**erimiento**||
|---|---|---|---|
|**RF29**|El siste<br>person<br>·<br>·<br>·<br>Cuand<br>·<br>·<br>·<br>·<br>El siste<br>format|ma debe permitir registrar para cada Organización si posee<br>alidad jurídica mediante las opciones:<br>Sí;<br>No;<br>En proceso.<br>o corresponda, debe permitir registrar además:<br>tipo de personalidad jurídica;<br>número de registro o identificación legal;<br>fecha de constitución;<br>vigencia de la directiva.<br>ma debe permitir adjuntar al expediente de una Organización, en<br>o PDF y con un tamaño máximo de 10 MB por archivo:|HU12|
|**RF30**|·<br>·<br>·|documento de identidad/Cédula/DNI del representante;<br>documento de identificación legal de la Organización;<br>estatutos.|HU12|
||El siste<br>estado|ma debe permitir asignar a cada documento requerido uno de los<br>s:||
|**RF31**<br>**RF32**|·<br>·<br>·<br>El siste<br>existan<br>poster<br>El esta|Pendiente<br>No aplica<br>Cargado<br>ma debe permitir guardar la información de la Organización aunque<br>documentos en estado Pendiente y permitir adjuntarlos<br>iormente.<br>do**Cargado**debe corresponder a la existencia de un archivo asociado.|HU12<br>HU12|



|**RF77**|El sistema debe registrar en la auditoría cada descarga de un documento del<br>expediente legal, identificando al usuario que la realizó.|HU05,<br>HU12|
|---|---|---|



### **Programas relacionados mediante Planes**

| **ID** | **Requerimiento** | **Historias** |
|---|---|---|
| **RF33** | El sistema debe permitir al Coordinador consultar los Programas Institucionales relacionados con una Organización a través de los Planes de Intervención que vinculan a ambos, respetando sus permisos de consulta. Esta relación no requiere una asociación directa Organización–Programa. Los Programas cerrados permanecen consultables mediante los Planes ya existentes. | HU13 |

#### **RF78 — Sustituido; referencia histórica**

**Estado:** sustituido en esta revisión. RF78 se conserva únicamente para trazabilidad histórica y no constituye un requerimiento vigente ni un criterio de aceptación del modelo actualizado.

**Texto anterior:** El sistema debe permitir seleccionar, al asociar un Programa a una Organización, cuáles de sus líneas de acción son aplicables, y agregar líneas adicionales posteriormente sin alterar el avance ya registrado en las demás.

**Cambio:** la asociación directa y esa selección previa se retiran del modelo. HU13 y RF33 pasan a consultar Programas mediante Planes. La nueva referencia opcional de una Acción a una línea del Programa se define en **RF103**, vinculada a HU03, HU05 y HU15; no implica seleccionar líneas para la Organización o para el Plan.

### **Planes de intervención**

La relación central es **Organización ← Plan de Intervención → Programa Institucional**. El Programa es global; el Plan identifica a la Organización concreta. La creación no exige una asociación directa previa ni una selección de líneas. La misma Organización puede tener varios Planes del mismo Programa para intervenciones distintas.

| **ID** | **Requerimiento** | **Historias** |
|---|---|---|
| **RF34** | El sistema debe permitir al Coordinador crear un Plan de Intervención asociado obligatoriamente a una Organización y un Programa Institucional. Cada Plan debe registrar: nombre; Organización; Programa; situación o necesidad que aborda; resultado esperado; objetivo general; uno o más objetivos específicos; responsable; fecha de inicio; fecha de término. | HU14 |
| **RF35** | El sistema debe permitir crear y guardar un Plan de Intervención sin que sea obligatorio registrar Acciones en ese mismo momento. Las Acciones deben poder incorporarse posteriormente. | HU14 |
| **RF36** | El sistema debe calcular y mostrar el porcentaje de avance de cada Plan de Intervención, calculado como la cantidad de Acciones en estado “Cumplida” dividida por el total de Acciones asociadas al Plan que no se encuentren en estado “Cancelada”, multiplicado por 100. | HU07, HU14 |
| **RF79** | El sistema debe rechazar el registro de Planes y Acciones cuya fecha de término sea anterior a su fecha de inicio. | HU14, HU15 |

### **Acciones**

| **ID** | **Requerimiento** | **Historias** |
|---|---|---|
| **RF37** | El sistema debe permitir al **Coordinador** registrar Acciones dentro de un Plan de Intervención indicando: nombre de la Acción; responsable; fecha de inicio; fecha de término; estado. | HU15 |
| **RF38** | El sistema debe permitir asignar a cada Acción uno de los siguientes estados: No iniciada; En desarrollo; Cancelada; Cumplida. | HU15 |
| **RF39** | Cuando una Acción cambie al estado **Cancelada**, el sistema debe exigir el registro de una observación que indique el motivo de la cancelación. | HU15 |
| **RF40** | El sistema debe permitir registrar una Acción sin adjuntar Evidencias en el mismo momento de su creación. | HU15, HU18 |
| **RF80** | El sistema debe asignar la condición **"Vencida"** a toda Acción cuya fecha de término haya transcurrido y cuyo estado no sea Cumplida ni Cancelada. Esta condición se deriva de la fecha, es independiente del estado asignado por la persona responsable y no puede asignarse ni modificarse manualmente. | HU15, HU21 |
| **RF103** | El sistema debe permitir que una Acción de un Plan de Intervención referencie opcionalmente una línea de acción del Programa de ese Plan, con las reglas de creación, edición y conservación histórica siguientes. La ausencia de línea no impide registrar la Acción. | HU03, HU05, HU15 |

#### **Reglas de RF103**

1. La referencia a una línea es opcional. Una Acción sin línea sigue vinculada obligatoriamente a su Plan y puede guardarse si cumple los demás campos y validaciones.
2. Al añadir o cambiar la referencia, la línea debe pertenecer al Programa del Plan y no estar archivada. El servidor debe rechazar una línea de otro Programa o archivada para esa nueva asignación.
3. Quien tenga permisos de edición de la Acción puede añadir, cambiar o quitar su referencia a una línea. Cada cambio queda registrado en auditoría conforme a RF64 y RF96, sin ampliar los permisos ni las reglas de edición existentes.
4. Al archivar una línea, las Acciones que ya la referencian conservan esa relación para consulta. Editar otros datos de esas Acciones no obliga a quitar la referencia histórica. La línea archivada deja de ofrecerse para nuevas asignaciones.
5. Las líneas siguen perteneciendo al catálogo del Programa; no se realiza una selección previa por Organización o por Plan. La referencia opcional no genera Acciones automáticamente ni modifica el cálculo del porcentaje de avance establecido en RF36.

### **Actas y reuniones** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF41**|El sistema debe permitir al**Coordinador**registrar Actas de reuniones realizadas<br>durante una intervención indicando como mínimo:<br>·<br>Plan relacionado;<br>·<br>Acción relacionada, cuando corresponda;<br>·<br>fecha;<br>·<br>asistentes;<br>·<br>objetivo de la reunión;<br>·<br>notas u observaciones.|HU16|
|**RF42**|El sistema debe permitir registrar múltiples Actas dentro de una intervención y<br>conservarlas disponibles en su historial, ordenadas por fecha de forma<br>descendente.|HU16|
|**RF81**|El sistema debe proponer por defecto la fecha actual al crear un Acta,<br>permitiendo modificarla, y rechazar el registro de fechas futuras.|HU16|



### **Compromisos** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF43**|El sistema debe permitir al**Coordinador**registrar uno o más Compromisos<br>asociados a una Acción o Acta indicando:|HU17|



||·<br>·<br>·<br>·<br>·|descripción concreta del compromiso;<br>responsable;<br>información de contacto del responsable;<br>fecha límite;<br>estado de cumplimiento.||
|---|---|---|---|
|**RF44**|El siste<br>selecc<br>·<br>·|ma debe permitir actualizar el estado de un Compromiso, permitiendo<br>ionar únicamente uno de los siguientes estados:<br>Pendiente<br>Cumplido|HU17|
|**RF45**|Cada C<br>genera|ompromiso debe mantener su vínculo con la Acción o Acta donde fue<br>do.|HU17|
||El siste|ma debe destacar en las vistas de seguimiento los Compromisos en||
|**RF82**|estado<br>registr|Pendiente cuya fecha límite haya transcurrido, sin alterar su estado<br>ado.|HU17|



### **Evidencias** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF46**|El sistema debe permitir al**Coordinador**adjuntar fotografías, videos,<br>documentos, Actas u otros archivos permitidos como Evidencias de una<br>intervención.|HU18|
|**RF47**|Cada Evidencia debe mantener: el tipo de registro relacionado (Acción, Acta,<br>Plan o Donación) y su identificador; fecha de incorporación; usuario que la<br>incorporó; y descripción.|HU18|
|**RF48**|El sistema debe permitir incorporar Evidencias posteriormente a la creación de<br>una Acción, incluyendo Evidencias de cierre registradas días después de su<br>ejecución.<br>i|HU18|
||El sistema debe exigir, al cargar Evidencias con personas identificables, la||
|**RF83**|declaración de que se cuenta con su consentimiento y, tratándose de personas<br>menores de edad, con el de su madre, padre o tutor legal.|HU18|
|**RF84**|El sistema conserva la clasificación de Evidencias y sus consentimientos para la gestión interna. La marca publicable no habilita su exposición en el sitio institucional ni la emisión de nuevas firmas públicas. Ajuste del 5 de noviembre de 2026.|HU18,<br>HU25|



### **Indicadores y resultados** 

|**ID**|**Reque**|**rimiento**||
|---|---|---|---|
||El siste<br>Indicad|ma debe disponer inicialmente del siguiente catálogo estandarizado de<br>ores:<br>i||
||·|Número de beneficiarios;||
|**RF49**|·<br>·|Número de participantes;<br>Número de capacitaciones;|HU19|
||·|Número de raciones;||
||·|Acciones ejecutadas.||
|**RF50**|El siste<br>Acción|ma debe permitir asociar uno o más Indicadores del catálogo a una<br>.|HU19|



|**RF51**|El sistema debe permitir registrar para cada Indicador asociado una meta o<br>valor esperado y posteriormente el resultado obtenido.|HU19|
|---|---|---|
|**RF85**|El sistema debe mantener idénticas la definición y la unidad de medida de<br>cada Indicador en todos los países.|HU19|



### **Donaciones y recursos** 

|**ID**|**Reque**|**rimiento**||
|---|---|---|---|
||El siste|ma debe permitir registrar para cada Donación:<br>||
||·|fecha;<br>||
||·|país;<br>||
||·|Organización receptora;||
|**RF52**|·|Programa relacionado, cuando corresponda;|HU20|
||·|donante;||
||·|tipo de donante;||
||·<br>El siste   i<br>·|origen del donante.<br>ma debe permitir clasificar una Donación como:<br>Di||
|**RF53**|·<br>·<br>·|nero;<br>Producto;<br>Servicio;<br>Insumos;|HU20|
||·<br>Ademá<br>corres|<br>Otro.<br>s debe permitir registrar descripción, cantidad y unidad cuando<br>ponda.||
||El siste<br>·|ma debe permitir registrar:<br>l ti tid||
|**RF54**|·|vaor monearo esmao;<br>d|HU20|
|||monea;||
||·|método de valorización.||
||El siste<br>estado<br>·|ma debe permitir mantener una Donación en uno de los siguientes<br>s:<br>Comprometida||
|**RF55**|·|<br>Recibida|HU20|
||·<br>·|<br>Entregada<br>Cerrada||
||El siste<br>como:<br>·|ma debe permitir adjuntar a una Donación uno o más respaldos, tales<br>||
|**RF56**|·|comprobante;<br>Acta de entrega;<br>i|HU20|
||·<br>·|certificado;<br>fotografía.||



### **Cotización** 

|**ID**<br>**Requerimiento**|
|---|



**RF86** El sistema debe ofrecer, en el sitio web público de FGE, un acceso a solicitud 

HU24, 

||de cotización separado e independiente del acceso a la plataforma interna, sin<br>requerir cuenta ni credenciales.|HU25|
|---|---|---|
|**RF87**|El módulo de cotización debe registrar cada solicitud indicando nombre y<br>correo electrónico de quien la envía, Organización o tipo de producto o servicio<br>solicitado, descripción de lo requerido y fecha, admitiendo opcionalmente<br>teléfono y cantidad estimada.|HU24|
|**RF88**|El módulo de cotización debe alimentarse del sistema de gestión para ofrecer<br>el listado de Organizaciones activas y de sus productos o servicios, sin<br>exponer datos de contacto ni antecedentes internos.|HU24|
||El sistema debe remitir cada solicitud de cotización por correo electrónico al||
|**RF89**|Coordinador responsable del país de la Organización destinataria, y entregar<br>un acuse de recibo a quien la envió.|HU24|
|**RF100**|El sistema debe permitir al Coordinador y al Administrador consultar en la<br>plataforma interna las solicitudes de cotización recibidas y mantener cada una<br>en uno de los siguientes estados: Solicitada, En gestión, Cotizada, Cerrada o<br>Rechazada.|HU24|
||El módulo de cotización no debe incorporar pasarela de pago, cálculo de||
|**RF101**|despacho ni seguimiento de pedidos: su alcance se limita al envío de la<br>solicitud, su registro y su gestión posterior por parte del Coordinador.|HU24|
|**RF102**|El sistema debe impedir que el envío de una solicitud de cotización otorgue a<br>quien la remite acceso alguno al sistema de gestión.|HU24,<br>HU25|



### **Seguimiento y alertas** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF57**|El sistema debe calcular alertas para Acciones no Cumplidas usando su fecha<br>de término, clasificándolas en los niveles verde, amarillo o rojo definidos en<br>RF58 y RF59.|HU21|
|**RF58**|El sistema debe mostrar una alerta amarilla cuando una Acción no cumplida<br>se encuentre dentro del período de 15 días previos a su fecha de término, y<br>mantenerla sin alerta (nivel verde) cuando resten más de 15 días.|HU21|
|**RF59**|El sistema debe mostrar una alerta roja cuando resten 5 días o menos para la<br>fecha de término de una Acción no cumplida; una Acción vencida y no<br>cumplida permanece destacada. El nivel de urgencia es un valor calculado por<br>el sistema en cada consulta y no puede ser modificado manualmente por<br>ningún usuario.|HU21|
|**RF60**|El sistema debe mostrar al Coordinador las Acciones próximas a vencer y<br>vencidas, permitiéndole acceder directamente al detalle de cada una.|HU07,<br>HU21|
|**RF90**|El sistema debe tratar el estado de flujo de una Acción y su nivel de urgencia<br>como ejes independientes: el estado lo asigna la persona responsable y la<br>urgencia la calcula el sistema a partir de la fecha de término.|HU15,<br>HU21|



### **Reportes** 

|**ID**|**Requ**|**erimiento**||
|---|---|---|---|
||El siste<br>·|ma debe permitir generar Reportes utilizando:<br>Rango de fechas;||
|**RF61**|·<br>·<br>·|País;<br>Organización;<br>Programa;|HU22|
||·<br>i|Indicadores.<br>i||
||El siste         i<br>selecc|ma debe permitir consolidar en el Reporte, según los filtros<br>ionados:<br>i||
||·|Organizaciones y beneficiarios;||
||·|Planes y Acciones;||
|**RF62**|·|Acciones ejecutadas;|HU22|
||·|Compromisos cumplidos;||
||·<br>·|Donaciones y recursos;<br>Indicadores;||
||·|Resultados obtenidos.||
|**RF63**|El siste<br>permit       i|ma debe permitir visualizar el Reporte generado antes de exportarlo y<br>ir su exportación en el formato institucional definido por FGE.|HU22|
||El siste|ma debe excluir de los Reportes destinados a donantes u organismos||
|**RF91**|extern<br>person|os los datos de contacto, los documentos legales y la identidad de las<br>as, entregando únicamente información agregada.|HU22|



### **Sitio público institucional** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF92**|El sistema debe disponer de un sitio público accesible sin autenticación, con información institucional de FGE, descripción de sus Programas y acceso al catálogo comercial, carrito y solicitud de cotización, a la plataforma interna y a la solicitud de acceso como Invitado, con destinos diferenciados.|HU23,<br>HU24,<br>HU25|
|**RF93**|El sitio público presenta información institucional, descripciones de Programas y el catálogo de productos y servicios destinado a cotizaciones, sin exponer datos de contacto ni antecedentes internos de las Organizaciones. No publica cifras de gestión ni evidencias multimedia, tampoco mediante endpoints anónimos o nuevas firmas públicas. La consulta interna autorizada se conserva.|HU24,<br>HU25|
|**RF94**|El sitio público debe ofrecer el formulario de solicitud de acceso como Invitado<br>descrito en RF09|HU23,<br>HU25|
||El sistema debe redirigir a la pantalla de acceso toda petición no autenticada||
|**RF95**|dirigida al sistema de gestión, sin revelar la existencia ni el contenido de los<br>registros solicitados.|HU25|



### **Auditoría** 

|**ID**|**Requerimiento**||
|---|---|---|
|**RF64**|El sistema debe registrar en la auditoria indicando:|HU05|



- Tipo usuario; 

- usuario responsable; 

- fecha; 

- hora; 

- País; 

- IP de origen; 

- tipo de operación; 

- entidad afectada; 

- registro afectado. 

###### Las siguientes operaciones: 

   - Creación, modificación y desactivación de cuentas de usuario y cambios de rol; 

   - Otorgamiento, extensión y revocación de coberturas temporales; 

   - · Creación y modificación de países; 

   - Creación, modificación y cierre de Programas Institucionales; 

   - Creación, modificación y archivo de Organizaciones; 

- Creación y modificación de diagnósticos y expedientes legales; 

- · Creación, modificación y borrado lógico de Planes, Acciones, Actas, Compromisos, Evidencias, Indicadores, Donaciones y solicitudes de presupuesto; 

- · Inicios de sesión exitosos y fallidos; · Aprobación, rechazo, uso y revocación de accesos de Invitado; · Descargas de documentos del expediente legal y exportaciones de Reportes. 

- El sistema debe permitir exclusivamente al **Administrador** consultar el 

- **RF65** historial de auditoría y filtrarlo por usuario, país, rango de fechas, tipo de HU05 operación o entidad afectada. Los registros de auditoría deben ser inmutables: ningún rol, incluido el 

- **RF96** HU05 Administrador, puede modificarlos ni eliminarlos. El sistema no debe registrar en la auditoría las consultas de listados generales; 

- **RF97** HU05 sí debe registrar el acceso a documentos que contengan datos personales. 

### **Protección de datos personales** 

|**ID**|**Requerimiento**||
|---|---|---|
||El sistema debe conservar la declaración de consentimiento asociada a cada<br>i||
|**RF98**|Evidencia con personas identificables, junto con la fecha en que fue declarada<br>y el usuario que la registró.<br>i|HU18|
|**RF99**|El sistema debe permitir atender solicitudes de acceso, rectificación o<br>eliminación de datos personales, registrando la solicitud, su responsable y su<br>resolución.|HU18,<br>HU23|



## **6. Requerimientos No Funcionales** 

### **Seguridad, acceso y auditoría** 

|**ID**|**Requerimiento**|
|---|---|
|**RNF1**|Toda comunicación entre los usuarios y el servidor debe realizarse mediante<br>HTTPS seguro con TLS 1.3.|
|**RNF2**|Las contraseñas deben cifrarse en la base de datos usando hashing<br>criptográfico robusto (Argon2id/BCrypt); nunca en texto plano ni mediante<br>cifrado reversible.|
|**RNF3**|La validación de permisos en el backend debe denegar cualquier petición de<br>escritura (POST, PUT, DELETE) originada por una sesión de Invitado o un<br>Coordinador fuera de su jurisdicción territorial vigente, con independencia de<br>lo que permita la interfaz.|
|**RNF4**|El sistema debe aplicar un mecanismo de rate limiting bloqueando la IP o la<br>cuenta tras 3 intentos fallidos de contraseña por 15 minutos, informando<br>siempre un mensaje genérico.|
|**RNF5**|Se deben sanitizar todas las entradas para prevenir activamente<br>vulnerabilidades de inyección SQL y Cross-Site Scripting (XSS).|
|**RNF6**|La sesión del Invitado debe ser de solo lectura, estar asociada al correo<br>declarado y aprobado, expirar a las 24 horas de su primera utilización y no<br>emplear tokens reutilizables, limitándose al registro de auditoría de acceso<br>exigido en RF11.|
|**RNF7**|Mantener un registro de logs de seguridad, complementario al registro de<br>auditoría funcional exigido en RF64, con fecha, hora, usuario e IP,<br>específicamente para eventos de autenticación y cambios de rol.|
|**RNF38**|El aislamiento de la información entre países debe aplicarse en la capa de<br>datos, de modo que una consulta emitida fuera de la interfaz no pueda<br>obtener registros de un país no autorizado.|
||Los documentos que contengan datos personales deben almacenarse|
|**RNF39**|cifrados y entregarse mediante enlaces firmados con una vigencia máxima de<br>5 minutos.|



### **Uso móvil, identidad visual y accesibilidad** 

|**ID**|**Requerimiento**|
|---|---|
|**RNF8**|La interfaz web debe ser plenamente Responsive (Mobile First) para uso<br>adecuado en teléfonos celulares de terreno.|
|**RNF9**|Las vistas de formularios deben adaptarse a una columna en pantallas<br>táctiles de ancho inferior a 768 px para facilitar la entrada de datos.|



|**RNF10**|Los menús de navegación jerárquica deben ofrecer vistas colapsables (menú<br>hamburguesa o árbol desplegable) en móviles.|
|---|---|
|**RNF11**|Los componentes táctiles (botones de checklist, selectores y guardado)<br>deben medir un mínimo de 48x48 px.|
|**RNF12**|La interfaz debe respetar la paleta de colores, tipografías e isotipos oficiales<br>del Manual de Marca de la Fundación, el cual debe incorporarse como anexo<br>formal de este documento de requisitos.|
|**RNF13**|La identificación de estados del semáforo debe incluir íconos o etiquetas de<br>texto complementarias para ser accesible sin depender únicamente del color.|
|**RNF40**|La solución debe entregarse como una aplicación web responsive instalable<br>como PWA (Progressive Web App). No contempla aplicaciones nativas para<br>Android ni iOS.|



### **Rendimiento** 

Las mediciones se realizan sobre el percentil 95 de las peticiones, con un volumen de referencia de 3 países, 50 Organizaciones, 300 Planes y 2.000 Acciones, bajo condiciones de red estables (Wi-Fi o 4G con al menos 5 Mbps). 

|**ID**|**Requerimiento**|
|---|---|
|**RNF14**|Las operaciones habituales de navegación y carga de vistas del sistema deben<br>presentar un tiempo de respuesta inferior o igual a 1,5 segundos, cumpliendo<br>este límite para al menos el 95 % de las solicitudes.|
|**RNF15**|La validación de permisos en backend y el login no deben exceder 500 ms,<br>medidos bajo condiciones de red estables (Wi-Fi o 4G) y carga normal de<br>servidor, en el percentil 95 de las peticiones.|
|**RNF16**|La renderización del Dashboard y semáforos no debe tardar más de 3<br>segundos, con una carga estándar de datos (hasta 500 registros visibles) bajo<br>condiciones de red estables (Wi-Fi o 4G).|
|**RNF17**|La generación y exportación del Reporte compilado en formato PDF debe<br>realizarse en un tiempo inferior a 3 segundos para volumen de referencia.|
|**RNF18**|La subida de imágenes de hasta 10 MB desde cámara móvil debe completarse<br>en máximo 30 segundos, bajo una conexión móvil estándar (4G, con al menos<br>5 Mbps de subida).|



### **Conectividad, sesiones y concurrencia** 

|**ID**|**Requerimiento**|
|---|---|
|**RNF19**|Toda imagen subida debe convertirse automáticamente a formato optimizado<br>WebP (máximo 2000 px en su lado mayor y peso inferior a 600 KB), realizando<br>la conversión en el dispositivo antes del envío.|
|**RNF20**|Los formularios de terreno deben guardar un borrador temporal en<br>almacenamiento local del dispositivo (LocalStorage) cada 30 segundos ante<br>desconexiones, excluyendo datos sensibles (documentos adjuntos,<br>identificación legal), los cuales solo se sincronizan al restablecerse la<br>conexión.|
|**RNF21**|Ante interrupciones de red durante la carga de evidencia, el sistema debe<br>reintentar la subida y evitar almacenar archivos incompletos.|
|**RNF22**|Aplicar control de concurrencia optimista o bloqueo suave para evitar la<br>sobreescritura simultánea en Compromisos, así como en otras entidades<br>editables por más de un Coordinador bajo cobertura temporal compartida<br>(Organizaciones, Planes y Acciones), cuando corresponda.|
|**RNF23**|El cierre de sesión por inactividad debe activarse automáticamente tras 30<br>minutos sin uso en la plataforma.|



### **Arquitectura, integridad y compatibilidad** 

|**ID**|**Requerimiento**|
|---|---|
|**RNF24**|El modelo relacional debe sostener la adición de nuevos países, programas u<br>organizaciones sin alterar el esquema central.|
||La aplicación debe mantener una estructura modular desacoplada que|
|**RNF25**|separe la capa de presentación, la capa de lógica de negocio y la capa de<br>acceso a datos, sin depender de una tecnología de integración específica.|
|**RNF26**|El sistema debe impedir la eliminación física de nodos con registros<br>dependientes activos, mediante borrado lógico (soft delete).|
|**RNF27**|El sistema debe recordar la selección activa de país y filtros al navegar entre<br>distintas pestañas durante la sesión.|
||Los campos cuantitativos del sistema (diagnóstico, donaciones, metas y|
|**RNF28**|resultados de Indicadores) deben validar el ingreso de valores numéricos y<br>restringir valores negativos cuando corresponda.|
||La plataforma web deberá funcionar correctamente en las dos últimas<br>versiones estables disponibles de Google Chrome, Mozilla Firefox, Microsoft|
|**RNF29**|Edge y Safari, al momento de la liberación de cada versión del sistema,<br>permitiendo ejecutar el 100 % de las funcionalidades definidas sin errores que<br>impidan o alteren su operación.|
|**RNF30**|El sistema debe gestionar las fechas, registros y timestamps respetando las<br>zonas horarias locales de Chile, Argentina y Uruguay. Las fechas límite de<br>Acciones y Compromisos deben registrarse como fecha calendario sin<br>componente horario, de modo que el vencimiento no varíe según la zona|



horaria del usuario que consulta; los registros de auditoría sí conservan fecha, hora y zona. 

### **Respaldos, recuperación y mantenimiento** 

|**ID**|**Requerimiento**|
|---|---|
|**RNF31**|La base de datos y la tienda de archivos deben contar con respaldos<br>programados automatizados diarios.|
|**RNF32**|El procedimiento de recuperación del sistema ante fallos del servidor debe<br>permitir restablecer los servicios del sistema en un tiempo no mayor a 4<br>horas.|
|**RNF33**|El código fuente debe estar estructurado, modularizado y documentado bajo<br>los estándares de desarrollo definidos.|
|**RNF34**|La interfaz debe cumplir con los contrastes de color del estándar WCAG 2.1<br>nivel AA (razón mínima de 4,5:1 en texto normal), verificable mediante<br>herramientas automatizadas de accesibilidad, para facilitar la lectura al aire<br>libre en dispositivos móviles.|
|**RNF35**|El sistema debe operar en la nube asegurando la disponibilidad continua del<br>servicio multi-país.|
||La entrega del sistema debe incluir el traspaso documentado de las cuentas|
|**RNF41**|de los servicios utilizados y de la cuenta de Administrador a la persona<br>designada por FGE.|



### **Multimedia / Evidencias** 

|**ID**|**Requerimiento**|
|---|---|
||El sistema debe permitir la carga de videos de hasta 50 MB grabados desde el|
|**RNF36**|teléfono celular, mostrando una barra de progreso y permitiendo continuar la<br>subida en segundo plano sin bloquear el uso de la aplicación.|
||Todo video subido debe comprimirse automáticamente a formato optimizado|
|**RNF37**|MP4 (H.264) en el dispositivo antes del envío, para reducir el consumo de<br>almacenamiento y de datos móviles, conservando una calidad de<br>reproducción aceptable.|



### **Cumplimiento normativo y pruebas** 

|**ID**|**Requerimiento**|
|---|---|
||El tratamiento de datos personales debe cumplir la Ley 21.719 de Chile, la Ley|
|**RNF42**|25.326 de Argentina y la Ley 18.331 de Uruguay, aplicando en caso de<br>divergencia el estándar más exigente entre ellas.|
|**RNF43**|El sistema debe conservar los datos personales únicamente mientras la<br>Organización sea acompañada por FGE o mientras exista una obligación legal|



de conservarlos, y permitir su eliminación una vez cumplido ese plazo. 

El sistema debe contar con pruebas unitarias sobre el cálculo del nivel de urgencia, el cálculo del porcentaje de avance de los Planes y la validación de **RNF44** permisos; pruebas de extremo a extremo sobre inicio de sesión, registro de Acta y carga de Evidencia; y pruebas específicas sobre las reglas de aislamiento de información entre países. 

## **7. Matriz de trazabilidad** 

|**Historia**|**Requerimientos funcionales asociados**|
|---|---|
|HU01|RF01, RF03, RF05, RF68|
|HU02|RF04|
|HU03|RF13, RF14, RF15, RF71, RF72, RF73, RF103|
|HU04|RF06, RF07, RF08, RF66, RF67|
|HU05|RF64, RF65, RF68, RF77, RF96, RF97, RF103|
|HU06|RF01, RF02|
|HU07|RF16, RF17, RF36, RF60, RF74|
|HU08|RF05, RF18, RF19, RF20, RF21|
|HU09|RF22, RF23, RF24, RF75|
|HU10|RF21, RF25, RF26|
|HU11|RF27, RF28, RF76|
|HU12|RF29, RF30, RF31, RF32, RF77|
|HU13|RF21, RF33|
|HU14|RF34, RF35, RF36, RF74, RF79|
|HU15|RF37, RF38, RF39, RF40, RF79, RF80, RF90, RF103|
|HU16|RF41, RF42, RF81|
|HU17|RF43, RF44, RF45, RF82|
|HU18|RF46, RF47, RF48, RF83, RF84, RF98, RF99|
|HU19|RF28, RF49, RF50, RF51, RF85|
|HU20|RF52, RF53, RF54, RF55, RF56|
|HU21|RF57, RF58, RF59, RF60, RF80, RF90|
|HU22|RF61, RF62, RF63, RF91|
|HU23|RF09, RF10, RF11, RF12, RF69, RF70, RF94, RF99|
|HU24|RF86, RF87, RF88, RF89, RF100, RF101, RF102|
|HU25|RF70, RF84, RF92 (redacción actualizada), RF93, RF94, RF95|



**Trazabilidad histórica:** RF78 correspondía a HU13 en la versión anterior y está sustituido. Se excluye de la matriz de requerimientos vigentes. RF103 corresponde al nuevo vínculo opcional Acción–Línea y sus reglas de auditoría y conservación; el cambio de HU13 se refleja en RF21 y RF33.

## **8. Supuestos y decisiones pendientes** 

Los puntos siguientes esperan una definición formal de FGE. Ninguno impide iniciar la construcción del sistema. 

|**N.º**|**Punto pendiente**<br>i|**Supuesto adoptado mientras**<br>**tanto**<br>i|
|---|---|---|
|1|Definición completa de cada<br>uno de los seis Programas<br>Institucionales: objetivo<br>general, objetivos específicos,<br>líneas de acción y resultados<br>esperados de cada línea. Los<br>nombres ya están confirmados<br>yfiguran en RF71.|La estructura está definida y<br>admite cualquier contenido;<br>los Programas se cargan como<br>datos administrables.|
|2|Alcance definitivo de la<br>información visible para el<br>Invitado. FGE solicitó un<br>acceso de lectura amplio.|Rige la tabla de visibilidad por<br>rol, que excluye datos<br>personales, documentos<br>legales, actas, compromisos e<br>identidad de donantes.|
|3|Persona designada por FGE<br>para la custodia de la cuenta<br>de Administrador al momento<br>de la entrega.|Se define en el acta de entrega<br>del sistema.|
|4|Catálogo de productos y servicios y destinatarios de cotización.|Productos vinculados a Organizaciones activas, carrito de un país y destinatarios por código de país configurados en servidor. La Fundación valida productos y responsables de correo para el entorno de entrega.|
|5|Umbrales del nivel de urgencia.<br>Este documento fija 15 y 5 días.|Rigen 15 y 5 días conforme a<br>RF58 y RF59. El desarrollo debe<br>alinearse a este valor.|
|6|Envío de avisos por correo<br>electrónico ante vencimientos<br>próximos, conversado con FGE<br>en la primera reunión y no<br>incorporado en versiones<br>posteriores del documento.|No forma parte del alcance<br>actual. Requiere confirmación<br>de FGE antes de incorporarse.|



