# Guía de entrada para Fundación y TDT

Este es el punto de entrada a la entrega del Sistema de Gestión Interna de Fundación Gestionar Esperanzas.

Equipo universitario con Diego Semprun como Scrum Master, Bastián Zamora como Product Owner y Bastián Salas como encargado de despliegue y coordinación técnica.

Fundación/TDT selecciona los servicios, adapta el sistema y ejecuta migración y puesta en marcha en AWS. El equipo entrega fuentes, documentos y explicación y acompaña consultas puntuales. La presentación académica continúa en Vercel/Supabase con datos ficticios.

## Recorrido de revisión

| Orden | Material | Resultado esperado |
| --- | --- | --- |
| 1 | [Inventario y responsabilidades](../docs/entrega-aws/README.md) | Identificar versión, entregables y pendientes de recepción. |
| 2 | [Arquitectura y servicios](../docs/entrega-aws/servicios-y-migracion.md) y [dossier](../docs/tecnica/dossier-tecnico.md) | Comprender el sistema y las dependencias que TDT adaptará. |
| 3 | [Configuración y accesos](../docs/entrega-aws/configuracion-y-accesos.md) | Preparar variables, secretos y responsables. |
| 4 | [Instalación](../docs/operacion/instalacion-traspaso.md) y [CI](../docs/operacion/integracion-continua.md) | Reproducir la referencia y conocer su publicación. |
| 5 | [Esquema](../docs/tecnica/esquema-base-datos.md) y [paquete inicial](base-inicial/README.md) | Revisar estructura y datos base para la adaptación AWS. |
| 6 | [Seguridad](../docs/operacion/seguridad-accesos.md) y [recuperación](../docs/operacion/respaldos-recuperacion.md) | Revisar permisos, continuidad y custodia. |
| 7 | [Manual de usuario](../docs/uso/manual-usuario.md) | Preparar el recorrido funcional y las consultas del receptor. |
| 8 | [Acta de recepción](../docs/entrega-aws/acta-entrega-recepcion.md) | Registrar aceptación, observaciones y fechas. |

## Código y herramientas

| Ubicación | Contenido |
| --- | --- |
| [src](../src/) | Aplicación Astro, React, módulos y adaptadores HTTP. |
| [migraciones](../supabase/migrations/) | Historial de esquema, funciones y permisos. |
| [Edge Functions](../supabase/functions/) | auth-login, firmar-documento y publicar-multimedia. |
| [pgTAP](../supabase/tests/) y [Playwright](../e2e/) | Pruebas de base y navegador. Las unitarias están junto a los módulos. |
| [scripts](../scripts/) | Herramientas de respaldo, restauración y ensayos. |
| [workflows](../.github/workflows/) | Verificación, publicación de referencia y respaldo. |
| [package.json](../package.json) y [lockfile](../package-lock.json) | Comandos y versiones de dependencias. |

## Paquete de base inicial

La carpeta [base-inicial](base-inicial/README.md) contiene doce archivos con estructura SQL, políticas, datos base, procedimiento del administrador, validación y verificador de integridad. Su manifiesto identifica los archivos y su referencia de origen.

TDT completa la adaptación AWS y el administrador institucional según [la preparación y validación](../docs/entrega-aws/base-inicial-y-validacion.md). El [índice completo](../docs/README.md) permite consultar contratos, requerimientos y antecedentes.
