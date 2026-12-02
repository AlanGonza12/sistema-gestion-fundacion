# Índice de documentación

Fundación/TDT comienza por la [guía de entrega](../entrega/README.md). Este índice reúne las guías por finalidad.

## Entrega y adaptación AWS

| Documento | Finalidad |
| --- | --- |
| [Guía de entrada](../entrega/README.md) | Recorrido de lectura para el receptor. |
| [Inventario de entregables](entrega-aws/README.md) | Elementos E01–E09, responsables, versión y pendientes. |
| [Servicios y migración](entrega-aws/servicios-y-migracion.md) | Diagrama, Edge Functions y dependencias de RLS/Auth/Storage. |
| [Configuración y accesos](entrega-aws/configuracion-y-accesos.md) | Variables, secretos y custodia. |
| [Base inicial y validación](entrega-aws/base-inicial-y-validacion.md) | Preparación realizada y responsabilidades AWS. |
| [Acta de recepción](entrega-aws/acta-entrega-recepcion.md) | Plantilla de recepción institucional. |
| [Paquete inicial](../entrega/base-inicial/README.md) | SQL, datos base, administrador, manifiesto y validación. |

## Documentación técnica

| Documento | Finalidad |
| --- | --- |
| [Arquitectura](tecnica/arquitectura.md) | Organización del sistema y capas. |
| [Sistema visual](../DESIGN.md) | Tokens, medidas y patrones aprobados de Inicio y Reportes para continuar la interfaz. |
| [Dossier](tecnica/dossier-tecnico.md) | Versiones y dependencias documentadas. |
| [Esquema PostgreSQL](tecnica/esquema-base-datos.md) | Tablas, tipos, relaciones y fuentes SQL. |
| [Contrato de Invitados](tecnica/contratos-invitados.md) | Acceso externo y revocación. |
| [Contrato de visibilidad](tecnica/contratos-visibilidad.md) | Proyecciones de datos y permisos. |

## Instalación y operación

- [Instalación y traspaso](operacion/instalacion-traspaso.md).
- [Integración continua y publicación](operacion/integracion-continua.md).
- [Seguridad y accesos](operacion/seguridad-accesos.md).
- [Respaldos y recuperación](operacion/respaldos-recuperacion.md).

## Uso del sistema

El [manual de usuario](uso/manual-usuario.md) describe los recorridos de gestión y administración.

El [catálogo y carrito de cotización](uso/manual-usuario.md#catálogo-y-carrito-de-cotización) tiene un recorrido público para seleccionar productos y enviar solicitudes. La [bandeja interna](uso/manual-usuario.md#gestión-de-cotizaciones) permite atenderlas con una cuenta autorizada. La configuración de avisos por país se detalla en [configuración y accesos](entrega-aws/configuracion-y-accesos.md).

## Requerimientos y decisiones

- [Requerimientos y alcance](<requerimientos/REQUERIMIENTOS FINAL.md>).
- [Decisión de arquitectura ADR 0001](decisiones/ADR-0001-astro-sobre-next-y-vite.md).

## Antecedentes del proyecto

- [Fases y reparto](proyecto/fases.md).
- [Mediciones de rendimiento](proyecto/mediciones-rendimiento.md).
- [Índice de evidencias](evidencias/README.md).

Las evidencias conservan fecha, versión y alcance. Las rutas y hashes literales de sus manifiestos corresponden al código registrado en aquel momento.
