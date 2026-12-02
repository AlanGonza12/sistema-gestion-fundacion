# S5-T01 — Preparación, continuidad y traspaso

Responsable: Bastián Salas. Trabajo previsto para el viernes 23 de octubre, ejecutado el sábado 24 de octubre de 2026, America/Santiago. Base: rama compartida en `2c44b87`. **S5-T01 y Gate 5 continúan abiertos**; el documento distingue el ensayo realizado de los compromisos de entrega pendientes.

## Ensayo de preparación y retirada

Se reconstruyó un stack descartable `FGE_S5_V24` con las 49 migraciones y seed de la versión integrada. API local 55421, Astro 4365. Se conservó el proyecto Docker de Valdés e Hijas y no se editó `.env` ni `supabase/config.toml`. No se aplicaron migraciones, reset ni seed a Cloud.

Tres pruebas Playwright existentes aprobaron en escritorio:

1. Validación de campos de Organización y controles de al menos 48 px, sin desplazamiento horizontal.
2. Inscripción desde formulario, lectura de ficha, edición de contacto, archivo con confirmación, reactivación y retirada por borrado lógico.
3. Alta de Plan desde formulario y avance inicial de 0 % sin Acciones inventadas.

La revisión visual adicional preparó dos Planes/Acciones ficticios de años distintos. Todos los datos se identificaron como `Zz E2E` y se retiraron. Una consulta SQL independiente confirmó **cero Organizaciones, Planes y Acciones `Zz E2E` activas**. Los archivos privados de prueba quedaron en `test-results/`, ignorados por Git. El ensayo demuestra el mecanismo local; no acredita la clasificación ni eliminación de todos los datos previos de Cloud.

Al finalizar se detuvo/retiró exclusivamente `FGE_S5_V24`; se confirmó que el contenedor de base de Valdés e Hijas permaneció en ejecución.

## Inventario mínimo de Cloud comprobado

El proyecto `ncairbgkkyjtsuiknors` se consultó en modo lectura: ACTIVE_HEALTHY, región `sa-east-1`, PostgreSQL 17.6.1.166 y 49 migraciones. Conteos del 24 de octubre:

| Categoría | Activos |
| --- | ---: |
| Organizaciones | 2 |
| Planes | 3 |
| Acciones | 9 |
| Evidencias | 2 |
| Perfiles | 2 |

No se extrajeron contactos, documentos ni contraseñas para este inventario. Los conteos no prueban que cada registro sea ficticio; falta una clasificación acordada por identificador y destino de conservación. Esos registros y cuentas previos no se retiraron. Los catálogos base y el único Administrador se preservan.

### Procedimiento acordable para la carga institucional

1. Identificar receptor y destino operativo; confirmar accesos, plan de servicio y respaldo recuperable antes de incorporar información operativa.
2. Inventariar por identificador qué Organizaciones, Planes, Acciones, archivos y cuentas corresponden a demo, catálogo o información que debe conservarse. Registrar la decisión y el responsable, sin volcar datos personales en Git.
3. Retirar la demo mediante archivo/borrado lógico y desactivación previstos. Conservar auditoría y archivos según su política; no usar reset remoto ni borrar países/programas necesarios.
4. Cargar por formularios: países/catálogos autorizados, cuentas y permisos; Organizaciones; Planes vinculados al Programa; Acciones y registros dependientes. Confirmar país real, responsables, fechas calendario y permisos en cada paso.
5. Comprobar lectura/escritura, búsqueda, avance y archivos con las cuentas receptoras. Ante un error, registrar el incidente y usar la corrección/retirada lógica prevista; no efectuar una limpieza SQL indiscriminada.
6. Registrar versión de aplicación/base, fecha, operador, registros conservados/retirados y aceptación de FGE/TDT. Los datos reales requieren el entorno y tratamiento autorizados.

## Aportes de documentación e integración

| Aporte | Estado comprobado |
| --- | --- |
| Instalación y dossier, Salas | Actualizados y enlazados con evidencias Cloud, guía de carga/retirada y pendientes de entrega. |
| Seguridad, Diego | `docs/seguridad-accesos.md` integrado mediante PR #21; referencias 0048/0049 ahora aplicadas en Cloud. Su autor debe incorporar el resultado posterior de RNF15 y mantener la guía vigente. |
| Esquema, Alan | Revisión consolidada propuesta en PR #22; no se declara recibida/integrada mientras el PR permanezca abierto. |
| Respaldo y recuperación, Pablo | PR #22 actualizado a `b9eb16b`: nuevas pruebas, saneamiento y recorrido Cloud; evaluación más abajo. |
| Manual de usuario | Conserva titular y revisión propia. No se declara entregado a la contraparte por existir en el repositorio. |

### Respaldo: avances y bloqueos reales

Se revisó el nuevo `scripts/respaldo-supabase.mjs` y se ejecutaron sus cinco pruebas con Vitest: aprobadas. El intento inicial con `node --test` usó un runner incorrecto y no es un fallo del producto. Estas pruebas verifican saneamiento/selección, no una descarga o restauración de Cloud.

El nuevo workflow `.github/workflows/respaldo-diario.yml` continúa solo en la rama del PR #22, no en `main`; su cron no se considera activo. Los secretos de repositorio consultados por **nombre únicamente** son `SUPABASE_PUBLIC_KEY` y `VERCEL_TOKEN`; faltan los dos que ese workflow referencia: `SUPABASE_DB_URL` y `SUPABASE_ACCESS_TOKEN`.

Además, el workflow genera el directorio de respaldo en el disco temporal del runner y verifica hashes, pero **no tiene un paso que conserve/transfiera el respaldo fuera del runner**. Al terminar el job no queda acreditada una copia recuperable. Corresponde a Pablo definir el destino persistente protegido, retención, cifrado/accesos, registro de ejecución y recuperación, y a Salas integrar la configuración compartida una vez acordada. No se publican datos/Auth/archivos como artefactos sin definir su protección.

`docs/respaldos-recuperacion.md` propone operación Cloud y RTO menor a cuatro horas; la revisión no encontró evidencia reproducible de restauración Cloud dentro de ese tiempo. Los hashes verifican integridad respecto al manifiesto; no equivalen por sí solos a una firma digital de autenticidad. **RNF31/RNF32 siguen pendientes** hasta ejecutar un respaldo conservado y restaurarlo en un destino aislado, comprobando cuentas/RLS, datos y objetos.

## Continuidad y límites

- Una consulta de salud confirma estado actual, no disponibilidad continua ni SLA. El cron de actividad no demuestra RNF35.
- Si se mantiene un plan Free de Supabase, el proveedor puede pausar proyectos con baja actividad durante siete días. El plan/contrato de entrega debe revisarse con FGE/TDT, no darse por contratado por el despliegue. [Pausado de proyectos](https://supabase.com/docs/guides/platform/free-project-pausing).
- El respaldo de base no incluye los binarios de Storage. La política institucional debe cubrir ambos y conservar copias fuera del destino que se restaura. [Respaldos de Supabase](https://supabase.com/docs/guides/platform/backups).
- En repositorios privados, Vercel comprueba el acceso del autor del commit al proyecto; en Hobby el autor debe ser propietario del equipo. Debe comprobarse el modelo de colaboración y titularidad elegido antes del traspaso. Esto afecta los despliegues, no explica por sí solo un fallo del navegador local. [Despliegue desde Git](https://vercel.com/docs/git).
- Permanece el incumplimiento medido de login Cloud: p95 990,7 ms. No se modificó autenticación ni se repitió la medición para ocultarlo; diagnóstico con su titular y posterior ensayo pendientes.
- Recuperación de contraseña y correo real siguen sin ensayo de recepción. No se envió correo a FGE ni se sustituyó al titular para cambiar una contraseña.

## Registro pendiente de traspaso

No se recibió todavía en esta sesión la confirmación del receptor designado por FGE/TDT. La cuenta de demo del equipo no constituye recepción institucional.

| Elemento | Evidencia necesaria para aceptar | Estado |
| --- | --- | --- |
| Receptor FGE/TDT | Nombre, correo institucional, responsabilidad y aceptación | Pendiente de confirmación |
| Vercel | Titularidad, facturación/plan, recuperación, segundo factor y acceso real del receptor | Pendiente |
| Supabase | Organización/proyecto, permisos, plan, recuperación, segundo factor y acceso real | Pendiente |
| Administrador de aplicación | Correo oficial, recuperación probada e historial conservado | Pendiente; permanece demo |
| Respaldo | Destino persistente protegido, frecuencia/retención y ejecución comprobada | Pendiente |
| Restauración | Ensayo aislado cronometrado con datos y archivos; responsable de recuperación | Pendiente |
| Manual, instalación y dossier | Misma versión, enlaces entregados y recepción registrada | Documentación preparada; recepción pendiente |
| Datos iniciales | Inventario acordado y carga validada por el responsable | Ensayo local aprobado; decisión Cloud pendiente |

No se comparten contraseñas, claves ni códigos de recuperación en Git o en esta acta. La persona receptora establece su acceso directamente. La migración posterior a AWS corresponde a TDT/Fundación después de la entrega; no se implementa ni se fecha aquí.

## Revisión de pantallas y condición de publicación

Se documenta aparte en [revision-jose-pantallas.md](revision-jose-pantallas.md), con [feedback publicado en PR #23](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/23#issuecomment-6389918341). El commit de José contiene dos errores de tipos, un selector de año sin efecto, accesos de reemplazo incompletos y una clave secreta cuya revocación está pendiente de confirmar. La plantilla quedó saneada localmente. La rama no se declara lista ni se aprueba el trabajo de la propia pareja.

La entrega del viernes deja el ensayo y la documentación preparados, con dependencias externas concretas. No certifica la fase, el traspaso ni la continuidad por anticipado.
