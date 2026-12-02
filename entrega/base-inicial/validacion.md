# Validación del paquete inicial

Ensayo del 6 de noviembre de 2026. Referencia de código y migraciones en `procedencia.json`. Se usaron contenedores temporales de PostgreSQL y los archivos de migración versionados.

## Instalación inicial y preservación

| Comprobación | Resultado |
| --- | --- |
| Reconstrucción desde 0001 hasta 0059 con seed deshabilitado | Aprobada. |
| Restauración del paquete en un segundo destino vacío | Aprobada, incluidas las extensiones requeridas. |
| Datos base | 3 países, 6 programas, 17 líneas y 5 indicadores. |
| Usuarios, objetos y datos demo antes de añadir fixtures de pruebas | Cero usuarios Auth, cero objetos Storage y cero registros de negocio en las tablas comprobadas por 04-verificar-instalacion.sql. |
| Repetición de 02-datos-iniciales.sql | Aprobada, conserva los contenidos de los datos base. |
| Repetición del esquema sobre destino ocupado | Rechazada, sin sustituir el esquema instalado. |
| País existente con contenido distinto | Carga rechazada y transacción revertida. |
| Registro operativo previo | Carga rechazada y registro previo conservado. |
| Auditoría de indicadores | Trigger habilitado al terminar la carga. |

## Equivalencia de seguridad

Se compararon origen reconstruido y paquete restaurado para los roles anon, authenticated y service_role.

- 360 combinaciones de tabla, rol y privilegio SELECT/INSERT/UPDATE/DELETE coincidentes.
- 267 combinaciones de función y rol para EXECUTE coincidentes.
- 75 políticas de aplicación y Storage coincidentes.
- 30 tablas public con RLS habilitado.
- Once políticas de Storage exportadas, incluida la restricción de firma auditada.

Los propietarios de instalación se definen por el operador. El ensayo de restauración ejecutó el SQL como supabase_admin y verificó los privilegios efectivos de los roles de aplicación.

## Regresión pgTAP

Tras validar y registrar el estado inicial se añadieron únicamente en el laboratorio los fixtures sintéticos requeridos por la suite existente. Las inserciones de países del fixture se ajustaron para reutilizar sus códigos ya cargados. El resultado fue **570 comprobaciones aprobadas en 43 archivos**.

La suite histórica incluye expectativas explícitas sobre las organizaciones demo y usuarios de desarrollo. Esos fixtures pertenecen al ensayo y se mantienen fuera de los archivos de carga entregados.

## Incidencias resueltas durante el ensayo

El destino de referencia necesitaba habilitar unaccent. El preámbulo del esquema la incorpora junto con pgcrypto. También se ajustó la carga de indicadores porque el trigger genérico de auditoría espera UUID y sus claves son text. La suspensión específica de ese trigger está limitada a la transacción inicial con bloqueo y se verifica su reactivación.

Los permisos para neutralizar defaults de supabase_admin requirieron ejecutar con el propietario técnico previsto por el ensayo. TDT debe revisar ese requisito y definir sus roles y propietarios en AWS.

## Alcance de aceptación

El ensayo acredita estructura, datos base, rechazo de destinos incompatibles y permisos de la referencia PostgreSQL/Supabase. Fundación/TDT deberá adaptar Auth, API y archivos y comprobar los flujos completos en AWS. El titular institucional y la creación real del administrador siguen por acordar.
