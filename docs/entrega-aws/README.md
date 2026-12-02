# Entrega técnica para Fundación Gestionar Esperanzas y TDT

Preparación del 6 de noviembre de 2026. Consolida Bastián Salas. Receptor técnico inicial, Referente técnico de Fundación/TDT. El referente que firmará la recepción debe confirmarlo Fundación/TDT.

La Fundación/TDT define los servicios AWS, adapta el sistema, ejecuta la migración y realiza la puesta en marcha después de recibir el proyecto. El equipo universitario entrega código y documentación, presenta el sistema y acompaña consultas puntuales. La demo académica continúa en Vercel y Supabase con datos de prueba. El acuerdo corresponde a la respuesta del referente técnico de Fundación/TDT sobre el alcance del traspaso.

## Versión de referencia

- Código publicado de referencia, `d3e9171dd5ae1f147537b5edb2769097081009d3`, merge del [PR 33](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/33).
- [CI de esa revisión](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42272027915) aprobado, incluido despliegue. La recepción final debe fijar su propio SHA y fecha una vez integrados estos documentos.
- [Demo académica](https://proyecto-fundacion-01.vercel.app). La dirección institucional y su fecha de publicación las define Fundación/TDT.
- Gate 6 cerrado con las decisiones registradas en [su expediente](../evidencias/gate-6.md). Login Cloud p95 de 909,02 ms frente al objetivo de 500 ms, desviación aceptada por Bastián. Safari y versiones anteriores exigidas omitidos por falta de equipos. Las pruebas AWS corresponden a su futura adaptación.

## Paquete exacto que se entregará

| ID | Entregable y ubicación | Estado de preparación |
| --- | --- | --- |
| E01 | Acceso al repositorio privado completo, con historial, `src/`, `public/`, `supabase/`, `scripts/`, pruebas, workflows, `package.json`, `package-lock.json`, `astro.config.mjs`, `tsconfig.json` y `.env.example`. | Fuentes presentes. Acordar usuario u organización receptora y permisos con el referente técnico de Fundación/TDT. |
| E02 | Este índice, [arquitectura y migración de servicios](servicios-y-migracion.md), [dossier](../tecnica/dossier-tecnico.md) y [esquema de base](../tecnica/esquema-base-datos.md). | Documentación preparada para revisión. |
| E03 | [Instalación](../operacion/instalacion-traspaso.md), [inventario de configuración](configuracion-y-accesos.md), requisitos de ejecución y lockfile. | Supabase/Vercel documentados. El procedimiento AWS lo completa TDT al elegir servicios. |
| E04 | Esquema, migraciones históricas, funciones RPC, políticas RLS, triggers, índices, restricciones y datos iniciales de gestión. [Paquete para TDT](../../entrega/base-inicial/README.md). | Referencia PostgreSQL/Supabase generada y ensayada. Pendientes aprobación funcional de los datos base, administrador institucional y adaptación/instalación AWS por TDT. |
| E05 | Dos Edge Functions operativas (`auth-login`, `firmar-documento`) y la respuesta de retirada HTTP 410 de `publicar-multimedia`. [Detalle técnico](servicios-y-migracion.md). | Conservar acceso interno autorizado y retirada pública al adaptar el destino. |
| E06 | Procedimientos y scripts de respaldo, verificación y restauración, con [evidencia de recuperación](../evidencias/respaldo-cloud-fase-6-2026-11-03.md). | Evidencia disponible. Retención, custodia, RPO/RTO y restauración AWS por acordar. |
| E07 | [Manual de usuario](../uso/manual-usuario.md), explicación del sistema y recorrido técnico. | Manual presente. Reunión técnica por coordinar. |
| E08 | Accesos institucionales y secretos repuestos por sus titulares según el inventario. | Referentes y método de custodia por confirmar. |
| E09 | SHA final, lista de entregables aceptada, incidencias y [acta de entrega y recepción](acta-entrega-recepcion.md). | Plantilla preparada, pendiente de revisión y firma. |

La base de entrega debe contener estructura y datos iniciales imprescindibles. El respaldo íntegro de la demo se conserva como evidencia de recuperación y solo se facilitaría por un canal protegido si se acuerda un propósito de ensayo. La instalación institucional se prepara desde un destino separado.

## Alcance funcional de la candidata

El portal mantiene contenido institucional, Programas y Líneas institucionales, privacidad y accesos a gestión/Invitados. Se retiran «Nuestro trabajo por país» y «Experiencias compartidas»: no se publican cifras de gestión ni evidencias multimedia. Sus tres endpoints Astro y `publicar-multimedia` responden HTTP 410 sin consultar datos ni emitir firmas. `0060_retirar_publicaciones_anonimas.sql` revoca las consultas anónimas correspondientes; conserva el catálogo institucional y los accesos internos autorizados. Los consentimientos y archivos no se borran. El [mapa de servicios](servicios-y-migracion.md) detalla los contratos y la guía de instalación separa fuentes locales de despliegues pendientes.

El sistema incluye catálogo de productos y servicios, carrito, formulario de cotización y bandeja interna de solicitudes. El aviso al destinatario del país requiere configurar Resend y `COTIZACIONES_DESTINATARIOS`. Los datos iniciales de **países, Programas, Líneas e Indicadores institucionales** forman parte de E04; los productos comerciales se cargan con las Organizaciones operativas correspondientes.

La copia de código incluirá los fixtures sintéticos de pruebas identificados como desarrollo. La instalación institucional usará el paquete limpio de E04 y el administrador creado por el titular. Los directorios locales `node_modules/`, `.env*` con valores, `test-results/`, `.vercel/`, `.claude/`, copias SQL con datos, sesiones y enlaces privados quedan fuera del archivo de entrega. La plantilla versionada `.env.example` se incluye tras su revisión.

## Responsabilidades acordadas

| Actividad | Responsable |
| --- | --- |
| Código, documentación y explicación del funcionamiento | Equipo universitario. Bastián consolida y coordina con el referente técnico de Fundación/TDT. |
| Catálogos iniciales y validación funcional de recepción | Fundación/TDT con revisión del equipo universitario. |
| Selección, contratación, configuración y operación AWS | Fundación/TDT. |
| Adaptación de Auth, API, archivos, Edge y automatizaciones que dependan del destino | Fundación/TDT. |
| Creación del administrador institucional, carga de información real y custodia de credenciales | Titular designado por Fundación/TDT. Equipo aporta el procedimiento. |
| Consultas puntuales durante la migración | Equipo universitario, con alcance y canales por acordar. |
| Acta y referente receptor | Fundación/TDT y representante del equipo. |

## Próximos pasos

1. Realizar la revisión interna del equipo, contrastando documentos y código y comprobando instalación y procedimientos en un entorno separado. Registrar observaciones y correcciones antes de presentar la versión de entrega.
2. Revisar con el referente técnico de Fundación/TDT la lista E01–E09 y confirmar referente receptor, fecha y canales de consultas.
3. Confirmar subdominio, región, responsables de cuentas, presupuesto, volumen esperado, política de respaldo y correo.
4. Revisar E04 y su validación, aprobar países, programas institucionales, líneas e indicadores y coordinar el administrador. Acordar la carga de Organizaciones y productos del catálogo comercial y los destinatarios de cotización por país.
5. Revisar las guías y ejecutar el recorrido de recepción en un entorno de prueba.
6. Fijar el SHA final y firmar el acta de recepción del código y documentos. Fundación/TDT ejecuta posteriormente la migración y su validación AWS.

La firma de recepción y la puesta en producción se registran con sus fechas y responsables respectivos. El estado actual de este paquete es preparación para revisión.

## Evidencia operativa consultada

El respaldo diario tuvo ejecuciones exitosas [4 de noviembre](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41812335160), [5 de noviembre](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42007381067) y [6 de noviembre](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42200183835). La restauración funcional acreditada sigue siendo la del 3 de noviembre, con RTO observado de 49 min 20 s. Un respaldo generado correctamente requiere su propia verificación de recuperación para acreditar restaurabilidad.
